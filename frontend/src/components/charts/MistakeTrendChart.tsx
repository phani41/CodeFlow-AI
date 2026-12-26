import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface MistakeDatum {
  week: string;
  mistakes: number;
}

export function MistakeTrendChart({ data }: { data: MistakeDatum[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
        <CartesianGrid stroke="#E5E7EB" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="week"
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#64748B', fontSize: 12 }}
        />
        <YAxis
          allowDecimals={false}
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#64748B', fontSize: 12 }}
        />
        <Tooltip
          contentStyle={{
            borderRadius: '10px',
            borderColor: '#E5E7EB',
            fontSize: '12px',
          }}
        />
        <Line
          type="monotone"
          dataKey="mistakes"
          name="Repeated mistakes"
          stroke="#8B7CF6"
          strokeWidth={2.5}
          dot={{ r: 4, fill: '#8B7CF6', strokeWidth: 2, stroke: '#FFFFFF' }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
