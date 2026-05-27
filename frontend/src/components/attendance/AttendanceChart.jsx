import React from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine
} from 'recharts';

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card border border-border rounded-lg shadow-lg px-4 py-3 text-sm">
        <p className="font-semibold text-textPrimary">{payload[0]?.payload?.full_date || label}</p>
        <p className="text-blue-600 mt-1">
          <span className="font-bold text-lg">{payload[0]?.value}</span>
          <span className="text-xs ml-1 text-textSecondary">check-ins</span>
        </p>
      </div>
    );
  }
  return null;
};

export default function AttendanceChart({ data = [] }) {
  const total = data.reduce((s, d) => s + d.checkins, 0);
  const maxDay = data.reduce((max, d) => d.checkins > max.checkins ? d : max, { checkins: 0, date: '-' });
  const avg = data.length > 0 ? Math.round(total / data.length) : 0;

  return (
    <div className="space-y-4">
      {/* Summary Tiles */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: '7-Day Total', value: total, color: 'text-blue-600' },
          { label: 'Daily Average', value: avg, color: 'text-emerald-600' },
          { label: 'Busiest Day', value: `${maxDay.date} (${maxDay.checkins})`, color: 'text-violet-600' },
        ].map(item => (
          <div key={item.label} className="bg-card p-4 rounded-xl border border-border shadow-soft text-center">
            <p className="text-xs text-textSecondary font-medium">{item.label}</p>
            <p className={`text-xl font-bold mt-1 ${item.color}`}>{item.value}</p>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="bg-card p-6 rounded-xl border border-border shadow-soft">
        <h3 className="font-semibold mb-1 text-textPrimary">Daily Check-ins — Last 7 Days</h3>
        <p className="text-xs text-textSecondary mb-5">Live data from attendance logs</p>
        <div style={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748b', fontSize: 12 }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748b', fontSize: 12 }}
                allowDecimals={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#3b82f6', strokeWidth: 1, strokeDasharray: '4 4' }} />
              {avg > 0 && (
                <ReferenceLine
                  y={avg}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  label={{ value: `Avg ${avg}`, fill: '#10b981', fontSize: 11, position: 'insideTopRight' }}
                />
              )}
              <Area
                type="monotone"
                dataKey="checkins"
                stroke="#3b82f6"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#areaGrad)"
                dot={{ r: 4, fill: '#3b82f6', stroke: '#fff', strokeWidth: 2 }}
                activeDot={{ r: 6, fill: '#3b82f6', stroke: '#fff', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
