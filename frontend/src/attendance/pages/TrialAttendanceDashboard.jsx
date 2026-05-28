import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { Activity, AlertCircle, CalendarCheck, CheckCircle2, Clock, QrCode, ShieldCheck, TrendingUp, UserCheck, Users } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';

import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { EmptyTableState, Table, TableWrapper, TBody, Td, Th, THead, Tr } from '../../components/ui/Table';
import {
  convertTrialMember,
  generateTrialQr,
  getTrialAttendanceHistory,
  getTrialAttendanceStats,
  getTrialMembers,
  getTrialQrAccessLogs,
  markTrialExpired,
  scanTrialQr,
} from '../../services/api';

export default function TrialAttendanceDashboard() {
  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState([]);
  const [logs, setLogs] = useState([]);
  const [trials, setTrials] = useState([]);
  const [qrPreview, setQrPreview] = useState(null);
  const [expiredTrial, setExpiredTrial] = useState(null);

  const load = async () => {
    try {
      const [statsData, historyData, logData, trialData] = await Promise.all([
        getTrialAttendanceStats(),
        getTrialAttendanceHistory(80),
        getTrialQrAccessLogs(80),
        getTrialMembers({ statusFilter: 'Active' }),
      ]);
      setStats(statsData);
      setHistory(historyData);
      setLogs(logData);
      setTrials(trialData.filter((trial) => trial.trial_days > 1));
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to load trial attendance');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const generateQr = async (trial) => {
    try {
      const data = await generateTrialQr(trial.id);
      setQrPreview({ trial, ...data });
      toast.success('Temporary trial QR generated');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Could not generate QR');
    }
  };

  const onScanResult = useCallback(async (decodedText) => {
    try {
      const parsed = parseQr(decodedText);
      const response = await scanTrialQr(parsed);
      toast.success(response.message || 'Attendance marked');
      load();
    } catch (err) {
      const message = err.response?.data?.detail || err.message || 'QR scan failed';
      toast.error(message);
      if (message === 'Trial Expired') {
        const token = parseQrSafe(decodedText)?.token || parseQrSafe(decodedText)?.qr_payload?.token;
        const trialId = decodeTrialIdFromToken(token);
        if (trialId) setExpiredTrial({ id: trialId });
      }
      load();
    }
  }, []);

  return (
    <div className="max-w-7xl mx-auto pb-12 space-y-6 page-fade">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-textPrimary">Trial QR Attendance</h1>
          <p className="text-textSecondary mt-1">Temporary QR access, trial visit analytics, and conversion workflow for reception teams.</p>
        </div>
        <Button icon={ShieldCheck} onClick={load}>Refresh</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-5">
        <Metric title="Total Trial Visits" value={stats?.total_trial_visits || 0} icon={Activity} />
        <Metric title="Today's Visits" value={stats?.today_trial_visits || 0} icon={CalendarCheck} />
        <Metric title="Active Trials" value={stats?.active_trial_members || 0} icon={Users} />
        <Metric title="Expired Trials" value={stats?.expired_trial_members || 0} icon={AlertCircle} />
        <Metric title="Conversion Candidates" value={stats?.conversion_candidates || 0} icon={TrendingUp} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-textPrimary">Daily Trial Attendance</h2>
            <Badge variant="info">Last 14 days</Badge>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats?.attendance_trends || []}>
                <defs>
                  <linearGradient id="trialVisits" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="visits" stroke="#4F46E5" fill="url(#trialVisits)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-textPrimary mb-4">Scanner</h2>
          <QrScanner onResult={onScanResult} />
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-textPrimary">Weekly Trial Visits</h2>
            <Badge variant="info">28 day view</Badge>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats?.weekly_trial_visits || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="visits" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-textPrimary mb-4">Most Active Trial Users</h2>
          <div className="space-y-3">
            {(stats?.most_active_trial_users || []).map((user) => (
              <div key={user.trial_member_id} className="flex items-center justify-between rounded-xl border border-border bg-background p-3">
                <div>
                  <p className="font-semibold text-textPrimary">{user.name}</p>
                  <p className="text-xs text-textSecondary">{user.visits} visits</p>
                </div>
                <Badge variant={user.engagement_score >= 50 ? 'success' : 'info'}>{user.engagement_score}%</Badge>
              </div>
            ))}
            {(stats?.most_active_trial_users || []).length === 0 && <p className="text-sm text-textSecondary">No trial visits yet.</p>}
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-textPrimary">Temporary QR Codes</h2>
          <Badge variant="info">2-7 day trials only</Badge>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {trials.map((trial) => (
            <div key={trial.id} className="rounded-2xl border border-border bg-background p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-textPrimary">{trial.name}</p>
                <p className="text-xs text-textSecondary">{trial.trial_days} day trial · expires {trial.expiry_date}</p>
              </div>
              <Button size="sm" variant="secondary" icon={QrCode} onClick={() => generateQr(trial)}>Generate</Button>
            </div>
          ))}
          {trials.length === 0 && <p className="text-sm text-textSecondary">No active multi-day trials need QR access.</p>}
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <AttendanceHistory rows={history} />
        <AccessLogs rows={logs} />
      </div>

      {qrPreview && <QrPreviewModal data={qrPreview} onClose={() => setQrPreview(null)} />}
      {expiredTrial && <ExpiredWorkflowModal trial={expiredTrial} onClose={() => setExpiredTrial(null)} onDone={load} />}
    </div>
  );
}

