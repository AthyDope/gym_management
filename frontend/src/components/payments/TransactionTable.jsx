import React from 'react';
import { formatCurrency } from '../../finance/currency';

export default function TransactionTable({ transactions }) {
  return (
    <div className="bg-card rounded-xl border border-border shadow-soft overflow-hidden mt-6">
      <div className="p-4 border-b border-border bg-background/50">
        <h3 className="font-semibold text-textPrimary">Recent Transactions Audit Log</h3>
        <p className="text-xs text-textSecondary">System-generated logs of all financial movements</p>
      </div>
      <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-background border-b border-border text-textSecondary sticky top-0">
            <tr>
              <th className="px-6 py-4 font-medium">TXN ID</th>
              <th className="px-6 py-4 font-medium">Member</th>
              <th className="px-6 py-4 font-medium">Amount</th>
              <th className="px-6 py-4 font-medium">Method</th>
              <th className="px-6 py-4 font-medium">Status</th>
              <th className="px-6 py-4 font-medium">Created At</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {transactions.map((t) => (
              <tr key={t.id} className="hover:bg-background/50 transition-colors">
                <td className="px-6 py-4 text-textSecondary font-mono text-xs">{t.transaction_id}</td>
                <td className="px-6 py-4 font-medium text-textPrimary">{t.member_name}</td>
                <td className="px-6 py-4 font-semibold text-textPrimary">{formatCurrency(t.amount)}</td>
                <td className="px-6 py-4 text-textSecondary">{t.payment_method}</td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    t.transaction_status === 'Completed' ? 'text-green-700 bg-green-50' : 'text-orange-700 bg-orange-50'
                  }`}>
                    {t.transaction_status}
                  </span>
                </td>
                <td className="px-6 py-4 text-textSecondary">
                  {new Date(t.created_at).toLocaleString()}
                </td>
              </tr>
            ))}
            {transactions.length === 0 && (
              <tr>
                <td colSpan="6" className="px-6 py-8 text-center text-textSecondary">
                  No transactions logged yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
