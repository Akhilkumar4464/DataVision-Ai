'use client';

import {
  ComposedChart,
  Scatter,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface ScatterPoint {
  x: number;
  y: number;
  label?: string;
}

interface ScatterChartProps {
  points: ScatterPoint[];
  xLabel: string;
  yLabel: string;
  title?: string;
  height?: number;
}

const formatAxis = (val: any) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return String(val);
  const abs = Math.abs(num);
  if (abs >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString(undefined, { maximumFractionDigits: 2 });
};

export default function ScatterChart({
  points,
  xLabel,
  yLabel,
  title,
  height = 340,
}: ScatterChartProps) {
  // Compute OLS trendline endpoints
  let trendline: { x: number; trendY: number }[] = [];
  if (points.length >= 2) {
    const n = points.length;
    const meanX = points.reduce((s, p) => s + p.x, 0) / n;
    const meanY = points.reduce((s, p) => s + p.y, 0) / n;
    let num = 0;
    let den = 0;
    for (const p of points) {
      num += (p.x - meanX) * (p.y - meanY);
      den += (p.x - meanX) * (p.x - meanX);
    }
    const slope = den === 0 ? 0 : num / den;
    const intercept = meanY - slope * meanX;
    const minX = Math.min(...points.map((p) => p.x));
    const maxX = Math.max(...points.map((p) => p.x));
    trendline = [
      { x: minX, trendY: slope * minX + intercept },
      { x: maxX, trendY: slope * maxX + intercept },
    ];
  }

  // Merge trendline into sorted chart points for ComposedChart
  const combined = [
    ...points.map((p) => ({ x: p.x, y: p.y, label: p.label })),
    ...trendline.map((t) => ({ x: t.x, trendY: t.trendY })),
  ].sort((a, b) => a.x - b.x);

  return (
    <div className="w-full h-full">
      {title && <h3 className="text-base font-semibold text-gray-900 mb-3">{title}</h3>}
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={combined} margin={{ top: 12, right: 20, left: 8, bottom: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis
            dataKey="x"
            type="number"
            domain={['auto', 'auto']}
            name={xLabel}
            tickFormatter={formatAxis}
            tick={{ fontSize: 12, fill: '#6b7280' }}
            label={{ value: xLabel, position: 'insideBottom', offset: -8, fontSize: 12, fill: '#4b5563' }}
          />
          <YAxis
            dataKey="y"
            type="number"
            domain={['auto', 'auto']}
            name={yLabel}
            tickFormatter={formatAxis}
            tick={{ fontSize: 12, fill: '#6b7280' }}
          />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const pt = payload[0]?.payload;
              if (pt?.y === undefined) return null;
              return (
                <div className="bg-slate-900 text-white px-3 py-2 rounded-lg text-xs shadow-lg">
                  {pt.label && <div className="font-semibold text-blue-300 mb-1">{pt.label}</div>}
                  <div>
                    {xLabel}: <span className="font-medium">{Number(pt.x).toLocaleString()}</span>
                  </div>
                  <div>
                    {yLabel}: <span className="font-medium">{Number(pt.y).toLocaleString()}</span>
                  </div>
                </div>
              );
            }}
          />
          <Scatter name="Records" dataKey="y" fill="#2563eb" fillOpacity={0.78} />
          {trendline.length === 2 && (
            <Line
              type="linear"
              dataKey="trendY"
              stroke="#f59e0b"
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={false}
              name="OLS Trend"
              connectNulls
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
