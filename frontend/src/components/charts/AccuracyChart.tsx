import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface AccuracyDatum {
  week: string;
  accuracy: number;
}

export function AccuracyChart({ data }: { data: AccuracyDatum[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="#E5E7EB" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="week"
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#64748B', fontSize: 12 }}
        />
        <YAxis
          domain={[0, 100]}
          unit="%"
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#64748B', fontSize: 12 }}
        />
        <Tooltip
          formatter={(val) => [`${val}%`, 'Accuracy']}
          contentStyle={{
            borderRadius: '10px',
            borderColor: '#E5E7EB',
            boxShadow: '0 8px 20px rgba(15,23,42,0.08)',
            fontSize: '12px',
          }}
        />
        <Line
          type="monotone"
          dataKey="accuracy"
          stroke="#16A37A"
          strokeWidth={2.5}
          dot={{ r: 4, fill: '#16A37A', strokeWidth: 2, stroke: '#FFFFFF' }}
          activeDot={{ r: 6 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
