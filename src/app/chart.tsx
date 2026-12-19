import {
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import { fa, day, totals, type Session } from "@/model";
export default function Chart({
  history,
  now,
  zone,
}: {
  history: Session[];
  now: number;
  zone: string;
}) {
  const values = totals(history, zone);
  const days = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
  const data = days.map((_, i) => {
    const t = now - (6 - i) * 86400000,
      date = day(t, zone);
    return {
      label: days[(new Date(date).getUTCDay() + 1) % 7],
      value: +((values.get(date) || 0) / 3600000).toFixed(2),
    };
  });
  return (
    <div dir="ltr" style={{ height: 204, marginTop: 22 }}>
      <ResponsiveContainer>
        <BarChart data={data}>
          <CartesianGrid
            stroke="var(--line)"
            strokeDasharray="4 5"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tickMargin={12}
          />
          <YAxis
            width={27}
            axisLine={false}
            tickLine={false}
            tickFormatter={fa}
            domain={[0, "auto"]}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ fill: "#8b7cff11" }}
            formatter={(v) => [fa(String(v)), "ساعت"]}
            contentStyle={{
              background: "var(--card)",
              borderRadius: 12,
              border: "1px solid var(--line)",
            }}
          />
          <Bar dataKey="value" radius={[7, 7, 4, 4]} maxBarSize={32}>
            {data.map((x, i) => (
              <Cell key={i} fill={i === 6 ? "var(--accent)" : "#8779eb88"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
