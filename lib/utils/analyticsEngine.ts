import { ParsedData, parseNumericValue } from './dataParser';

export type ColumnSemanticType =
  | 'currency'
  | 'percentage'
  | 'numeric'
  | 'date'
  | 'categorical'
  | 'identifier';

export interface CategoryFrequency {
  name: string;
  count: number;
  pct: number;
}

export interface ColumnProfile {
  name: string;
  index: number;
  type: ColumnSemanticType;
  nonNullCount: number;
  missingCount: number;
  completenessPct: number;
  uniqueCount: number;
  sampleValues: string[];
  // Numeric metrics
  sum?: number;
  mean?: number;
  median?: number;
  min?: number;
  max?: number;
  std?: number;
  q1?: number;
  q3?: number;
  iqr?: number;
  cv?: number;
  skewness?: number;
  growthPct?: number;
  rSquared?: number;
  slope?: number;
  trendDirection?: 'up' | 'down' | 'flat';
  // Categorical metrics
  topCategories?: CategoryFrequency[];
}

export interface KPIMetric {
  column: string;
  label: string;
  type: 'currency' | 'percentage' | 'numeric';
  total: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  growthPct: number;
  rSquared: number;
  trendDirection: 'up' | 'down' | 'flat';
  sparkline: { label: string; value: number }[];
}

export interface CorrelationPair {
  colA: string;
  colB: string;
  r: number;
  rSquared: number;
  strength: 'very strong' | 'strong' | 'moderate' | 'weak';
  direction: 'positive' | 'negative';
  sampleSize: number;
  interpretation: string;
}

export interface AnomalyDetail {
  rowIndex: number; // 1-based data row index
  rowLabel: string;
  column: string;
  value: number;
  expectedMin: number;
  expectedMax: number;
  zScore: number;
  deviationPct: number;
  direction: 'high' | 'low';
  severity: 'critical' | 'warning';
  description: string;
}

export interface SegmentItem {
  name: string;
  sum: number;
  avg: number;
  count: number;
  sharePct: number;
  cumulativePct: number;
}

export interface SegmentAnalysis {
  dimension: string;
  metric: string;
  metricType: 'currency' | 'percentage' | 'numeric';
  total: number;
  items: SegmentItem[];
  topSegment: SegmentItem;
  bottomSegment: SegmentItem;
  paretoCount: number;
  paretoSharePct: number;
  spreadRatio: number;
}

export interface ForecastPoint {
  label: string;
  actual: number | null;
  trend: number;
  forecast: number | null;
  upper: number | null;
  lower: number | null;
}

export interface ForecastSeries {
  metric: string;
  metricType: 'currency' | 'percentage' | 'numeric';
  xLabel: string;
  slope: number;
  rSquared: number;
  projectedChangePct: number;
  points: ForecastPoint[];
}

export interface RecommendationItem {
  title: string;
  description: string;
  impact: 'High' | 'Medium' | 'Low';
  category: 'Growth' | 'Risk' | 'Efficiency' | 'Data Quality';
  metric?: string;
}

export interface DataHealth {
  score: number;
  completenessPct: number;
  duplicateRows: number;
  outlierCount: number;
  totalCells: number;
  missingCells: number;
  issues: string[];
}

export interface RecommendedChart {
  title: string;
  subtitle: string;
  chartType: 'bar' | 'line' | 'area' | 'pie' | 'scatter' | 'pareto' | 'forecast';
  xColumn: string;
  yColumn: string;
  aggregation: 'raw' | 'sum' | 'avg';
}

export interface DeepInsights {
  executiveHeadline: string;
  dataHealth: DataHealth;
  columnProfiles: ColumnProfile[];
  kpis: KPIMetric[];
  correlations: CorrelationPair[];
  correlationMatrix: {
    columns: string[];
    values: number[][];
  };
  anomaliesDetailed: AnomalyDetail[];
  segments: SegmentAnalysis[];
  forecasts: ForecastSeries[];
  recommendationsDetailed: RecommendationItem[];
  recommendedCharts: RecommendedChart[];
  primaryLabelColumn: string;
  primaryMetricColumn: string;
}

