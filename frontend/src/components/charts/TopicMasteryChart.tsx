import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface TopicMasteryDatum {
  topic: string;
  mastery: number;
}

export function TopicMasteryChart({ data }: { data: TopicMasteryDatum[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="#E5E7EB" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="topic"
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#64748B', fontSize: 11 }}
        />
        <YAxis
          domain={[0, 100]}
          unit="%"
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#64748B', fontSize: 12 }}
        />
        <Tooltip
          formatter={(val) => [`${val}%`, 'Mastery']}
          contentStyle={{
            borderRadius: '10px',
            borderColor: '#E5E7EB',
            fontSize: '12px',
          }}
        />
        <Bar dataKey="mastery" fill="#635BDB" radius={[6, 6, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}
