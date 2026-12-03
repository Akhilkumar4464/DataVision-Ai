'use client';

import {
  RadarChart as RechartsRadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface RadarChartProps {
  data: any[];
  dataKey: string;
  title?: string;
  color?: string;
  height?: number;
}

export default function RadarChart({
  data,
  dataKey,
  title,
  color = '#2563eb',
  height = 340,
}: RadarChartProps) {
  return (
    <div className="w-full h-full">
      {title && <h3 className="text-base font-semibold text-gray-900 mb-3">{title}</h3>}
      <ResponsiveContainer width="100%" height={height}>
        <RechartsRadarChart data={data.slice(0, 10)}>
          <PolarGrid stroke="#e5e7eb" />
          <PolarAngleAxis dataKey="name" tick={{ fontSize: 11, fill: '#4b5563' }} />
          <PolarRadiusAxis tick={{ fontSize: 10, fill: '#9ca3af' }} />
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
          <Radar
            name={title || 'Value'}
            dataKey={dataKey}
            stroke={color}
            fill={color}
            fillOpacity={0.35}
            strokeWidth={2}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
        </RechartsRadarChart>
      </ResponsiveContainer>
    </div>
  );
}
