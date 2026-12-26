import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface ActivityDatum {
  label?: string;
  day?: string;
  sessions: number;
  predictions?: number;
}

export function ActivityChart({ data }: { data: ActivityDatum[] }) {
  const xKey = data[0]?.label !== undefined ? 'label' : 'day';
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="codeflowPrimaryFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#635BDB" stopOpacity={0.24} />
            <stop offset="100%" stopColor="#635BDB" stopOpacity={0.01} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#E5E7EB" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey={xKey}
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
            boxShadow: '0 8px 20px rgba(15,23,42,0.08)',
            fontSize: '12px',
          }}
        />
        <Area
          type="monotone"
          dataKey="sessions"
          name="Coding sessions"
          stroke="#635BDB"
          strokeWidth={2.5}
          fill="url(#codeflowPrimaryFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
