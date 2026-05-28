import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Award, BarChart3, Download, Filter, LineChart, RefreshCw, Target, TrendingUp, Trophy, Users } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';

import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { EmptyTableState, Table, TableWrapper, TBody, Td, Th, THead, Tr } from '../../components/ui/Table';
import { downloadCrmExport, getCrmExportLogs, getCrmIntelligence, getCrmReports } from '../../services/api';

const LEAD_SOURCES = ['All', 'Instagram', 'Walk-in', 'Google Maps', 'Referral', 'WhatsApp', 'Facebook', 'Banner', 'Other'];
const COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#0EA5E9', '#EF4444'];

export default function CrmIntelligenceDashboard() {
  const [data, setData] = useState(null);
  const [reports, setReports] = useState([]);
  const [exportsLog, setExportsLog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    lead_source: 'All',
    receptionist: 'All',
    conversion_status: 'All',
    revenue_min: '',
    revenue_max: '',
    date_from: '',
    date_to: '',
    trial_duration: '',
    attendance_min: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [dashboard, reportRows, exportRows] = await Promise.all([
        getCrmIntelligence(filters),
        getCrmReports().catch(() => []),
        getCrmExportLogs().catch(() => []),
      ]);
      setData(dashboard);
      setReports(reportRows);
      setExportsLog(exportRows);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to load CRM intelligence');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);

  const receptionistOptions = useMemo(() => ['All', ...(data?.receptionists || []).map((row) => row.receptionist)], [data]);

  const exportReport = (type, format) => {
    downloadCrmExport(type, format, filters);
    toast.success(`${format.toUpperCase()} export started`);
    setTimeout(load, 1200);
  };

  return (
    <div className="max-w-7xl mx-auto pb-12 space-y-6 page-fade">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-textPrimary">CRM Intelligence</h1>
          <p className="text-textSecondary mt-1">Advanced BI for trial funnels, lead quality, staff performance, revenue, and exports.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={Download} onClick={() => exportReport('trials', 'xlsx')}>Excel</Button>
          <Button variant="secondary" icon={Download} onClick={() => exportReport('trials', 'csv')}>CSV</Button>
          <Button icon={RefreshCw} loading={loading} onClick={load}>Refresh</Button>
        </div>
      </div>

      <FilterPanel filters={filters} setFilters={setFilters} receptionistOptions={receptionistOptions} onApply={load} />

      {loading && !data ? <SkeletonGrid /> : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-5">
            <Metric title="Trials" value={data?.total_trials || 0} icon={Users} />
            <Metric title="Conversions" value={data?.total_conversions || 0} icon={Target} />
            <Metric title="Conversion Rate" value={`${data?.conversion_rate || 0}%`} icon={TrendingUp} />
            <Metric title="CRM Revenue" value={money(data?.total_revenue || 0)} icon={LineChart} />
            <Metric title="Retention" value={`${data?.trial_retention_rate || 0} visits/lead`} icon={Award} compact />
            <Metric title="Peak Day" value={data?.peak_trial_day || 'N/A'} icon={Trophy} compact />
          </div>

          <Funnel rows={data?.funnel || []} />

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <Card className="xl:col-span-2 bg-white/90 backdrop-blur">
              <h2 className="text-lg font-semibold text-textPrimary mb-4">Live Conversion & Revenue Trend</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data?.trend || []}>
                    <defs>
                      <linearGradient id="crmRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(value, name) => [name === 'revenue' ? money(value) : value, name]} />
                    <Area type="monotone" dataKey="revenue" stroke="#4F46E5" fill="url(#crmRevenue)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h2 className="text-lg font-semibold text-textPrimary mb-4">Lead Source Mix</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data?.lead_sources || []} dataKey="total_trials" nameKey="lead_source" innerRadius={52} outerRadius={88}>
                      {(data?.lead_sources || []).map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <Card>
              <h2 className="text-lg font-semibold text-textPrimary mb-4">Revenue Per Lead Source</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.lead_sources || []}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="lead_source" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(value, name) => [name === 'revenue_generated' ? money(value) : value, name]} />
                    <Bar dataKey="revenue_generated" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Leaderboard rows={data?.receptionists || []} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <LeadSourceTable rows={data?.lead_sources || []} />
            <ReportsTable reports={reports} exportsLog={exportsLog} onExport={exportReport} />
          </div>
        </>
      )}
    </div>
  );
}

function FilterPanel({ filters, setFilters, receptionistOptions, onApply }) {
  return (
    <Card>
      <div className="flex items-center gap-2 mb-4">
        <Filter size={18} className="text-primary" />
        <h2 className="font-semibold text-textPrimary">Advanced Filters</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Select value={filters.lead_source} onChange={(value) => setFilters({ ...filters, lead_source: value })} options={LEAD_SOURCES} />
        <Select value={filters.receptionist} onChange={(value) => setFilters({ ...filters, receptionist: value })} options={receptionistOptions} />
        <Select value={filters.conversion_status} onChange={(value) => setFilters({ ...filters, conversion_status: value })} options={['All', 'Active', 'Converted', 'Expired']} />
        <Input type="number" placeholder="Min revenue" value={filters.revenue_min} onChange={(e) => setFilters({ ...filters, revenue_min: e.target.value })} />
        <Input type="number" placeholder="Min attendance" value={filters.attendance_min} onChange={(e) => setFilters({ ...filters, attendance_min: e.target.value })} />
        <Button icon={Filter} onClick={onApply}>Apply</Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mt-3">
        <Input type="date" value={filters.date_from} onChange={(e) => setFilters({ ...filters, date_from: e.target.value })} />
        <Input type="date" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} />
        <Input type="number" placeholder="Trial days" value={filters.trial_duration} onChange={(e) => setFilters({ ...filters, trial_duration: e.target.value })} />
        <Input type="number" placeholder="Max revenue" value={filters.revenue_max} onChange={(e) => setFilters({ ...filters, revenue_max: e.target.value })} />
      </div>
    </Card>
  );
}