function QrScanner({ onResult }) {
  const [scannerId] = useState(() => `trial-qr-scanner-${Math.random().toString(36).slice(2)}`);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!active) return undefined;
    const scanner = new Html5QrcodeScanner(scannerId, { fps: 8, qrbox: { width: 240, height: 240 } }, false);
    scanner.render((decodedText) => onResult(decodedText), () => {});
    return () => {
      scanner.clear().catch(() => {});
    };
  }, [active, scannerId, onResult]);

  return (
    <div className="space-y-4">
      <motion.div initial={false} animate={{ opacity: active ? 1 : 0.86 }} className="rounded-2xl border border-border bg-background p-3 min-h-[320px] overflow-hidden">
        {active ? (
          <div id={scannerId} className="text-sm text-textSecondary" />
        ) : (
          <div className="h-[292px] flex flex-col items-center justify-center text-center">
            <QrCode className="h-14 w-14 text-primary mb-4" />
            <p className="font-semibold text-textPrimary">Ready to scan</p>
            <p className="text-sm text-textSecondary mt-1">Use the reception device camera for trial QR check-ins.</p>
          </div>
        )}
      </motion.div>
      <Button className="w-full" icon={active ? CheckCircle2 : QrCode} onClick={() => setActive(!active)}>
        {active ? 'Scanner Active' : 'Start Scanner'}
      </Button>
    </div>
  );
}

