'use client';

import { ResponsiveContainer, AreaChart, Area } from 'recharts';
import { TrendingUp, TrendingDown, Minus, DollarSign, Percent, Hash } from 'lucide-react';
import { KPIMetric, formatMetricValue } from '@/lib/utils/analyticsEngine';

interface KpiCardsStripProps {
  kpis: KPIMetric[];
}

export default function KpiCardsStrip({ kpis }: KpiCardsStripProps) {
  if (!kpis || kpis.length === 0) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
      {kpis.map((kpi, idx) => {
        const isUp = kpi.growthPct > 2;
        const isDown = kpi.growthPct < -2;
        const mainValue =
          kpi.type === 'percentage'
            ? formatMetricValue(kpi.mean, 'percentage')
            : formatMetricValue(kpi.total, kpi.type);
        const subLabel = kpi.type === 'percentage' ? 'Dataset Avg' : 'Total';
        const strokeColor = isDown ? '#e11d48' : isUp ? '#059669' : '#2563eb';
        const gradId = `kpi_spark_${idx}`;

        return (
          <div
            key={kpi.column}
            className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl p-5 shadow-soft hover:shadow-soft-lg transition-all"
          >
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="p-2 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                  {kpi.type === 'currency' ? (
                    <DollarSign className="w-4 h-4" />
                  ) : kpi.type === 'percentage' ? (
                    <Percent className="w-4 h-4" />
                  ) : (
                    <Hash className="w-4 h-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500 truncate">
                    {kpi.label}
                  </p>
                  <p className="text-[11px] text-slate-400">{subLabel}</p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                  isUp
                    ? 'bg-emerald-50 text-emerald-700'
                    : isDown
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {isUp ? (
                  <TrendingUp className="w-3 h-3" />
                ) : isDown ? (
                  <TrendingDown className="w-3 h-3" />
                ) : (
                  <Minus className="w-3 h-3" />
                )}
                {kpi.growthPct >= 0 ? '+' : ''}
                {kpi.growthPct.toFixed(1)}%
              </span>
            </div>

            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="text-2xl font-bold text-slate-900 tracking-tight">{mainValue}</div>
                <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
                  <span>Avg: {formatMetricValue(kpi.mean, kpi.type)}</span>
                  <span>•</span>
                  <span>R² {kpi.rSquared.toFixed(2)}</span>
                </div>
              </div>

              {kpi.sparkline.length >= 2 && (
                <div className="w-24 h-12 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={kpi.sparkline}>
                      <defs>
                        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={strokeColor} stopOpacity={0.28} />
                          <stop offset="95%" stopColor={strokeColor} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke={strokeColor}
                        strokeWidth={2}
                        fill={`url(#${gradId})`}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
