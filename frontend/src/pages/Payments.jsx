import React, { useState, useEffect } from 'react';
import { Plus, Search, FileSpreadsheet, TrendingUp, AlertCircle, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { getAllPayments, addPayment, getPaymentSummary, getTransactions, exportPaymentsToExcel } from '../services/api';
import PaymentForm from '../components/payments/PaymentForm';
import PaymentTable from '../components/payments/PaymentTable';
import TransactionTable from '../components/payments/TransactionTable';
import { Card, CardHeader } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { formatCurrency } from '../finance/currency';

const getPaymentErrorMessage = (err) => {
  const detail = err.response?.data?.detail;

  if (typeof detail === 'string') {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item) => item?.msg || item?.message)
      .filter(Boolean)
      .join(', ') || 'Failed to record payment';
  }

  return 'Failed to record payment';
};

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({ totalCollected: 0, thisMonth: 0, pendingRevenue: 0, unpaidMembers: 0 });
  
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [showAddModal, setShowAddModal] = useState(false);
  const [activeTab, setActiveTab] = useState('payments'); // 'payments' or 'transactions'

  const fetchData = async () => {
    try {
      const [paymentsData, summaryData, txData] = await Promise.all([
        getAllPayments(search, statusFilter),
        getPaymentSummary(),
        getTransactions()
      ]);
      setPayments(paymentsData);
      setSummary(summaryData);
      setTransactions(txData);
    } catch (err) {
      toast.error('Failed to load billing data');
    }
  };

  useEffect(() => {
    fetchData();
  }, [search, statusFilter]);

  const handleAddPayment = async (data) => {
    try {
      await addPayment(data);
      toast.success('Payment recorded successfully');
      setShowAddModal(false);
      fetchData();
    } catch (err) {
      toast.error(getPaymentErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6 page-fade pb-8">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-textPrimary">Billing & Payments</h1>
          <p className="text-textSecondary mt-1">Manage invoices, track revenue, and monitor transactions.</p>
        </div>
        <div className="flex gap-3">
          <Button 
            variant="secondary"
            icon={FileSpreadsheet}
            onClick={exportPaymentsToExcel}
          >
            Export Excel
          </Button>
          <Button 
            icon={Plus}
            onClick={() => setShowAddModal(true)}
          >
            Record Payment
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatCard 
          title="Total Collected" 
          value={formatCurrency(summary.totalCollected)} 
          icon={<TrendingUp size={24} className="text-primary" />} 
          subtitle="All time revenue"
        />
        <StatCard 
          title="This Month" 
          value={formatCurrency(summary.thisMonth)} 
          icon={<TrendingUp size={24} className="text-green-500" />} 
          subtitle="Current month revenue"
        />
        <StatCard 
          title="Pending Dues" 
          value={formatCurrency(summary.pendingRevenue)} 
          icon={<AlertCircle size={24} className="text-orange-500" />} 
          subtitle="Unpaid invoices"
        />
        <StatCard 
          title="Unpaid Members" 
          value={summary.unpaidMembers} 
          icon={<Users size={24} className="text-red-500" />} 
          subtitle="Action required"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-6 border-b border-border">
        <button 
          onClick={() => setActiveTab('payments')}
          className={`pb-3 font-medium text-sm transition-colors relative ${activeTab === 'payments' ? 'text-primary' : 'text-textSecondary hover:text-textPrimary'}`}
        >
          Payment History
          {activeTab === 'payments' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-t-full" />}
        </button>
        <button 
          onClick={() => setActiveTab('transactions')}
          className={`pb-3 font-medium text-sm transition-colors relative ${activeTab === 'transactions' ? 'text-primary' : 'text-textSecondary hover:text-textPrimary'}`}
        >
          Audit Logs
          {activeTab === 'transactions' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-t-full" />}
        </button>
      </div>

      {/* Content Area */}
      {activeTab === 'payments' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="w-full flex-1">
              <Input
                icon={Search}
                placeholder="Search by member name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="px-4 py-2.5 border border-border rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all w-full md:w-48"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option>All Status</option>
              <option>Paid</option>
              <option>Pending</option>
            </select>
          </div>
          
          <PaymentTable payments={payments} />
        </div>
      )}

      {activeTab === 'transactions' && (
        <TransactionTable transactions={transactions} />
      )}

      {showAddModal && (
        <PaymentForm 
          onClose={() => setShowAddModal(false)}
          onSubmit={handleAddPayment}
        />
      )}
    </div>
  );
}

function StatCard({ title, value, icon, subtitle }) {
  return (
    <Card animate delay={0.1} className="h-full flex flex-col justify-between group hover:-translate-y-1 transition-transform">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-textSecondary text-sm font-medium">{title}</h3>
        <div className="p-2 bg-background rounded-lg border border-border group-hover:scale-110 transition-transform">
          {icon}
        </div>
      </div>
      <div>
        <p className="text-3xl font-bold text-textPrimary">{value}</p>
        {subtitle && <p className="text-xs text-textSecondary mt-2">{subtitle}</p>}
      </div>
    </Card>
  );
}
