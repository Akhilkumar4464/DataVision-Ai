import { ParsedData } from './dataParser';
import { analyzeDataset, DeepInsights, formatMetricValue } from './analyticsEngine';

export interface Insights {
  summary: string;
  trends: string[];
  anomalies: string[];
  recommendations: string[];
  deepInsights?: DeepInsights;
}

export function generateInsights(data: ParsedData): Insights {
  const deep = analyzeDataset(data);

  const trends: string[] = [];
  deep.columnProfiles
    .filter((p) => p.type === 'currency' || p.type === 'percentage' || p.type === 'numeric')
    .forEach((p) => {
      const mType = p.type as 'currency' | 'percentage' | 'numeric';
      const growth = p.growthPct ?? 0;
      const r2 = p.rSquared ?? 0;
      const dir = p.trendDirection ?? 'flat';

      if (dir === 'up') {
        trends.push(
          `${p.name.replace(/_/g, ' ')} exhibits an upward trajectory (+${growth.toFixed(1)}%, R² = ${r2.toFixed(2)}), averaging ${formatMetricValue(p.mean ?? 0, mType)}.`
        );
      } else if (dir === 'down') {
        trends.push(
          `${p.name.replace(/_/g, ' ')} exhibits a downward trajectory (${growth.toFixed(1)}%, R² = ${r2.toFixed(2)}), averaging ${formatMetricValue(p.mean ?? 0, mType)}.`
        );
      } else {
        trends.push(
          `${p.name.replace(/_/g, ' ')} remains relatively steady around ${formatMetricValue(p.mean ?? 0, mType)} (median ${formatMetricValue(p.median ?? 0, mType)}).`
        );
      }
    });

  if (deep.correlations.length > 0) {
    const top = deep.correlations[0];
    trends.push(top.interpretation);
  }

  if (deep.segments.length > 0) {
    const seg = deep.segments[0];
    trends.push(
      `Segment concentration: "${seg.topSegment.name}" leads ${seg.dimension} with ${seg.topSegment.sharePct.toFixed(1)}% of ${seg.metric.replace(/_/g, ' ')}.`
    );
  }

  const anomalies = deep.anomaliesDetailed.slice(0, 10).map((a) => a.description);

  const recommendations = deep.recommendationsDetailed.map(
    (r) => `[${r.impact} Impact • ${r.category}] ${r.title}: ${r.description}`
  );

  return {
    summary: deep.executiveHeadline,
    trends,
    anomalies,
    recommendations,
    deepInsights: deep,
  };
}
