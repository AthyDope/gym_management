import { useEffect, useMemo, useState } from 'react';
import { Award, BadgeDollarSign, BarChart3, CheckCircle2, ClipboardList, Crown, Percent, TrendingUp, Users } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';

import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyTableState, Table, TableWrapper, TBody, Td, Th, THead, Tr } from '../../components/ui/Table';
import { getConversionAnalytics, getConversionLogs, getConversionPipeline } from '../../services/api';

const RATIO_COLORS = ['#4F46E5', '#10B981', '#F59E0B'];

export default function TrialConversionDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [logs, setLogs] = useState([]);
  const [pipeline, setPipeline] = useState([]);

  const load = async () => {
    try {
      const [analyticsData, logsData, pipelineData] = await Promise.all([
        getConversionAnalytics(),
        getConversionLogs(80),
        getConversionPipeline(),
      ]);
      setAnalytics(analyticsData);
      setLogs(logsData);
      setPipeline(pipelineData);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to load conversion CRM');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const leadSources = useMemo(() => analytics?.lead_source_performance || [], [analytics]);

  return (
    <div className="max-w-7xl mx-auto pb-12 space-y-6 page-fade">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-textPrimary">Trial Conversion CRM</h1>
          <p className="text-textSecondary mt-1">Track trial-to-paid revenue, funnel health, lead quality, and receptionist performance.</p>
        </div>
        <Button icon={BarChart3} onClick={load}>Refresh Analytics</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-5">
        <Metric title="Total Trials" value={analytics?.total_trials || 0} icon={Users} />
        <Metric title="Converted" value={analytics?.total_converted || 0} icon={CheckCircle2} />
        <Metric title="Conversion %" value={`${analytics?.conversion_rate || 0}%`} icon={Percent} />
        <Metric title="Trial Revenue" value={money(analytics?.revenue_from_trials || 0)} icon={BadgeDollarSign} />
        <Metric title="Best Source" value={analytics?.best_lead_source || 'N/A'} icon={Crown} compact />
        <Metric title="Monthly Growth" value={`${analytics?.monthly_conversion_growth || 0}%`} icon={TrendingUp} />
      </div>

      <PipelineBoard stages={pipeline} />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-textPrimary">Conversion Trends</h2>
            <Badge variant="info">30 days</Badge>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics?.conversion_trends || []}>
                <defs>
                  <linearGradient id="conversionFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="conversions" stroke="#4F46E5" fill="url(#conversionFill)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-textPrimary mb-4">Trial vs Enrolled</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={analytics?.trial_vs_enrolled_ratio || []} dataKey="value" nameKey="name" innerRadius={52} outerRadius={88}>
                  {(analytics?.trial_vs_enrolled_ratio || []).map((_, index) => <Cell key={index} fill={RATIO_COLORS[index % RATIO_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card>
          <h2 className="text-lg font-semibold text-textPrimary mb-4">Lead Source Performance</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={leadSources}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="source" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="converted" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-textPrimary mb-4">Monthly Trial Revenue</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.monthly_conversion_graph || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value, name) => [name === 'revenue' ? money(value) : value, name]} />
                <Bar dataKey="revenue" fill="#0EA5E9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <ReceptionistLeaderboard rows={analytics?.receptionist_leaderboard || []} />
        <ConversionLogs rows={logs} />
      </div>
    </div>
  );
}

function PipelineBoard({ stages }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
      {stages.map((stage) => (
        <Card key={stage.stage} className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-textPrimary">{stage.stage}</h2>
            <Badge variant={stage.stage === 'Converted' ? 'success' : stage.stage === 'Expired' ? 'error' : 'info'}>{stage.count}</Badge>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto no-scrollbar">
            {stage.trials.slice(0, 5).map((trial) => (
              <div key={trial.id} className="rounded-xl border border-border bg-background p-3">
                <p className="font-semibold text-sm text-textPrimary truncate">{trial.name}</p>
                <p className="text-xs text-textSecondary">{trial.lead_source} · {trial.attendance_count} visits</p>
              </div>
            ))}
            {stage.trials.length === 0 && <p className="text-sm text-textSecondary">No leads here.</p>}
          </div>
        </Card>
      ))}
    </div>
  );
}

function ReceptionistLeaderboard({ rows }) {
  return (
    <Card>
      <h2 className="text-lg font-semibold text-textPrimary mb-4">Top Performing Receptionists</h2>
      <div className="space-y-3">
        {rows.map((row, index) => (
          <div key={row.receptionist} className="flex items-center justify-between rounded-xl border border-border bg-background p-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold">{index + 1}</div>
              <div>
                <p className="font-semibold text-textPrimary">{row.receptionist}</p>
                <p className="text-xs text-textSecondary">{row.conversions} conversions</p>
              </div>
            </div>
            <Badge variant="success">{money(row.revenue)}</Badge>
          </div>
        ))}
        {rows.length === 0 && <p className="text-sm text-textSecondary">No conversion performance yet.</p>}
      </div>
    </Card>
  );
}

function ConversionLogs({ rows }) {
  return (
    <div className="xl:col-span-2">
      <TableWrapper>
        <Table>
          <THead>
            <Th>Trial</Th>
            <Th>Member</Th>
            <Th>Plan</Th>
            <Th>Revenue</Th>
            <Th>Converted By</Th>
          </THead>
          <TBody>
            {rows.length === 0 ? <EmptyTableState colSpan="5" message="No conversions yet." icon={Award} /> : rows.map((row) => (
              <Tr key={row.id}>
                <Td className="font-semibold text-textPrimary">{row.trial_member_name}</Td>
                <Td>{row.member_code}</Td>
                <Td>{row.membership_plan}</Td>
                <Td>{money(row.revenue_generated)}</Td>
                <Td className="text-textSecondary">{row.converted_by || 'Unknown'}</Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      </TableWrapper>
    </div>
  );
}

function Metric({ title, value, icon: Icon, compact = false }) {
  return (
    <Card className="flex items-center justify-between">
      <div className="min-w-0">
        <p className="text-sm text-textSecondary">{title}</p>
        <p className={`${compact ? 'text-lg' : 'text-2xl'} font-bold text-textPrimary mt-1 truncate`}>{value}</p>
      </div>
      <div className="w-11 h-11 rounded-lg bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
        <Icon size={22} />
      </div>
    </Card>
  );
}

function money(value) {
  return Number(value || 0).toLocaleString(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
}
