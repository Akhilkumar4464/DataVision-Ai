import { ParsedData, parseNumericValue } from './dataParser';
import { DeepInsights, formatMetricValue } from './analyticsEngine';

export interface QueryAnswer {
  answer: string;
  highlights?: { label: string; value: string }[];
  table?: {
    columns: string[];
    rows: (string | number)[][];
  };
}

/**
 * Deterministic natural-language query engine that answers real analytical questions
 * against the active dataset and its DeepInsights without requiring an external LLM.
 */
export function answerDataQuestion(
  question: string,
  data: ParsedData,
  deep: DeepInsights
): QueryAnswer {
  const q = question.toLowerCase().trim();
  const { columns, rows } = data;

  const findMentionedColumns = () =>
    deep.columnProfiles.filter((p) => {
      const normalized = p.name.toLowerCase().replace(/_/g, ' ');
      return q.includes(p.name.toLowerCase()) || q.includes(normalized);
    });

  const mentioned = findMentionedColumns();
  const numericMentioned = mentioned.filter(
    (p) => p.type === 'currency' || p.type === 'percentage' || p.type === 'numeric'
  );
  const catMentioned = mentioned.filter((p) => p.type === 'categorical' || p.type === 'date');

  // 1. Anomalies / Outliers
  if (/anomal|outlier|unusual|spike|drop|weird|strange/.test(q)) {
    const filtered = numericMentioned.length > 0
      ? deep.anomaliesDetailed.filter((a) => numericMentioned.some((m) => m.name === a.column))
      : deep.anomaliesDetailed;

    if (filtered.length === 0) {
      return {
        answer: 'No statistically significant anomalies (IQR / ±2σ) were detected in the current slice.',
      };
    }

    return {
      answer: `Detected ${filtered.length} statistical anomaly/anomalies. The most extreme is in ${filtered[0].column.replace(/_/g, ' ')} at "${filtered[0].rowLabel}" (${filtered[0].zScore > 0 ? '+' : ''}${filtered[0].zScore}σ).`,
      table: {
        columns: ['Row', 'Record', 'Metric', 'Actual Value', 'Z-Score', 'Severity'],
        rows: filtered.slice(0, 8).map((a) => [
          a.rowIndex,
          a.rowLabel,
          a.column,
          formatMetricValue(a.value, 'numeric', false),
          `${a.zScore > 0 ? '+' : ''}${a.zScore}σ`,
          a.severity.toUpperCase(),
        ]),
      },
    };
  }

  // 2. Correlations / Drivers
  if (/correlat|driv|impact|relat|cause|affect|versus|vs\b/.test(q)) {
    let pairs = deep.correlations;
    if (numericMentioned.length >= 2) {
      pairs = pairs.filter(
        (c) =>
          (c.colA === numericMentioned[0].name && c.colB === numericMentioned[1].name) ||
          (c.colB === numericMentioned[0].name && c.colA === numericMentioned[1].name)
      );
    } else if (numericMentioned.length === 1) {
      pairs = pairs.filter(
        (c) => c.colA === numericMentioned[0].name || c.colB === numericMentioned[0].name
      );
    }

    if (pairs.length === 0) {
      return {
        answer: 'No strong linear correlations (|r| >= 0.35) were found matching those columns.',
      };
    }

    return {
      answer: `Found ${pairs.length} significant relationship(s). Strongest driver: ${pairs[0].interpretation}`,
      table: {
        columns: ['Variable A', 'Variable B', 'Pearson r', 'R² Explained', 'Strength'],
        rows: pairs.slice(0, 6).map((c) => [
          c.colA,
          c.colB,
          c.r,
          `${(c.rSquared * 100).toFixed(0)}%`,
          `${c.strength} (${c.direction})`,
        ]),
      },
    };
  }

  // 3. Forecast / Prediction
  if (/forecast|predict|project|future|next/.test(q)) {
    const target = numericMentioned[0]
      ? deep.forecasts.find((f) => f.metric === numericMentioned[0].name)
      : deep.forecasts[0];

    if (!target) {
      return {
        answer: 'Need at least 4 numeric data points to compute a linear trend projection.',
      };
    }

    const futurePoints = target.points.filter((pt) => pt.actual === null);
    return {
      answer: `Trend projection for ${target.metric.replace(/_/g, ' ')} (R² = ${target.rSquared}) indicates a ${target.projectedChangePct >= 0 ? '+' : ''}${target.projectedChangePct}% change over the next ${futurePoints.length} periods.`,
      table: {
        columns: ['Horizon', 'Projected Value', 'Lower Bound (90%)', 'Upper Bound (90%)'],
        rows: futurePoints.map((pt) => [
          pt.label,
          formatMetricValue(pt.forecast ?? 0, target.metricType),
          formatMetricValue(pt.lower ?? 0, target.metricType),
          formatMetricValue(pt.upper ?? 0, target.metricType),
        ]),
      },
    };
  }

  // 4. Breakdown / Group By / Top / Best / Worst
  if (/by\s+|top|best|worst|highest|lowest|segment|breakdown|pareto|compare/.test(q)) {
    const metric =
      numericMentioned[0] ||
      deep.columnProfiles.find((p) => p.name === deep.primaryMetricColumn) ||
      deep.columnProfiles.find((p) => p.type === 'currency' || p.type === 'numeric');

    const dimension =
      catMentioned[0] ||
      deep.columnProfiles.find((p) => p.type === 'categorical' && p.uniqueCount >= 2 && p.uniqueCount <= 25) ||
      deep.columnProfiles.find((p) => p.name === deep.primaryLabelColumn);

    if (metric && dimension && dimension.index !== metric.index) {
      const grouped = new Map<string, { sum: number; count: number }>();
      for (const row of rows) {
        const key = String(row[dimension.index] || 'Unknown').trim() || 'Unknown';
        const val = parseNumericValue(row[metric.index]);
        if (val === null) continue;
        const prev = grouped.get(key) || { sum: 0, count: 0 };
        grouped.set(key, { sum: prev.sum + val, count: prev.count + 1 });
      }

      const entries = Array.from(grouped.entries()).map(([name, g]) => ({
        name,
        sum: g.sum,
        avg: g.sum / g.count,
        count: g.count,
      }));
      const ascending = /worst|lowest|bottom|smallest/.test(q);
      entries.sort((a, b) => (ascending ? a.sum - b.sum : b.sum - a.sum));

      const total = entries.reduce((s, e) => s + e.sum, 0);
      const mType = (metric.type === 'currency' || metric.type === 'percentage' ? metric.type : 'numeric');
      const leader = entries[0];

      return {
        answer: leader
          ? `${ascending ? 'Lowest' : 'Top'} ${dimension.name.replace(/_/g, ' ')} by ${metric.name.replace(/_/g, ' ')} is "${leader.name}" with ${formatMetricValue(leader.sum, mType)} (${total ? ((leader.sum / total) * 100).toFixed(1) : 0}% share).`
          : 'No matching numeric records found for this breakdown.',
        table: {
          columns: [dimension.name, `Total ${metric.name}`, `Avg ${metric.name}`, 'Records', 'Share %'],
          rows: entries.slice(0, 8).map((e) => [
            e.name,
            formatMetricValue(e.sum, mType),
            formatMetricValue(e.avg, mType),
            e.count,
            total ? `${((e.sum / total) * 100).toFixed(1)}%` : '0%',
          ]),
        },
      };
    }
  }

  // 5. Data Health / Quality
  if (/health|quality|missing|null|duplicate|clean/.test(q)) {
    return {
      answer: `Data Health Score is ${deep.dataHealth.score}/100 with ${deep.dataHealth.completenessPct}% completeness, ${deep.dataHealth.duplicateRows} duplicate row(s), and ${deep.dataHealth.outlierCount} outlier(s).`,
      highlights: [
        { label: 'Health Score', value: `${deep.dataHealth.score}/100` },
        { label: 'Completeness', value: `${deep.dataHealth.completenessPct}%` },
        { label: 'Missing Cells', value: String(deep.dataHealth.missingCells) },
        { label: 'Duplicate Rows', value: String(deep.dataHealth.duplicateRows) },
      ],
    };
  }

  // 6. Summary / Stats for specific column or whole dataset
  if (numericMentioned.length > 0) {
    const p = numericMentioned[0];
    const mType = p.type as 'currency' | 'percentage' | 'numeric';
    return {
      answer: `${p.name.replace(/_/g, ' ')} totals ${formatMetricValue(p.sum ?? 0, mType)} across ${p.nonNullCount} records, averaging ${formatMetricValue(p.mean ?? 0, mType)} (median ${formatMetricValue(p.median ?? 0, mType)}) with a ${(p.growthPct ?? 0) >= 0 ? '+' : ''}${(p.growthPct ?? 0).toFixed(1)}% shift across the dataset.`,
      highlights: [
        { label: 'Total', value: formatMetricValue(p.sum ?? 0, mType) },
        { label: 'Average', value: formatMetricValue(p.mean ?? 0, mType) },
        { label: 'Median', value: formatMetricValue(p.median ?? 0, mType) },
        { label: 'Range', value: `${formatMetricValue(p.min ?? 0, mType)} – ${formatMetricValue(p.max ?? 0, mType)}` },
      ],
    };
  }

  // Default executive overview answer
  return {
    answer: `${deep.executiveHeadline} You can ask about trends, anomalies, correlations (e.g., "What drives ${deep.primaryMetricColumn}?"), segment breakdowns ("${deep.primaryMetricColumn} by ${deep.segments[0]?.dimension || deep.primaryLabelColumn}"), or forecasts.`,
    highlights: deep.kpis.slice(0, 4).map((k) => ({
      label: k.label,
      value: formatMetricValue(k.total, k.type),
    })),
  };
}
