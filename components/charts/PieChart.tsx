'use client';

import {
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface PieChartProps {
  data: any[];
  nameKey: string;
  valueKey: string;
  title?: string;
  colors?: string[];
  height?: number;
}

const COLORS = ['#2563eb', '#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#ef4444', '#6366f1'];

export default function PieChart({
  data,
  nameKey,
  valueKey,
  title,
  colors = COLORS,
  height = 340,
}: PieChartProps) {
  return (
    <div className="w-full h-full">
      {title && <h3 className="text-base font-semibold text-gray-900 mb-3">{title}</h3>}
      <ResponsiveContainer width="100%" height={height}>
        <RechartsPieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={58}
            outerRadius={100}
            paddingAngle={3}
            dataKey={valueKey}
            nameKey={nameKey}
            label={({ name, percent }) =>
              percent >= 0.04 ? `${String(name).slice(0, 14)} ${(percent * 100).toFixed(0)}%` : ''
            }
            labelLine={false}
          >
            {data.map((_, index) => (
              <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
            ))}
          </Pie>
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
        </RechartsPieChart>
      </ResponsiveContainer>
    </div>
  );
}