const CURRENCY_HINT = /(revenue|sales|profit|cost|price|spend|mrr|arr|budget|amount|income|fee|margin|value|ebitda|ltv|cac)/i;
const PERCENT_HINT = /(pct|percent|rate|ratio|churn|roas|ctr|cvr|share|growth|discount)/i;
const DATE_HINT = /(date|month|year|quarter|week|day|time|period|timestamp)/i;
const ID_HINT = /^(id|.*_id|uuid|sku|code|email|phone|key)$/i;

function isLikelyDateString(val: string): boolean {
  const s = val.trim();
  if (!s || s.length < 3) return false;
  if (/^\d{4}[-/]\d{1,2}([-/]\d{1,2})?/.test(s)) return true;
  if (/^Q[1-4](\s*[-/]?\s*\d{2,4})?$/i.test(s)) return true;
  if (/^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*(\s+\d{2,4})?$/i.test(s)) return true;
  if (/^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(s)) return true;
  return false;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function linearRegression(values: number[]): {
  slope: number;
  intercept: number;
  rSquared: number;
  stdError: number;
} {
  const n = values.length;
  if (n < 2) {
    return { slope: 0, intercept: values[0] ?? 0, rSquared: 0, stdError: 0 };
  }

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;

  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }

  const meanX = sumX / n;
  const meanY = sumY / n;
  const denom = sumXX - n * meanX * meanX;
  const slope = denom === 0 ? 0 : (sumXY - n * meanX * meanY) / denom;
  const intercept = meanY - slope * meanX;

  let ssTot = 0;
  let ssRes = 0;
  for (let i = 0; i < n; i++) {
    const pred = slope * i + intercept;
    ssTot += Math.pow(values[i] - meanY, 2);
    ssRes += Math.pow(values[i] - pred, 2);
  }

  const rSquared = ssTot === 0 ? 0 : Math.max(0, Math.min(1, 1 - ssRes / ssTot));
  const stdError = n > 2 ? Math.sqrt(ssRes / (n - 2)) : 0;

  return { slope, intercept, rSquared, stdError };
}

export function formatMetricValue(
  value: number,
  type: 'currency' | 'percentage' | 'numeric' = 'numeric',
  compact = true
): string {
  if (!Number.isFinite(value)) return '—';

  if (type === 'percentage') {
    return `${value.toFixed(1)}%`;
  }

  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const prefix = type === 'currency' ? '$' : '';

  if (compact) {
    if (abs >= 1_000_000_000) return `${sign}${prefix}${(abs / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `${sign}${prefix}${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 10_000) return `${sign}${prefix}${(abs / 1_000).toFixed(1)}K`;
  }

  return `${sign}${prefix}${abs.toLocaleString(undefined, {
    maximumFractionDigits: abs >= 100 ? 0 : 2,
  })}`;
}

function getNumericPriorityScore(name: string, profile: ColumnProfile): number {
  let score = 0;
  if (/(revenue|sales|mrr|arr|income)/i.test(name)) score += 50;
  if (/(profit|margin|ebitda)/i.test(name)) score += 45;
  if (/(conversions|orders|units|customers)/i.test(name)) score += 35;
  if (/(spend|cost|budget|churn)/i.test(name)) score += 25;
  if (profile.completenessPct > 90) score += 10;
  if ((profile.cv ?? 0) > 0.05) score += 5;
  if (ID_HINT.test(name)) score -= 100;
  return score;
}

