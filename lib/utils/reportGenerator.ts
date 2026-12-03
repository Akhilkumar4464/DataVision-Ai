import { ParsedData } from './dataParser';
import { Insights } from './insights';
import { formatMetricValue } from './analyticsEngine';

export interface ReportContent {
  title: string;
  sections: {
    heading: string;
    content: string;
  }[];
  generatedAt: Date;
}

export function generateReport(
  title: string,
  data: ParsedData,
  insights: Insights,
  charts?: { type: string; title: string }[]
): ReportContent {
  const deep = insights.deepInsights;
  const sections: { heading: string; content: string }[] = [
    {
      heading: 'Executive Summary',
      content: insights.summary || 'No summary available.',
    },
    {
      heading: 'Dataset Overview & Data Health',
      content: deep
        ? `Analyzed ${data.metadata?.fileName || 'uploaded file'} (${data.metadata?.rowCount || data.rows.length} rows × ${data.metadata?.columnCount || data.columns.length} columns).\nData Health Score: ${deep.dataHealth.score}/100 (${deep.dataHealth.completenessPct}% completeness, ${deep.dataHealth.duplicateRows} duplicate rows, ${deep.dataHealth.outlierCount} outliers).\nFields: ${data.columns.join(', ')}.`
        : `This report analyzes ${data.metadata?.fileName || 'uploaded file'} containing ${data.metadata?.rowCount || 0} rows and ${data.metadata?.columnCount || 0} columns. The data includes the following fields: ${data.columns.join(', ')}.`,
    },
  ];

  if (deep && deep.kpis.length > 0) {
    sections.push({
      heading: 'Key Performance Indicators',
      content: deep.kpis
        .map(
          (k) =>
            `• ${k.label}: Total ${formatMetricValue(k.total, k.type)} | Mean ${formatMetricValue(k.mean, k.type)} | Growth ${k.growthPct >= 0 ? '+' : ''}${k.growthPct.toFixed(1)}% (R² = ${k.rSquared.toFixed(2)})`
        )
        .join('\n'),
    });
  }

  sections.push({
    heading: 'Key Trends & Trajectory',
    content:
      insights.trends.length > 0
        ? insights.trends.map((trend, idx) => `${idx + 1}. ${trend}`).join('\n')
        : 'No significant trends detected in the dataset.',
  });

  if (deep && deep.correlations.length > 0) {
    sections.push({
      heading: 'Statistical Drivers & Correlations',
      content: deep.correlations
        .slice(0, 5)
        .map((c, idx) => `${idx + 1}. ${c.interpretation}`)
        .join('\n'),
    });
  }

  if (deep && deep.segments.length > 0) {
    sections.push({
      heading: 'Segment & Pareto (80/20) Breakdown',
      content: deep.segments
        .map(
          (s) =>
            `• ${s.metric.replace(/_/g, ' ')} by ${s.dimension}: "${s.topSegment.name}" leads at ${s.topSegment.sharePct.toFixed(1)}% share (${s.spreadRatio}x vs "${s.bottomSegment.name}"). Top ${s.paretoCount} segment(s) drive ${s.paretoSharePct}% of total.`
        )
        .join('\n'),
    });
  }

  sections.push({
    heading: 'Detected Anomalies & Outliers',
    content:
      insights.anomalies.length > 0
        ? insights.anomalies.slice(0, 10).map((anomaly, idx) => `${idx + 1}. ${anomaly}`).join('\n')
        : 'No significant anomalies detected in the dataset. Data appears to be within expected statistical ranges.',
  });

  sections.push({
    heading: 'Actionable Recommendations',
    content:
      insights.recommendations.length > 0
        ? insights.recommendations.map((rec, idx) => `${idx + 1}. ${rec}`).join('\n')
        : 'Continue monitoring the data for patterns and trends.',
  });

  if (charts && charts.length > 0) {
    sections.push({
      heading: 'Visualizations',
      content: `This report includes ${charts.length} visualization(s): ${charts.map((c) => c.title || c.type).join(', ')}.`,
    });
  }

  return {
    title,
    sections,
    generatedAt: new Date(),
  };
}
