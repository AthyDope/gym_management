import React, { useState, useEffect } from 'react';
import { Search, Filter, FileText } from 'lucide-react';
import { getAllPayments } from '../services/api';
import InvoiceTable from '../components/reports/InvoiceTable';
import { Input } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { motion } from 'framer-motion';

export default function InvoiceManagement() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const data = await getAllPayments(search, statusFilter === 'All' ? '' : statusFilter);
      const formatted = data.map(p => ({
        id: p.id,
        invoice_number: p.invoice_number || `INV-${p.id}`,
        payment_date: p.payment_date,
        member_name: p.member_name,
        member_code: p.member_code,
        amount: p.amount,
        payment_status: p.payment_status
      }));
      setInvoices(formatted);
    } catch (error) {
      console.error("Failed to load invoices", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchInvoices(); }, [search, statusFilter]);

  return (
    <div className="space-y-6 page-fade pb-8 max-w-6xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-textPrimary">Invoice Management</h1>
          <p className="text-textSecondary mt-1">View, search, and download professional PDF invoices.</p>
        </div>
        <div className="flex items-center gap-2">
          <FileText size={18} className="text-primary" />
          <span className="text-sm font-medium text-textSecondary">{invoices.length} invoice{invoices.length !== 1 ? 's' : ''}</span>
        </div>
      </motion.div>

      {/* Filters */}
      <Card animate delay={0.05}>
        <div className="flex flex-col sm:flex-row gap-4 items-end">
          <div className="flex-1">
            <Input
              icon={Search}
              placeholder="Search by invoice number or member name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Filter size={16} className="text-textSecondary" />
            <select
              className="px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-textPrimary outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Invoice Table */}
      <InvoiceTable invoices={invoices} loading={loading} />
    </div>
  );
}