export function analyzeDataset(data: ParsedData): DeepInsights {
  const { columns, rows } = data;
  const rowCount = rows.length;
  const colCount = columns.length;

  let totalMissingCells = 0;
  const totalCells = rowCount * colCount;

  // Duplicate detection
  const seenRows = new Set<string>();
  let duplicateRows = 0;
  for (const row of rows) {
    const sig = JSON.stringify(row);
    if (seenRows.has(sig)) duplicateRows++;
    else seenRows.add(sig);
  }

  // 1. Profile each column
  const columnProfiles: ColumnProfile[] = columns.map((col, colIndex) => {
    const rawValues = rows.map((r) => r[colIndex]);
    const nonNullRaw = rawValues.filter((v) => v !== null && v !== undefined && String(v).trim() !== '');
    const nonNullCount = nonNullRaw.length;
    const missingCount = rowCount - nonNullCount;
    totalMissingCells += missingCount;
    const completenessPct = rowCount === 0 ? 100 : (nonNullCount / rowCount) * 100;

    const stringValues = nonNullRaw.map((v) => String(v).trim());
    const uniqueCount = new Set(stringValues).size;
    const sampleValues = Array.from(new Set(stringValues)).slice(0, 5);

    const numericValues = nonNullRaw
      .map((v) => parseNumericValue(v))
      .filter((n): n is number => n !== null);

    const numericRatio = nonNullCount === 0 ? 0 : numericValues.length / nonNullCount;
    const dateCount = stringValues.filter((s) => isLikelyDateString(s)).length;
    const dateRatio = nonNullCount === 0 ? 0 : dateCount / nonNullCount;
    const hasCurrencySymbol = stringValues.filter((s) => /[$€£¥₹]/.test(s)).length > nonNullCount * 0.25;
    const hasPercentSymbol = stringValues.filter((s) => /%/.test(s)).length > nonNullCount * 0.25;

    let type: ColumnSemanticType = 'categorical';
    if (dateRatio >= 0.6 || (DATE_HINT.test(col) && numericRatio < 0.8 && nonNullCount > 0)) {
      type = 'date';
    } else if (numericRatio >= 0.65 && numericValues.length > 0) {
      if (ID_HINT.test(col) && uniqueCount / Math.max(1, nonNullCount) > 0.9) {
        type = 'identifier';
      } else if (hasCurrencySymbol || CURRENCY_HINT.test(col)) {
        type = 'currency';
      } else if (hasPercentSymbol || PERCENT_HINT.test(col)) {
        type = 'percentage';
      } else {
        type = 'numeric';
      }
    } else if (ID_HINT.test(col) && uniqueCount / Math.max(1, nonNullCount) > 0.9) {
      type = 'identifier';
    }

    const profile: ColumnProfile = {
      name: col,
      index: colIndex,
      type,
      nonNullCount,
      missingCount,
      completenessPct,
      uniqueCount,
      sampleValues,
    };

    if (type === 'currency' || type === 'percentage' || type === 'numeric') {
      const sorted = [...numericValues].sort((a, b) => a - b);
      const n = numericValues.length;
      const sum = numericValues.reduce((a, b) => a + b, 0);
      const mean = sum / n;
      const variance = numericValues.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / n;
      const std = Math.sqrt(variance);
      const median = quantile(sorted, 0.5);
      const q1 = quantile(sorted, 0.25);
      const q3 = quantile(sorted, 0.75);
      const iqr = q3 - q1;
      const min = sorted[0];
      const max = sorted[n - 1];
      const cv = mean !== 0 ? Math.abs(std / mean) : 0;

      // Skewness
      const skewness =
        std === 0 || n < 3
          ? 0
          : numericValues.reduce((acc, v) => acc + Math.pow((v - mean) / std, 3), 0) / n;

      // Growth & Regression
      const reg = linearRegression(numericValues);
      let growthPct = 0;
      if (n >= 2) {
        const firstWindow = numericValues.slice(0, Math.max(1, Math.floor(n / 4)));
        const lastWindow = numericValues.slice(Math.max(1, n - Math.max(1, Math.floor(n / 4))));
        const firstAvg = firstWindow.reduce((a, b) => a + b, 0) / firstWindow.length;
        const lastAvg = lastWindow.reduce((a, b) => a + b, 0) / lastWindow.length;
        if (firstAvg !== 0) {
          growthPct = ((lastAvg - firstAvg) / Math.abs(firstAvg)) * 100;
        }
      }

      const trendDirection: 'up' | 'down' | 'flat' =
        reg.rSquared >= 0.15 && Math.abs(growthPct) >= 3
          ? reg.slope > 0
            ? 'up'
            : 'down'
          : Math.abs(growthPct) >= 8
          ? growthPct > 0
            ? 'up'
            : 'down'
          : 'flat';

      profile.sum = sum;
      profile.mean = mean;
      profile.median = median;
      profile.min = min;
      profile.max = max;
      profile.std = std;
      profile.q1 = q1;
      profile.q3 = q3;
      profile.iqr = iqr;
      profile.cv = cv;
      profile.skewness = skewness;
      profile.growthPct = growthPct;
      profile.rSquared = reg.rSquared;
      profile.slope = reg.slope;
      profile.trendDirection = trendDirection;
    } else {
      const counts = new Map<string, number>();
      stringValues.forEach((s) => counts.set(s, (counts.get(s) || 0) + 1));
      const sortedCats = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([name, count]) => ({
          name,
          count,
          pct: nonNullCount === 0 ? 0 : (count / nonNullCount) * 100,
        }));
      profile.topCategories = sortedCats;
    }

    return profile;
  });

  const numericProfiles = columnProfiles.filter(
    (p) => p.type === 'currency' || p.type === 'percentage' || p.type === 'numeric'
  );
  const dateProfiles = columnProfiles.filter((p) => p.type === 'date');
  const categoricalProfiles = columnProfiles.filter((p) => p.type === 'categorical');

  const primaryLabelColumn =
    dateProfiles[0]?.name ||
    categoricalProfiles[0]?.name ||
    columnProfiles[0]?.name ||
    'Row';

  const labelColIndex = columns.indexOf(primaryLabelColumn);

  const rankedNumeric = [...numericProfiles].sort(
    (a, b) => getNumericPriorityScore(b.name, b) - getNumericPriorityScore(a.name, a)
  );
  const primaryMetricColumn = rankedNumeric[0]?.name || numericProfiles[0]?.name || columns[0] || '';

  // 2. KPI Cards (up to 4)
  const kpis: KPIMetric[] = rankedNumeric.slice(0, 4).map((p) => {
    const series = rows
      .map((r, i) => ({
        label: labelColIndex >= 0 ? String(r[labelColIndex] || `#${i + 1}`) : `#${i + 1}`,
        value: parseNumericValue(r[p.index]),
      }))
      .filter((pt): pt is { label: string; value: number } => pt.value !== null);

    // Downsample sparkline if > 24 points
    const step = Math.max(1, Math.ceil(series.length / 24));
    const sparkline = series.filter((_, idx) => idx % step === 0 || idx === series.length - 1);

    return {
      column: p.name,
      label: p.name.replace(/_/g, ' '),
      type: p.type as 'currency' | 'percentage' | 'numeric',
      total: p.sum ?? 0,
      mean: p.mean ?? 0,
      median: p.median ?? 0,
      min: p.min ?? 0,
      max: p.max ?? 0,
      growthPct: p.growthPct ?? 0,
      rSquared: p.rSquared ?? 0,
      trendDirection: p.trendDirection ?? 'flat',
      sparkline,
    };
  });

  // 3. Pairwise Pearson Correlations & Matrix
  const matrixCols = rankedNumeric.slice(0, 8);
  const matrixValues: number[][] = matrixCols.map(() => matrixCols.map(() => 0));
  const correlations: CorrelationPair[] = [];

  for (let i = 0; i < matrixCols.length; i++) {
    matrixValues[i][i] = 1;
    for (let j = i + 1; j < matrixCols.length; j++) {
      const colA = matrixCols[i];
      const colB = matrixCols[j];
      const pairs: [number, number][] = [];

      for (const row of rows) {
        const va = parseNumericValue(row[colA.index]);
        const vb = parseNumericValue(row[colB.index]);
        if (va !== null && vb !== null) {
          pairs.push([va, vb]);
        }
      }

      let r = 0;
      if (pairs.length >= 3) {
        const meanA = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
        const meanB = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
        let num = 0;
        let denA = 0;
        let denB = 0;
        for (const [va, vb] of pairs) {
          const da = va - meanA;
          const db = vb - meanB;
          num += da * db;
          denA += da * da;
          denB += db * db;
        }
        const denom = Math.sqrt(denA * denB);
        r = denom === 0 ? 0 : Math.max(-1, Math.min(1, num / denom));
      }

      const roundedR = Number(r.toFixed(3));
      matrixValues[i][j] = roundedR;
      matrixValues[j][i] = roundedR;

      const absR = Math.abs(r);
      const strength: CorrelationPair['strength'] =
        absR >= 0.85 ? 'very strong' : absR >= 0.65 ? 'strong' : absR >= 0.4 ? 'moderate' : 'weak';
      const direction: CorrelationPair['direction'] = r >= 0 ? 'positive' : 'negative';

      if (absR >= 0.35 && pairs.length >= 3) {
        const verb = direction === 'positive' ? 'moves together with' : 'inversely impacts';
        correlations.push({
          colA: colA.name,
          colB: colB.name,
          r: roundedR,
          rSquared: Number((r * r).toFixed(3)),
          strength,
          direction,
          sampleSize: pairs.length,
          interpretation: `${colA.name.replace(/_/g, ' ')} ${verb} ${colB.name.replace(/_/g, ' ')} (r = ${roundedR}, explains ${(r * r * 100).toFixed(0)}% of variance).`,
        });
      }
    }
  }

  correlations.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));

  // 4. Dual-Method Anomaly Detection (IQR + Z-Score)
  const anomaliesDetailed: AnomalyDetail[] = [];
  for (const p of rankedNumeric) {
    const std = p.std ?? 0;
    const mean = p.mean ?? 0;
    const q1 = p.q1 ?? 0;
    const q3 = p.q3 ?? 0;
    const iqr = p.iqr ?? 0;

    if (std === 0 || p.nonNullCount < 4) continue;

    const iqrLow = q1 - 1.5 * iqr;
    const iqrHigh = q3 + 1.5 * iqr;
    const zLow = mean - 2.0 * std;
    const zHigh = mean + 2.0 * std;
    const expectedMin = iqr > 0 ? Math.max(iqrLow, zLow) : zLow;
    const expectedMax = iqr > 0 ? Math.min(iqrHigh, zHigh) : zHigh;

    rows.forEach((row, rIdx) => {
      const val = parseNumericValue(row[p.index]);
      if (val === null) return;
      const zScore = (val - mean) / std;
      const isOutlier = Math.abs(zScore) >= 2.0 || (iqr > 0 && (val < iqrLow || val > iqrHigh) && Math.abs(zScore) >= 1.65);

      if (isOutlier) {
        const direction: 'high' | 'low' = val > mean ? 'high' : 'low';
        const severity: 'critical' | 'warning' = Math.abs(zScore) >= 2.75 ? 'critical' : 'warning';
        const deviationPct = mean !== 0 ? ((val - mean) / Math.abs(mean)) * 100 : 0;
        const rowLabel =
          labelColIndex >= 0 && row[labelColIndex] !== ''
            ? String(row[labelColIndex])
            : `Row ${rIdx + 1}`;
        const fmtType = p.type as 'currency' | 'percentage' | 'numeric';

        anomaliesDetailed.push({
          rowIndex: rIdx + 1,
          rowLabel,
          column: p.name,
          value: val,
          expectedMin,
          expectedMax,
          zScore: Number(zScore.toFixed(2)),
          deviationPct: Number(deviationPct.toFixed(1)),
          direction,
          severity,
          description: `${p.name.replace(/_/g, ' ')} at "${rowLabel}" (row ${rIdx + 1}) is ${formatMetricValue(val, fmtType, false)} — ${Math.abs(deviationPct).toFixed(0)}% ${direction === 'high' ? 'above' : 'below'} average (${zScore > 0 ? '+' : ''}${zScore.toFixed(2)}σ).`,
        });
      }
    });
  }

  anomaliesDetailed.sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));

  // 5. Categorical Segment & Pareto (80/20) Analysis
  const segments: SegmentAnalysis[] = [];
  const eligibleCategories = categoricalProfiles.filter(
    (c) => c.uniqueCount >= 2 && c.uniqueCount <= 25
  );

  if (eligibleCategories.length > 0 && rankedNumeric.length > 0) {
    const topMetric = rankedNumeric[0];
    const secondMetric = rankedNumeric.find((m) => m.name !== topMetric.name && m.type !== 'percentage');
    const metricsForSeg = secondMetric ? [topMetric, secondMetric] : [topMetric];

    for (const catCol of eligibleCategories.slice(0, 2)) {
      for (const metricCol of metricsForSeg.slice(0, 1)) {
        const groups = new Map<string, { sum: number; count: number }>();
        for (const row of rows) {
          const key = String(row[catCol.index] || 'Uncategorized').trim() || 'Uncategorized';
          const val = parseNumericValue(row[metricCol.index]);
          if (val === null) continue;
          const prev = groups.get(key) || { sum: 0, count: 0 };
          groups.set(key, { sum: prev.sum + val, count: prev.count + 1 });
        }

        const total = Array.from(groups.values()).reduce((s, g) => s + g.sum, 0);
        if (groups.size < 2 || total === 0) continue;

        const sortedItems = Array.from(groups.entries())
          .map(([name, g]) => ({
            name,
            sum: g.sum,
            avg: g.sum / g.count,
            count: g.count,
            sharePct: (g.sum / total) * 100,
            cumulativePct: 0,
          }))
          .sort((a, b) => b.sum - a.sum);

        let running = 0;
        let paretoCount = 0;
        let paretoSharePct = 0;
        for (const item of sortedItems) {
          running += item.sharePct;
          item.cumulativePct = Number(running.toFixed(1));
          if (paretoSharePct < 80) {
            paretoCount++;
            paretoSharePct = item.cumulativePct;
          }
        }

        const topSegment = sortedItems[0];
        const bottomSegment = sortedItems[sortedItems.length - 1];
        const spreadRatio =
          bottomSegment.sum > 0 ? Number((topSegment.sum / bottomSegment.sum).toFixed(1)) : topSegment.sum;

        segments.push({
          dimension: catCol.name,
          metric: metricCol.name,
          metricType: metricCol.type as 'currency' | 'percentage' | 'numeric',
          total,
          items: sortedItems,
          topSegment,
          bottomSegment,
          paretoCount,
          paretoSharePct,
          spreadRatio,
        });
      }
    }
  }

  // 6. Linear Regression Forecast (up to 2 primary non-percentage metrics)
  const forecasts: ForecastSeries[] = [];
  const forecastCandidates = rankedNumeric.filter((p) => p.type !== 'percentage').slice(0, 2);
  for (const p of forecastCandidates) {
    const validRows = rows
      .map((r, i) => ({
        label: labelColIndex >= 0 ? String(r[labelColIndex] || `P${i + 1}`) : `P${i + 1}`,
        val: parseNumericValue(r[p.index]),
      }))
      .filter((x): x is { label: string; val: number } => x.val !== null);

    if (validRows.length < 4) continue;

    const ys = validRows.map((v) => v.val);
    const reg = linearRegression(ys);
    const horizon = Math.min(4, Math.max(2, Math.round(validRows.length * 0.25)));
    const points: ForecastPoint[] = validRows.map((v, i) => ({
      label: v.label,
      actual: v.val,
      trend: Number((reg.slope * i + reg.intercept).toFixed(2)),
      forecast: i === validRows.length - 1 ? v.val : null,
      upper: i === validRows.length - 1 ? v.val : null,
      lower: i === validRows.length - 1 ? v.val : null,
    }));

    for (let h = 1; h <= horizon; h++) {
      const idx = validRows.length - 1 + h;
      const pred = reg.slope * idx + reg.intercept;
      const margin = 1.645 * reg.stdError * Math.sqrt(1 + h / validRows.length);
      points.push({
        label: `+${h} Period`,
        actual: null,
        trend: Number(pred.toFixed(2)),
        forecast: Number(pred.toFixed(2)),
        upper: Number((pred + margin).toFixed(2)),
        lower: Number(Math.max(0, pred - margin).toFixed(2)),
      });
    }

    const lastActual = ys[ys.length - 1];
    const lastForecast = points[points.length - 1].forecast ?? lastActual;
    const projectedChangePct =
      lastActual !== 0 ? ((lastForecast - lastActual) / Math.abs(lastActual)) * 100 : 0;

    forecasts.push({
      metric: p.name,
      metricType: p.type as 'currency' | 'percentage' | 'numeric',
      xLabel: primaryLabelColumn,
      slope: reg.slope,
      rSquared: Number(reg.rSquared.toFixed(3)),
      projectedChangePct: Number(projectedChangePct.toFixed(1)),
      points,
    });
  }

  // 7. Data Health Score
  const completenessPct = totalCells === 0 ? 100 : ((totalCells - totalMissingCells) / totalCells) * 100;
  const outlierRate = rowCount === 0 ? 0 : anomaliesDetailed.length / Math.max(1, rowCount * Math.max(1, numericProfiles.length));
  const duplicatePenalty = rowCount === 0 ? 0 : (duplicateRows / rowCount) * 30;
  const missingPenalty = (100 - completenessPct) * 0.8;
  const outlierPenalty = Math.min(15, outlierRate * 100);
  const healthScore = Math.max(0, Math.min(100, Math.round(100 - duplicatePenalty - missingPenalty - outlierPenalty)));

  const healthIssues: string[] = [];
  if (totalMissingCells > 0) {
    healthIssues.push(`${totalMissingCells} missing cell(s) detected (${(100 - completenessPct).toFixed(1)}% missingness).`);
  }
  if (duplicateRows > 0) {
    healthIssues.push(`${duplicateRows} exact duplicate row(s) found.`);
  }
  if (anomaliesDetailed.length > 0) {
    healthIssues.push(`${anomaliesDetailed.length} statistical outlier(s) exceed normal variance bounds.`);
  }
  if (healthIssues.length === 0) {
    healthIssues.push('Zero missing cells, zero duplicate rows, and clean schema typing.');
  }

  const dataHealth: DataHealth = {
    score: healthScore,
    completenessPct: Number(completenessPct.toFixed(1)),
    duplicateRows,
    outlierCount: anomaliesDetailed.length,
    totalCells,
    missingCells: totalMissingCells,
    issues: healthIssues,
  };

  // 8. Prioritized Actionable Recommendations
  const recommendationsDetailed: RecommendationItem[] = [];

  if (correlations.length > 0) {
    const topCorr = correlations[0];
    if (topCorr.direction === 'negative') {
      recommendationsDetailed.push({
        title: `Mitigate Negative Drag: ${topCorr.colA.replace(/_/g, ' ')} vs ${topCorr.colB.replace(/_/g, ' ')}`,
        description: `Strong inverse correlation (r = ${topCorr.r}) shows higher ${topCorr.colA.replace(/_/g, ' ')} erodes ${topCorr.colB.replace(/_/g, ' ')}. Tighten thresholds or cap extremes to protect performance.`,
        impact: 'High',
        category: 'Efficiency',
        metric: topCorr.colB,
      });
    } else {
      recommendationsDetailed.push({
        title: `Double Down on Primary Driver: ${topCorr.colA.replace(/_/g, ' ')}`,
        description: `${topCorr.colA.replace(/_/g, ' ')} explains ${(topCorr.rSquared * 100).toFixed(0)}% of variance in ${topCorr.colB.replace(/_/g, ' ')} (r = ${topCorr.r}). Scaling ${topCorr.colA.replace(/_/g, ' ')} is your highest-confidence lever.`,
        impact: 'High',
        category: 'Growth',
        metric: topCorr.colB,
      });
    }
  }

  if (segments.length > 0) {
    const seg = segments[0];
    recommendationsDetailed.push({
      title: `Focus on Top ${seg.dimension}: "${seg.topSegment.name}"`,
      description: `"${seg.topSegment.name}" drives ${seg.topSegment.sharePct.toFixed(1)}% of total ${seg.metric.replace(/_/g, ' ')} (${seg.spreadRatio}x more than "${seg.bottomSegment.name}"). Top ${seg.paretoCount} of ${seg.items.length} segments generate ${seg.paretoSharePct}% of results.`,
      impact: 'High',
      category: 'Growth',
      metric: seg.metric,
    });
  }

  if (anomaliesDetailed.length > 0) {
    const critical = anomaliesDetailed.filter((a) => a.severity === 'critical');
    const target = critical[0] || anomaliesDetailed[0];
    recommendationsDetailed.push({
      title: `Investigate ${target.severity === 'critical' ? 'Critical ' : ''}Outlier at "${target.rowLabel}"`,
      description: `${target.description} Audit this record to confirm whether it reflects a genuine breakthrough, operational incident, or data entry error.`,
      impact: target.severity === 'critical' ? 'High' : 'Medium',
      category: 'Risk',
      metric: target.column,
    });
  }

  if (forecasts.length > 0) {
    const f = forecasts[0];
    if (f.rSquared >= 0.45) {
      recommendationsDetailed.push({
        title: `${f.projectedChangePct >= 0 ? 'Capacity Plan for Projected Growth' : 'Reverse Projected Contraction'} in ${f.metric.replace(/_/g, ' ')}`,
        description: `Linear trend model (R² = ${f.rSquared}) projects a ${f.projectedChangePct >= 0 ? '+' : ''}${f.projectedChangePct}% shift over the next ${f.points.filter((pt) => pt.actual === null).length} periods.`,
        impact: 'Medium',
        category: f.projectedChangePct >= 0 ? 'Growth' : 'Risk',
        metric: f.metric,
      });
    }
  }

  const highVolCols = rankedNumeric.filter((p) => (p.cv ?? 0) > 0.6);
  if (highVolCols.length > 0) {
    const col = highVolCols[0];
    recommendationsDetailed.push({
      title: `Stabilize High Volatility in ${col.name.replace(/_/g, ' ')}`,
      description: `Coefficient of variation is ${((col.cv ?? 0) * 100).toFixed(0)}% (range ${formatMetricValue(col.min ?? 0, col.type as any)} to ${formatMetricValue(col.max ?? 0, col.type as any)}). Segment by cohort or time window to isolate root causes.`,
      impact: 'Medium',
      category: 'Efficiency',
      metric: col.name,
    });
  }

  if (healthScore < 95) {
    recommendationsDetailed.push({
      title: 'Improve Dataset Hygiene Before Executive Reporting',
      description: `Data Health Score is ${healthScore}/100 (${totalMissingCells} missing cells, ${duplicateRows} duplicates). Imputing missing fields and deduplicating records will sharpen forecast accuracy.`,
      impact: 'Low',
      category: 'Data Quality',
    });
  }

  if (recommendationsDetailed.length === 0) {
    recommendationsDetailed.push({
      title: 'Expand Dimensional Granularity',
      description: 'Add categorical or time-series breakdowns to uncover cohort performance differences and seasonal drivers.',
      impact: 'Medium',
      category: 'Growth',
    });
  }

  // 9. Smart Chart Recommendations
  const recommendedCharts: RecommendedChart[] = [];
  if (primaryMetricColumn && primaryLabelColumn) {
    recommendedCharts.push({
      title: `${primaryMetricColumn.replace(/_/g, ' ')} Trajectory`,
      subtitle: `Trend across ${primaryLabelColumn}`,
      chartType: dateProfiles.length > 0 ? 'area' : 'bar',
      xColumn: primaryLabelColumn,
      yColumn: primaryMetricColumn,
      aggregation: dateProfiles.length > 0 ? 'raw' : 'sum',
    });
  }
  if (segments.length > 0) {
    recommendedCharts.push({
      title: `${segments[0].metric.replace(/_/g, ' ')} by ${segments[0].dimension}`,
      subtitle: 'Pareto 80/20 contribution breakdown',
      chartType: 'pareto',
      xColumn: segments[0].dimension,
      yColumn: segments[0].metric,
      aggregation: 'sum',
    });
  }
  if (correlations.length > 0) {
    recommendedCharts.push({
      title: `${correlations[0].colA.replace(/_/g, ' ')} vs ${correlations[0].colB.replace(/_/g, ' ')}`,
      subtitle: `Correlation r = ${correlations[0].r}`,
      chartType: 'scatter',
      xColumn: correlations[0].colA,
      yColumn: correlations[0].colB,
      aggregation: 'raw',
    });
  }

  // 10. Executive Headline
  const topKpi = kpis[0];
  let executiveHeadline = `Analyzed ${rowCount.toLocaleString()} records across ${colCount} fields (Health Score: ${healthScore}/100).`;
  if (topKpi) {
    const dirWord =
      topKpi.growthPct > 3 ? `up ${topKpi.growthPct.toFixed(1)}%` : topKpi.growthPct < -3 ? `down ${Math.abs(topKpi.growthPct).toFixed(1)}%` : 'stable';
    executiveHeadline = `${topKpi.label} totals ${formatMetricValue(topKpi.total, topKpi.type)} (${dirWord}), with ${correlations.length} significant driver(s) and ${anomaliesDetailed.length} outlier(s) surfaced across ${rowCount.toLocaleString()} records.`;
  }

  return {
    executiveHeadline,
    dataHealth,
    columnProfiles,
    kpis,
    correlations,
    correlationMatrix: {
      columns: matrixCols.map((c) => c.name),
      values: matrixValues,
    },
    anomaliesDetailed,
    segments,
    forecasts,
    recommendationsDetailed,
    recommendedCharts,
    primaryLabelColumn,
    primaryMetricColumn,
  };
}
