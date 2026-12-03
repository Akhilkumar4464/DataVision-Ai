'use client';

import {
  Sparkles,
  TrendingUp,
  AlertTriangle,
  Lightbulb,
  ShieldCheck,
  GitBranch,
  Layers,
  ArrowUpRight,
} from 'lucide-react';
import { DeepInsights, formatMetricValue } from '@/lib/utils/analyticsEngine';
import { Insights } from '@/lib/utils/insights';
import ForecastChart from '@/components/charts/ForecastChart';
import ParetoChart from '@/components/charts/ParetoChart';
import AreaChart from '@/components/charts/AreaChart';
import { ParsedData, parseNumericValue } from '@/lib/utils/dataParser';

interface InsightsOverviewTabProps {
  data: ParsedData;
  insights: Insights;
  deep: DeepInsights;
  onInspectCorrelation: (colA: string, colB: string) => void;
  onInspectAnomaliesInTable: () => void;
}

export default function InsightsOverviewTab({
  data,
  insights,
  deep,
  onInspectCorrelation,
  onInspectAnomaliesInTable,
}: InsightsOverviewTabProps) {
  const primaryForecast = deep.forecasts[0];
  const primarySegment = deep.segments[0];

  // Build fallback trajectory data if forecast isn't available
  const trajectoryData = (() => {
    const xIdx = data.columns.indexOf(deep.primaryLabelColumn);
    const yIdx = data.columns.indexOf(deep.primaryMetricColumn);
    if (xIdx === -1 || yIdx === -1) return [];
    return data.rows.slice(0, 30).map((r, i) => ({
      [deep.primaryLabelColumn]: String(r[xIdx] || `#${i + 1}`),
      [deep.primaryMetricColumn]: parseNumericValue(r[yIdx]) ?? 0,
    }));
  })();

  const impactStyles: Record<string, string> = {
    High: 'bg-rose-50 text-rose-700 border-rose-200',
    Medium: 'bg-amber-50 text-amber-700 border-amber-200',
    Low: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <div className="space-y-6">
      {/* Executive Narrative + Data Health */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-white rounded-2xl p-6 shadow-soft-lg">
          <div className="flex items-center gap-2 text-blue-300 text-xs font-semibold uppercase tracking-wider mb-2">
            <Sparkles className="w-4 h-4" />
            Executive Intelligence Summary
          </div>
          <p className="text-base sm:text-lg font-medium leading-relaxed text-slate-100 mb-4">
            {insights.summary}
          </p>
          {insights.trends.length > 0 && (
            <div className="border-t border-white/10 pt-4 space-y-2">
              {insights.trends.slice(0, 4).map((t, i) => (
                <div key={i} className="flex items-start gap-2 text-sm text-slate-300">
                  <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{t}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Data Health Card */}
        <div className="bg-white/90 border border-slate-200/80 rounded-2xl p-6 shadow-soft flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-semibold text-slate-900">Data Health</h3>
              </div>
              <span
                className={`text-sm font-bold px-2.5 py-1 rounded-full ${
                  deep.dataHealth.score >= 85
                    ? 'bg-emerald-50 text-emerald-700'
                    : deep.dataHealth.score >= 65
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {deep.dataHealth.score}/100
              </span>
            </div>

            <div className="w-full bg-slate-100 rounded-full h-2.5 mb-4 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  deep.dataHealth.score >= 85
                    ? 'bg-emerald-500'
                    : deep.dataHealth.score >= 65
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${deep.dataHealth.score}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center mb-4">
              <div className="p-2 bg-slate-50 rounded-xl">
                <div className="text-sm font-bold text-slate-900">{deep.dataHealth.completenessPct}%</div>
                <div className="text-[11px] text-slate-500">Complete</div>
              </div>
              <div className="p-2 bg-slate-50 rounded-xl">
                <div className="text-sm font-bold text-slate-900">{deep.dataHealth.duplicateRows}</div>
                <div className="text-[11px] text-slate-500">Duplicates</div>
              </div>
              <div className="p-2 bg-slate-50 rounded-xl">
                <div className="text-sm font-bold text-slate-900">{deep.dataHealth.outlierCount}</div>
                <div className="text-[11px] text-slate-500">Outliers</div>
              </div>
            </div>
          </div>

          <ul className="space-y-1.5 text-xs text-slate-600 border-t border-slate-100 pt-3">
            {deep.dataHealth.issues.map((issue, idx) => (
              <li key={idx}>• {issue}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Multi-Chart Executive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
          {primaryForecast ? (
            <>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {primaryForecast.metric.replace(/_/g, ' ')} Trajectory & Forecast
                  </h3>
                  <p className="text-xs text-slate-500">
                    OLS trend fit R² = {primaryForecast.rSquared} • Projected{' '}
                    <span
                      className={
                        primaryForecast.projectedChangePct >= 0
                          ? 'text-emerald-600 font-semibold'
                          : 'text-rose-600 font-semibold'
                      }
                    >
                      {primaryForecast.projectedChangePct >= 0 ? '+' : ''}
                      {primaryForecast.projectedChangePct}%
                    </span>{' '}
                    with 90% CI
                  </p>
                </div>
              </div>
              <ForecastChart
                points={primaryForecast.points}
                metricName={primaryForecast.metric.replace(/_/g, ' ')}
                height={290}
              />
            </>
          ) : (
            <>
              <h3 className="text-base font-semibold text-slate-900 mb-1">
                {deep.primaryMetricColumn.replace(/_/g, ' ')} Overview
              </h3>
              <p className="text-xs text-slate-500 mb-3">Plotted by {deep.primaryLabelColumn}</p>
              <AreaChart
                data={trajectoryData}
                xKey={deep.primaryLabelColumn}
                yKey={deep.primaryMetricColumn}
                height={290}
              />
            </>
          )}
        </div>

        <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
          {primarySegment ? (
            <>
              <div className="mb-2">
                <h3 className="text-base font-semibold text-slate-900">
                  {primarySegment.metric.replace(/_/g, ' ')} by {primarySegment.dimension} (Pareto 80/20)
                </h3>
                <p className="text-xs text-slate-500">
                  Top {primarySegment.paretoCount} of {primarySegment.items.length} segments drive{' '}
                  <span className="font-semibold text-slate-700">{primarySegment.paretoSharePct}%</span> of total
                </p>
              </div>
              <ParetoChart
                items={primarySegment.items}
                metricName={primarySegment.metric.replace(/_/g, ' ')}
                height={290}
              />
            </>
          ) : (
            <div className="h-full flex flex-col justify-center">
              <div className="flex items-center gap-2 mb-3">
                <GitBranch className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-semibold text-slate-900">Top Statistical Drivers</h3>
              </div>
              {deep.correlations.length > 0 ? (
                <div className="space-y-3">
                  {deep.correlations.slice(0, 4).map((c, idx) => (
                    <button
                      key={idx}
                      onClick={() => onInspectCorrelation(c.colA, c.colB)}
                      className="w-full text-left p-3 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200/70 transition-colors flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {c.colA.replace(/_/g, ' ')} ↔ {c.colB.replace(/_/g, ' ')}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">{c.interpretation}</div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold shrink-0 ${
                          c.r >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        r={c.r}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  Upload a dataset with categorical segments or multiple numeric variables for driver & Pareto charts.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Drivers & Segment Spotlight (when segment chart already shown) */}
      {(deep.correlations.length > 0 || deep.segments.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <GitBranch className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-semibold text-slate-900">Key Correlation Drivers</h3>
              </div>
              <span className="text-xs text-slate-500">{deep.correlations.length} significant</span>
            </div>
            {deep.correlations.length === 0 ? (
              <p className="text-sm text-slate-500">No strong linear correlations (|r| ≥ 0.35) detected.</p>
            ) : (
              <div className="space-y-2.5">
                {deep.correlations.slice(0, 4).map((c, idx) => (
                  <button
                    key={idx}
                    onClick={() => onInspectCorrelation(c.colA, c.colB)}
                    className="w-full text-left p-3 rounded-xl bg-slate-50 hover:bg-indigo-50/60 border border-slate-200/70 transition-all flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                        <span className="truncate">
                          {c.colA.replace(/_/g, ' ')} ↔ {c.colB.replace(/_/g, ' ')}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 shrink-0" />
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{c.interpretation}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold shrink-0 ${
                        c.r >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      r = {c.r}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
            <div className="flex items-center gap-2 mb-4">
              <Layers className="w-5 h-5 text-blue-600" />
              <h3 className="text-base font-semibold text-slate-900">Segment Concentration</h3>
            </div>
            {deep.segments.length === 0 ? (
              <p className="text-sm text-slate-500">No low-cardinality categorical dimensions detected for segmentation.</p>
            ) : (
              <div className="space-y-3">
                {deep.segments[0].items.slice(0, 5).map((item) => (
                  <div key={item.name}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-800">{item.name}</span>
                      <span className="text-slate-600">
                        {formatMetricValue(item.sum, deep.segments[0].metricType)} ({item.sharePct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-600 to-indigo-500 rounded-full"
                        style={{ width: `${Math.min(100, item.sharePct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Actionable Recommendations & Detected Anomalies */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
          <div className="flex items-center gap-2 mb-4">
            <Lightbulb className="w-5 h-5 text-purple-600" />
            <h3 className="text-base font-semibold text-slate-900">Actionable Recommendations</h3>
          </div>
          <div className="space-y-3">
            {deep.recommendationsDetailed.map((rec, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${
                      impactStyles[rec.impact] || impactStyles.Low
                    }`}
                  >
                    {rec.impact} Impact
                  </span>
                  <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-blue-50 text-blue-700">
                    {rec.category}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900">{rec.title}</div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{rec.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              <h3 className="text-base font-semibold text-slate-900">
                Statistical Anomalies ({deep.anomaliesDetailed.length})
              </h3>
            </div>
            {deep.anomaliesDetailed.length > 0 && (
              <button
                onClick={onInspectAnomaliesInTable}
                className="text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                Inspect in Table →
              </button>
            )}
          </div>

          {deep.anomaliesDetailed.length === 0 ? (
            <div className="p-6 text-center bg-emerald-50/50 border border-emerald-200/60 rounded-xl">
              <p className="text-sm font-medium text-emerald-800">All values within normal variance</p>
              <p className="text-xs text-emerald-600 mt-1">
                No records exceeded IQR or ±2.0σ statistical outlier thresholds.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
              {deep.anomaliesDetailed.slice(0, 8).map((anom, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl border text-xs ${
                    anom.severity === 'critical'
                      ? 'bg-rose-50/70 border-rose-200'
                      : 'bg-amber-50/70 border-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-slate-900">
                      Row {anom.rowIndex} • {anom.rowLabel} ({anom.column})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-mono font-bold text-[11px] ${
                        anom.severity === 'critical'
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-500 text-white'
                      }`}
                    >
                      {anom.zScore > 0 ? '+' : ''}
                      {anom.zScore}σ
                    </span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{anom.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