function Funnel({ rows }) {
  const max = Math.max(...rows.map((row) => row.count), 1);
  return (
    <Card>
      <h2 className="text-lg font-semibold text-textPrimary mb-4">Trial Conversion Funnel</h2>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {rows.map((row, index) => (
          <div key={row.stage} className="rounded-2xl border border-border bg-background p-4">
            <p className="text-xs text-textSecondary">{row.stage}</p>
            <p className="text-2xl font-bold text-textPrimary mt-1">{row.count}</p>
            <div className="h-2 bg-border rounded-full mt-3 overflow-hidden">
              <motion.div initial={{ width: 0 }} animate={{ width: `${(row.count / max) * 100}%` }} className="h-full rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
            </div>
            <p className="text-xs text-textSecondary mt-2">{row.percentage}% of leads</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Leaderboard({ rows }) {
  return (
    <Card>
      <h2 className="text-lg font-semibold text-textPrimary mb-4">Receptionist Performance</h2>
      <div className="space-y-3">
        {rows.map((row, index) => (
          <div key={row.receptionist} className="flex items-center justify-between rounded-2xl border border-border bg-background p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">{initials(row.receptionist)}</div>
              <div className="min-w-0">
                <p className="font-semibold text-textPrimary truncate">{row.receptionist}</p>
                <p className="text-xs text-textSecondary">#{index + 1} · {row.conversions} conversions · {row.conversion_rate}%</p>
              </div>
            </div>
            <Badge variant={index === 0 ? 'success' : 'info'}>{money(row.revenue)}</Badge>
          </div>
        ))}
        {rows.length === 0 && <p className="text-sm text-textSecondary">No staff performance data yet.</p>}
      </div>
    </Card>
  );
}

function LeadSourceTable({ rows }) {
  return (
    <TableWrapper>
      <Table>
        <THead>
          <Th>Lead Source</Th>
          <Th>Trials</Th>
          <Th>Converted</Th>
          <Th>Rate</Th>
          <Th>Revenue</Th>
        </THead>
        <TBody>
          {rows.length === 0 ? <EmptyTableState colSpan="5" message="No lead source intelligence yet." /> : rows.map((row) => (
            <Tr key={row.lead_source}>
              <Td className="font-semibold text-textPrimary">{row.lead_source}</Td>
              <Td>{row.total_trials}</Td>
              <Td>{row.total_conversions}</Td>
              <Td>{row.conversion_rate}%</Td>
              <Td>{money(row.revenue_generated)}</Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TableWrapper>
  );
}

function ReportsTable({ reports, exportsLog, onExport }) {
  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-textPrimary">Enterprise Reports</h2>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => onExport('conversions', 'pdf')}>PDF</Button>
          <Button size="sm" variant="secondary" onClick={() => onExport('conversions', 'xlsx')}>Excel</Button>
        </div>
      </div>
      <div className="space-y-3">
        {[...reports, ...exportsLog].slice(0, 6).map((row) => (
          <div key={`${row.report_name || row.export_type}-${row.id}`} className="rounded-xl border border-border bg-background p-3">
            <p className="font-semibold text-sm text-textPrimary">{row.report_name || row.export_type}</p>
            <p className="text-xs text-textSecondary">{new Date(row.generated_at).toLocaleString()} · {row.generated_by}</p>
          </div>
        ))}
        {[...reports, ...exportsLog].length === 0 && <p className="text-sm text-textSecondary">No reports generated yet.</p>}
      </div>
    </Card>
  );
}

function SkeletonGrid() {
  return <div className="grid grid-cols-1 md:grid-cols-3 gap-5">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-28 rounded-2xl bg-border/60 animate-pulse" />)}</div>;
}

function Metric({ title, value, icon: Icon, compact = false }) {
  return (
    <Card className="flex items-center justify-between">
      <div className="min-w-0">
        <p className="text-sm text-textSecondary">{title}</p>
        <p className={`${compact ? 'text-base' : 'text-2xl'} font-bold text-textPrimary mt-1 truncate`}>{value}</p>
      </div>
      <div className="w-11 h-11 rounded-lg bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
        <Icon size={22} />
      </div>
    </Card>
  );
}

function Select({ value, onChange, options }) {
  return <select value={value} onChange={(e) => onChange(e.target.value)} className="px-4 py-2.5 border border-border rounded-xl bg-background text-sm outline-none focus:ring-2 focus:ring-primary/20">{options.map((option) => <option key={option}>{option}</option>)}</select>;
}

function money(value) {
  return Number(value || 0).toLocaleString(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
}

function initials(value) {
  return (value || 'U').split('@')[0].slice(0, 2).toUpperCase();
}
