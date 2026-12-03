'use client';

import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { ForecastPoint } from '@/lib/utils/analyticsEngine';

interface ForecastChartProps {
  points: ForecastPoint[];
  metricName: string;
  title?: string;
  height?: number;
}

const formatAxis = (val: any) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return String(val);
  const abs = Math.abs(num);
  if (abs >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString();
};

export default function ForecastChart({
  points,
  metricName,
  title,
  height = 340,
}: ForecastChartProps) {
  return (
    <div className="w-full h-full">
      {title && <h3 className="text-base font-semibold text-gray-900 mb-3">{title}</h3>}
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={points} margin={{ top: 12, right: 20, left: 8, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#6b7280' }}
            axisLine={{ stroke: '#e5e7eb' }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={formatAxis}
            tick={{ fontSize: 12, fill: '#6b7280' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(value: any) =>
              typeof value === 'number' ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : value
            }
            contentStyle={{
              backgroundColor: 'rgba(15, 23, 42, 0.94)',
              border: 'none',
              borderRadius: '10px',
              color: '#f8fafc',
              fontSize: '12px',
            }}
            itemStyle={{ color: '#f8fafc' }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Area
            type="monotone"
            dataKey="upper"
            name="Upper 90% CI"
            stroke="none"
            fill="#8b5cf6"
            fillOpacity={0.14}
            connectNulls={false}
          />
          <Area
            type="monotone"
            dataKey="lower"
            name="Lower 90% CI"
            stroke="none"
            fill="#ffffff"
            fillOpacity={0.8}
            connectNulls={false}
          />
          <Line
            type="monotone"
            dataKey="actual"
            name={`Actual ${metricName}`}
            stroke="#2563eb"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#2563eb' }}
          />
          <Line
            type="monotone"
            dataKey="trend"
            name="OLS Trendline"
            stroke="#94a3b8"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="forecast"
            name="Projected Forecast"
            stroke="#7c3aed"
            strokeWidth={2.5}
            strokeDasharray="6 3"
            dot={{ r: 4, fill: '#7c3aed' }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
