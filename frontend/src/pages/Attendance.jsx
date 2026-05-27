import React, { useState, useEffect, useCallback } from 'react';
import { Search, FileSpreadsheet, Users, Activity, QrCode, BarChart3, ClipboardList, Keyboard, X } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getAttendanceHistory,
  exportAttendanceToExcel,
  getAttendanceAnalytics,
  scanAttendance,
  searchMembers,
} from '../services/api';
import QRScanner from '../components/attendance/QRScanner';
import AttendanceTable from '../components/attendance/AttendanceTable';
import AttendanceChart from '../components/attendance/AttendanceChart';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card } from '../components/ui/Card';

export default function Attendance() {
  const [activeTab, setActiveTab] = useState('scanner');
  const [history, setHistory] = useState([]);
  const [search, setSearch] = useState('');
  const [analyticsData, setAnalyticsData] = useState([]);
  const [todayCount, setTodayCount] = useState(0);
  const [weeklyAvg, setWeeklyAvg] = useState(0);
  const [manualInput, setManualInput] = useState('');
  const [memberSuggestions, setMemberSuggestions] = useState([]);
  const [selectedMember, setSelectedMember] = useState(null);
  const [manualLoading, setManualLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  const fetchStats = useCallback(async () => {
    try {
      const data = await getAttendanceAnalytics();
      setAnalyticsData(data);
      // today is last item
      if (data.length > 0) {
        setTodayCount(data[data.length - 1].checkins);
        const total = data.reduce((s, d) => s + d.checkins, 0);
        const avg = data.filter(d => d.checkins > 0).length;
        setWeeklyAvg(avg > 0 ? Math.round(total / avg) : 0);
      }
    } catch {
      // fail silently
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const data = await getAttendanceHistory(search);
      setHistory(data);
    } catch {
      toast.error('Failed to load attendance records');
    }
  }, [search]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    if (activeTab === 'history') fetchHistory();
    if (activeTab === 'analytics') fetchStats();
  }, [activeTab, search]);

  const handleScanSuccess = () => {
    fetchStats();
  };

  const handleMemberSearch = async (value) => {
    setManualInput(value);
    setSelectedMember(null);
    if (value.length < 1) {
      setMemberSuggestions([]);
      setSearchLoading(false);
      return;
    }
    setSearchLoading(true);
    try {
      const results = await searchMembers(value);
      setMemberSuggestions(results || []);
    } catch (err) {
      console.error('Search error:', err);
      toast.error('Failed to search members');
      setMemberSuggestions([]);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSelectMember = (member) => {
    setSelectedMember(member);
    setManualInput('');
    setMemberSuggestions([]);
  };

  const handleRemoveSelected = () => {
    setSelectedMember(null);
    setManualInput('');
  };

  const handleManualCheckin = async (e) => {
    e.preventDefault();
    if (!selectedMember) return;
    setManualLoading(true);
    try {
      await scanAttendance(selectedMember.member_id, 'Manual');
      toast.success(`✅ Check-in successful for ${selectedMember.full_name}`);
      setSelectedMember(null);
      fetchStats();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Check-in failed');
    } finally {
      setManualLoading(false);
    }
  };

  const tabs = [
    { id: 'scanner', label: 'QR Scanner', icon: QrCode },
    { id: 'manual', label: 'Manual Entry', icon: Keyboard },
    { id: 'history', label: 'Attendance Log', icon: ClipboardList },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  return (
    <div className="space-y-6 page-fade pb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-textPrimary">Access Control</h1>
          <p className="text-textSecondary mt-1">QR-based check-ins, manual entry, and attendance analytics.</p>
        </div>
        <Button variant="secondary" icon={FileSpreadsheet} onClick={exportAttendanceToExcel}>
          Export Excel
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card animate delay={0.05} className="flex items-center justify-between group hover:-translate-y-1 transition-transform">
          <div>
            <h3 className="text-textSecondary text-sm font-medium">Check-ins Today</h3>
            <p className="text-4xl font-bold text-textPrimary mt-1">{todayCount}</p>
            <p className="text-xs text-textSecondary mt-1">Live count</p>
          </div>
          <div className="p-4 bg-primary/10 text-primary rounded-2xl group-hover:scale-110 transition-transform">
            <Users size={32} />
          </div>
        </Card>
        <Card animate delay={0.1} className="flex items-center justify-between group hover:-translate-y-1 transition-transform">
          <div>
            <h3 className="text-textSecondary text-sm font-medium">7-Day Avg</h3>
            <p className="text-4xl font-bold text-textPrimary mt-1">{weeklyAvg}</p>
            <p className="text-xs text-textSecondary mt-1">Per active day</p>
          </div>
          <div className="p-4 bg-success/10 text-success rounded-2xl group-hover:scale-110 transition-transform">
            <Activity size={32} />
          </div>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-background border border-border rounded-xl p-1 w-fit">
        {tabs.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-all ${
                activeTab === tab.id
                  ? 'bg-card text-primary shadow-soft border border-border'
                  : 'text-textSecondary hover:text-textPrimary'
              }`}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'scanner' && (
        <div className="h-[520px]">
          <QRScanner onScanSuccess={handleScanSuccess} />
        </div>
      )}

      {activeTab === 'manual' && (
        <Card animate delay={0.1} className="max-w-lg">
          <h2 className="text-lg font-semibold text-textPrimary mb-2">Manual Check-In</h2>
          <p className="text-sm text-textSecondary mb-6">
            Search and select a member by name or ID to mark attendance without scanning.
          </p>
          <form onSubmit={handleManualCheckin} className="space-y-4">
            {selectedMember ? (
              <div className="p-4 bg-primary/5 border-2 border-primary rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-textPrimary">{selectedMember.full_name}</p>
                    <p className="text-sm text-textSecondary">ID: {selectedMember.member_id}</p>
                    <p className="text-xs text-textSecondary mt-1">
                      Expires: {new Date(selectedMember.expiry_date).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveSelected}
                    className="p-2 hover:bg-primary/10 rounded-lg transition"
                  >
                    <X size={18} className="text-primary" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative">
                <Input
                  label="Search by Name or Member ID"
                  type="text"
                  placeholder="Type member name or ID..."
                  value={manualInput}
                  onChange={e => handleMemberSearch(e.target.value)}
                  autoFocus
                  className="font-normal"
                />
                {memberSuggestions.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-lg shadow-lg z-50 max-h-72 overflow-y-auto">
                    {memberSuggestions.map(member => (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => handleSelectMember(member)}
                        className="w-full text-left px-4 py-3 hover:bg-background transition border-b border-border last:border-b-0 flex justify-between items-start"
                      >
                        <div>
                          <p className="font-medium text-textPrimary">{member.full_name}</p>
                          <p className="text-xs text-textSecondary">{member.member_id}</p>
                        </div>
                        <span className="text-xs text-textSecondary ml-2">
                          {new Date(member.expiry_date).toLocaleDateString()}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {manualInput && memberSuggestions.length === 0 && !searchLoading && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-lg shadow-lg z-50 p-3">
                    <p className="text-sm text-textSecondary text-center">❌ No members found matching "{manualInput}"</p>
                  </div>
                )}
                {searchLoading && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-lg shadow-lg z-50 p-3">
                    <p className="text-sm text-textSecondary text-center">🔍 Searching members...</p>
                  </div>
                )}
              </div>
            )}
            <Button
              type="submit"
              loading={manualLoading}
              disabled={!selectedMember}
              className="w-full justify-center py-3"
              icon={Keyboard}
            >
              Mark Attendance
            </Button>
          </form>
          <div className="mt-6 p-4 bg-primary/5 border border-primary/10 rounded-xl text-sm text-primary">
            <strong>Note:</strong> Duplicate check-ins on the same day will be rejected automatically.
          </div>
        </Card>
      )}

      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="max-w-md">
            <Input
              icon={Search}
              placeholder="Search by member name..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <AttendanceTable records={history} />
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="max-w-4xl">
          <AttendanceChart data={analyticsData} />
        </div>
      )}
    </div>
  );
}
