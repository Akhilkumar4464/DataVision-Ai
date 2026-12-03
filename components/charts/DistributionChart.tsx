'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface DistributionChartProps {
  values: number[];
  columnName: string;
  bins?: number;
  height?: number;
}

export default function DistributionChart({
  values,
  columnName,
  bins = 8,
  height = 320,
}: DistributionChartProps) {
  if (values.length === 0) {
    return <p className="text-sm text-gray-500 py-10 text-center">No numeric values to plot distribution.</p>;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const binCount = min === max ? 1 : Math.min(bins, Math.max(4, Math.ceil(Math.sqrt(values.length))));
  const width = min === max ? 1 : (max - min) / binCount;

  const histogram = Array.from({ length: binCount }, (_, idx) => {
    const start = min + idx * width;
    const end = idx === binCount - 1 ? max : start + width;
    const count = values.filter((v) => (idx === binCount - 1 ? v >= start && v <= end : v >= start && v < end)).length;
    const fmt = (n: number) =>
      Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(1)}K` : n.toFixed(n % 1 === 0 ? 0 : 1);
    return {
      range: min === max ? fmt(min) : `${fmt(start)}–${fmt(end)}`,
      count,
    };
  });

  return (
    <div className="w-full h-full">
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={histogram} margin={{ top: 12, right: 20, left: 8, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
          <XAxis dataKey="range" tick={{ fontSize: 11, fill: '#6b7280' }} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false} />
          <Tooltip
            formatter={(value: any) => [`${value} records`, 'Frequency']}
            contentStyle={{
              backgroundColor: 'rgba(15, 23, 42, 0.94)',
              border: 'none',
              borderRadius: '10px',
              color: '#f8fafc',
              fontSize: '12px',
            }}
            itemStyle={{ color: '#f8fafc' }}
          />
          <Bar dataKey="count" name={`${columnName} Frequency`} fill="#0ea5e9" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
