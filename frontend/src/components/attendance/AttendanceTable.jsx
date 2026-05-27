import React from 'react';
import { User } from 'lucide-react';

export default function AttendanceTable({ records }) {
  return (
    <div className="bg-card rounded-xl border border-border shadow-soft overflow-hidden mt-6">
      <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-background border-b border-border text-textSecondary sticky top-0 z-10">
            <tr>
              <th className="px-6 py-4 font-medium">Scan ID</th>
              <th className="px-6 py-4 font-medium">Member</th>
              <th className="px-6 py-4 font-medium">Date</th>
              <th className="px-6 py-4 font-medium">Time</th>
              <th className="px-6 py-4 font-medium">Status</th>
              <th className="px-6 py-4 font-medium">Method</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {records.map((r) => (
              <tr key={r.id} className="hover:bg-background/50 transition-colors">
                <td className="px-6 py-4 text-textSecondary font-mono text-xs">{r.attendance_id || '-'}</td>
                <td className="px-6 py-4 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-background border border-border flex items-center justify-center text-textSecondary overflow-hidden">
                    {r.profile_photo ? <img src={r.profile_photo} alt="" className="w-full h-full object-cover" /> : <User size={16} />}
                  </div>
                  <div>
                    <div className="font-medium text-textPrimary">{r.member_name}</div>
                    <div className="text-xs text-textSecondary">{r.member_code}</div>
                  </div>
                </td>
                <td className="px-6 py-4 font-medium text-textPrimary">{r.attendance_date}</td>
                <td className="px-6 py-4 text-textSecondary">
                  {new Date(r.check_in_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                </td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    r.attendance_status === 'Present' ? 'text-green-700 bg-green-50' : 'text-red-700 bg-red-50'
                  }`}>
                    {r.attendance_status}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <span className="px-2 py-1 rounded bg-background border border-border text-xs text-textSecondary">
                    {r.scan_method}
                  </span>
                </td>
              </tr>
            ))}
            {records.length === 0 && (
              <tr>
                <td colSpan="6" className="px-6 py-8 text-center text-textSecondary">
                  No attendance records found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
