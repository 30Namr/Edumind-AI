import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

interface QuizPoint {
  date: string;
  score: number;
  topic: string;
}

export function QuizScoreTrendChart({ data }: { data: QuizPoint[] }) {
  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, left: -14, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
          <Line
            type="monotone"
            dataKey="score"
            name="Score %"
            stroke="#0d9488"
            strokeWidth={2.5}
            dot={{ r: 4, fill: '#0d9488' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