function AttendanceHistory({ rows }) {
  return (
    <TableWrapper>
      <Table>
        <THead>
          <Th>Trial Member</Th>
          <Th>Date</Th>
          <Th>Time</Th>
          <Th>Verified</Th>
        </THead>
        <TBody>
          {rows.length === 0 ? <EmptyTableState colSpan="4" message="No trial attendance yet." /> : rows.map((row) => (
            <Tr key={row.id}>
              <Td className="font-semibold text-textPrimary">{row.trial_member_name}</Td>
              <Td>{row.attendance_date}</Td>
              <Td>{formatTime(row.check_in_time)}</Td>
              <Td><Badge variant={row.qr_verified ? 'success' : 'warning'}>{row.qr_verified ? 'QR' : 'Manual'}</Badge></Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TableWrapper>
  );
}

function AccessLogs({ rows }) {
  return (
    <TableWrapper>
      <Table>
        <THead>
          <Th>Scan</Th>
          <Th>Member</Th>
          <Th>Status</Th>
          <Th>IP</Th>
        </THead>
        <TBody>
          {rows.length === 0 ? <EmptyTableState colSpan="4" message="No QR access logs yet." /> : rows.map((row) => (
            <Tr key={row.id}>
              <Td>{formatDateTime(row.qr_scan_time)}</Td>
              <Td>{row.trial_member_name || 'Unknown'}</Td>
              <Td><ScanBadge status={row.scan_status} /></Td>
              <Td className="text-textSecondary">{row.ip_address || '-'}</Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </TableWrapper>
  );
}

function QrPreviewModal({ data, onClose }) {
  const qrText = JSON.stringify(data.qr_payload);
  return (
    <Modal isOpen onClose={onClose} title="Temporary Trial QR" maxWidth="max-w-lg">
      <div className="text-center space-y-4">
        <img src={data.qr_image} alt="Trial QR code" className="w-64 h-64 mx-auto rounded-2xl border border-border p-3 bg-white" />
        <div>
          <p className="font-semibold text-textPrimary">{data.trial.name}</p>
          <p className="text-sm text-textSecondary">Expires {data.expiry_date}</p>
        </div>
        <div className="rounded-xl bg-background border border-border p-3 text-left">
          <p className="text-xs text-textSecondary mb-1">Scanner payload</p>
          <p className="text-xs text-textPrimary break-all">{qrText}</p>
        </div>
      </div>
    </Modal>
  );
}

function ExpiredWorkflowModal({ trial, onClose, onDone }) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ membership_plan: 'Monthly', duration_months: 1, email: '', address: '', emergency_contact: '' });

  const enroll = async () => {
    setLoading(true);
    try {
      await convertTrialMember(trial.id, { ...form, duration_months: Number(form.duration_months) });
      toast.success('Trial enrolled as paid member');
      onDone();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Could not enroll member');
    } finally {
      setLoading(false);
    }
  };

  const expire = async () => {
    setLoading(true);
    try {
      await markTrialExpired(trial.id);
      toast.success('Trial marked expired');
      onDone();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Could not mark expired');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Trial Expired" maxWidth="max-w-lg">
      <div className="space-y-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">Choose the next lead workflow action.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input className="px-4 py-2.5 border border-border rounded-xl bg-background text-sm" placeholder="Membership Plan" value={form.membership_plan} onChange={(e) => setForm({ ...form, membership_plan: e.target.value })} />
          <input className="px-4 py-2.5 border border-border rounded-xl bg-background text-sm" type="number" placeholder="Duration" value={form.duration_months} onChange={(e) => setForm({ ...form, duration_months: e.target.value })} />
          <input className="px-4 py-2.5 border border-border rounded-xl bg-background text-sm md:col-span-2" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div className="flex justify-end gap-3">
          <Button variant="danger" loading={loading} onClick={expire}>Mark Expired</Button>
          <Button loading={loading} icon={UserCheck} onClick={enroll}>Enroll Member</Button>
        </div>
      </div>
    </Modal>
  );
}

function Metric({ title, value, icon: Icon }) {
  return (
    <Card className="flex items-center justify-between">
      <div>
        <p className="text-sm text-textSecondary">{title}</p>
        <p className="text-2xl font-bold text-textPrimary mt-1">{value}</p>
      </div>
      <div className="w-11 h-11 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
        <Icon size={22} />
      </div>
    </Card>
  );
}

function ScanBadge({ status }) {
  const variant = status === 'Success' ? 'success' : status === 'Expired' ? 'warning' : 'error';
  return <Badge variant={variant}>{status}</Badge>;
}

function parseQr(decodedText) {
  const parsed = JSON.parse(decodedText);
  if (parsed.token) return { token: parsed.token, qr_payload: parsed };
  return { qr_payload: parsed };
}

function parseQrSafe(decodedText) {
  try {
    return parseQr(decodedText);
  } catch {
    return null;
  }
}

function decodeTrialIdFromToken(token) {
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.trial_member_id;
  } catch {
    return null;
  }
}

function formatTime(value) {
  return value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-';
}

function formatDateTime(value) {
  return value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '-';
}
