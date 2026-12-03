'use client';

import { useMemo, useState } from 'react';
import { Download, SlidersHorizontal } from 'lucide-react';
import { ParsedData, parseNumericValue } from '@/lib/utils/dataParser';
import { DeepInsights } from '@/lib/utils/analyticsEngine';
import { exportChartAsPNG, exportChartAsSVG, exportChartAsPDF } from '@/lib/utils/export';
import BarChart from '@/components/charts/BarChart';
import LineChart from '@/components/charts/LineChart';
import AreaChart from '@/components/charts/AreaChart';
import PieChart from '@/components/charts/PieChart';
import RadarChart from '@/components/charts/RadarChart';
import ScatterChart from '@/components/charts/ScatterChart';
import DistributionChart from '@/components/charts/DistributionChart';
import ParetoChart from '@/components/charts/ParetoChart';

interface ChartStudioTabProps {
  data: ParsedData;
  deep: DeepInsights;
}

type ChartType = 'bar' | 'line' | 'area' | 'pie' | 'radar' | 'scatter' | 'pareto' | 'histogram';
type AggregationType = 'raw' | 'sum' | 'avg' | 'max' | 'min' | 'count';
type SortOrder = 'original' | 'desc' | 'asc';

export default function ChartStudioTab({ data, deep }: ChartStudioTabProps) {
  const numericCols = useMemo(
    () =>
      deep.columnProfiles
        .filter((p) => p.type === 'currency' || p.type === 'percentage' || p.type === 'numeric')
        .map((p) => p.name),
    [deep]
  );

  const [chartType, setChartType] = useState<ChartType>('bar');
  const [xColumn, setXColumn] = useState<string>(deep.primaryLabelColumn || data.columns[0] || '');
  const [yColumn, setYColumn] = useState<string>(deep.primaryMetricColumn || numericCols[0] || data.columns[0] || '');
  const [secondaryY, setSecondaryY] = useState<string>('');
  const [aggregation, setAggregation] = useState<AggregationType>('sum');
  const [sortOrder, setSortOrder] = useState<SortOrder>('original');
  const [limit, setLimit] = useState<number>(25);

  const xIndex = data.columns.indexOf(xColumn);
  const yIndex = data.columns.indexOf(yColumn);
  const secIndex = secondaryY ? data.columns.indexOf(secondaryY) : -1;

  const processed = useMemo(() => {
    if (xIndex === -1 || yIndex === -1) return [];

    if (aggregation === 'raw' || chartType === 'scatter') {
      const rows = data.rows.slice(0, limit).map((row, idx) => ({
        [xColumn]: String(row[xIndex] || `#${idx + 1}`),
        [yColumn]: parseNumericValue(row[yIndex]) ?? 0,
        ...(secIndex !== -1 ? { [secondaryY]: parseNumericValue(row[secIndex]) ?? 0 } : {}),
      }));
      if (sortOrder === 'desc') rows.sort((a, b) => Number(b[yColumn]) - Number(a[yColumn]));
      if (sortOrder === 'asc') rows.sort((a, b) => Number(a[yColumn]) - Number(b[yColumn]));
      return rows;
    }

    const groups = new Map<string, { yVals: number[]; secVals: number[]; count: number }>();
    data.rows.forEach((row) => {
      const key = String(row[xIndex] || 'Unknown').trim() || 'Unknown';
      const yVal = parseNumericValue(row[yIndex]);
      const sVal = secIndex !== -1 ? parseNumericValue(row[secIndex]) : null;
      const g = groups.get(key) || { yVals: [], secVals: [], count: 0 };
      if (yVal !== null) g.yVals.push(yVal);
      if (sVal !== null) g.secVals.push(sVal);
      g.count += 1;
      groups.set(key, g);
    });

    const reduce = (vals: number[], count: number) => {
      if (aggregation === 'count') return count;
      if (vals.length === 0) return 0;
      if (aggregation === 'sum') return vals.reduce((a, b) => a + b, 0);
      if (aggregation === 'avg') return vals.reduce((a, b) => a + b, 0) / vals.length;
      if (aggregation === 'max') return Math.max(...vals);
      if (aggregation === 'min') return Math.min(...vals);
      return vals[0];
    };

    const result = Array.from(groups.entries()).map(([key, g]) => ({
      [xColumn]: key,
      name: key,
      value: Number(reduce(g.yVals, g.count).toFixed(2)),
      [yColumn]: Number(reduce(g.yVals, g.count).toFixed(2)),
      ...(secIndex !== -1
        ? { [secondaryY]: Number(reduce(g.secVals, g.count).toFixed(2)) }
        : {}),
    }));

    if (sortOrder === 'desc') result.sort((a, b) => b.value - a.value);
    if (sortOrder === 'asc') result.sort((a, b) => a.value - b.value);

    return result.slice(0, limit);
  }, [data.rows, xIndex, yIndex, secIndex, xColumn, yColumn, secondaryY, aggregation, chartType, sortOrder, limit]);

  const scatterPoints = useMemo(() => {
    if (xIndex === -1 || yIndex === -1) return [];
    const labelIdx = data.columns.indexOf(deep.primaryLabelColumn);
    return data.rows
      .map((r, i) => {
        const xv = parseNumericValue(r[xIndex]);
        const yv = parseNumericValue(r[yIndex]);
        if (xv === null || yv === null) return null;
        return {
          x: xv,
          y: yv,
          label: labelIdx >= 0 ? String(r[labelIdx] || `Row ${i + 1}`) : `Row ${i + 1}`,
        };
      })
      .filter((p): p is { x: number; y: number; label: string } => p !== null);
  }, [data.rows, data.columns, xIndex, yIndex, deep.primaryLabelColumn]);

  const histogramValues = useMemo(() => {
    if (yIndex === -1) return [];
    return data.rows.map((r) => parseNumericValue(r[yIndex])).filter((v): v is number => v !== null);
  }, [data.rows, yIndex]);

  const paretoItems = useMemo(() => {
    const sorted = [...processed].sort((a, b) => Number(b[yColumn]) - Number(a[yColumn]));
    const total = sorted.reduce((s, r) => s + Number(r[yColumn] || 0), 0);
    let running = 0;
    return sorted.map((r) => {
      const val = Number(r[yColumn] || 0);
      const share = total > 0 ? (val / total) * 100 : 0;
      running += share;
      return {
        name: String(r[xColumn]),
        sum: val,
        avg: val,
        count: 1,
        sharePct: share,
        cumulativePct: Number(running.toFixed(1)),
      };
    });
  }, [processed, xColumn, yColumn]);

  return (
    <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5 text-blue-600" />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Interactive Chart Studio</h2>
            <p className="text-xs text-slate-500">Slice, aggregate, compare secondary metrics, and export</p>
          </div>
        </div>

        {/* Preset pills */}
        {deep.recommendedCharts.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {deep.recommendedCharts.map((preset, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setChartType(preset.chartType === 'forecast' ? 'area' : preset.chartType);
                  setXColumn(preset.xColumn);
                  setYColumn(preset.yColumn);
                  setAggregation(preset.aggregation);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors"
              >
                ✨ {preset.title}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">Chart Type</label>
          <select
            value={chartType}
            onChange={(e) => setChartType(e.target.value as ChartType)}
            className="w-full px-3 py-2 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="bar">Bar Chart</option>
            <option value="line">Line Chart</option>
            <option value="area">Area Chart</option>
            <option value="pie">Donut / Pie</option>
            <option value="pareto">Pareto (80/20)</option>
            <option value="scatter">Scatter + Trendline</option>
            <option value="histogram">Distribution Histogram</option>
            <option value="radar">Radar Chart</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            {chartType === 'histogram' ? 'Target Metric' : 'X Axis / Dimension'}
          </label>
          <select
            value={chartType === 'histogram' ? yColumn : xColumn}
            onChange={(e) =>
              chartType === 'histogram' ? setYColumn(e.target.value) : setXColumn(e.target.value)
            }
            className="w-full px-3 py-2 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
          >
            {(chartType === 'histogram' ? numericCols : data.columns).map((col) => (
              <option key={col} value={col}>
                {col}
              </option>
            ))}
          </select>
        </div>

        {chartType !== 'histogram' && (
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Primary Y Axis</label>
            <select
              value={yColumn}
              onChange={(e) => setYColumn(e.target.value)}
              className="w-full px-3 py-2 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
            >
              {data.columns.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>
        )}

        {['bar', 'line', 'area'].includes(chartType) && (
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Compare Y2 (Optional)</label>
            <select
              value={secondaryY}
              onChange={(e) => setSecondaryY(e.target.value)}
              className="w-full px-3 py-2 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">None</option>
              {numericCols
                .filter((c) => c !== yColumn)
                .map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
            </select>
          </div>
        )}

        {!['scatter', 'histogram'].includes(chartType) && (
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Aggregation</label>
            <select
              value={aggregation}
              onChange={(e) => setAggregation(e.target.value as AggregationType)}
              className="w-full px-3 py-2 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="sum">Sum (Grouped)</option>
              <option value="avg">Average (Grouped)</option>
              <option value="max">Maximum</option>
              <option value="min">Minimum</option>
              <option value="count">Record Count</option>
              <option value="raw">Raw Rows</option>
            </select>
          </div>
        )}

        {!['scatter', 'histogram'].includes(chartType) && (
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Sort & Limit</label>
            <div className="flex gap-1.5">
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                className="w-full px-2 py-2 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none"
              >
                <option value="original">Order</option>
                <option value="desc">High → Low</option>
                <option value="asc">Low → High</option>
              </select>
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="w-20 px-2 py-2 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={200}>All</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Chart Canvas */}
      <div id="chart-container" className="p-4 sm:p-6 bg-slate-50/60 border border-slate-200/70 rounded-2xl mb-5">
        {chartType === 'bar' && (
          <BarChart data={processed} xKey={xColumn} yKey={yColumn} secondaryKey={secondaryY || undefined} height={380} />
        )}
        {chartType === 'line' && (
          <LineChart data={processed} xKey={xColumn} yKey={yColumn} secondaryKey={secondaryY || undefined} height={380} />
        )}
        {chartType === 'area' && (
          <AreaChart data={processed} xKey={xColumn} yKey={yColumn} secondaryKey={secondaryY || undefined} height={380} />
        )}
        {chartType === 'pie' && <PieChart data={processed} nameKey="name" valueKey="value" height={380} />}
        {chartType === 'radar' && <RadarChart data={processed} dataKey="value" title={yColumn} height={380} />}
        {chartType === 'pareto' && <ParetoChart items={paretoItems} metricName={yColumn} height={380} />}
        {chartType === 'scatter' && (
          <ScatterChart points={scatterPoints} xLabel={xColumn} yLabel={yColumn} height={380} />
        )}
        {chartType === 'histogram' && <DistributionChart values={histogramValues} columnName={yColumn} height={380} />}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => exportChartAsPNG('chart-container', `datavision-${chartType}`)}
          className="px-4 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-200 transition-colors flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          Export PNG
        </button>
        <button
          onClick={() => exportChartAsSVG('chart-container', `datavision-${chartType}`)}
          className="px-4 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-200 transition-colors flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          Export SVG
        </button>
        <button
          onClick={() => exportChartAsPDF('chart-container', `datavision-${chartType}`)}
          className="px-4 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-200 transition-colors flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          Export PDF
        </button>
      </div>
    </div>
  );
}
