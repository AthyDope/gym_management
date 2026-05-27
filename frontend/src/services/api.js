import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL 
  ? `${import.meta.env.VITE_API_URL}/api`
  : 'http://localhost:8000/api';
const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const session = JSON.parse(localStorage.getItem('gymflowAuthSession') || 'null');
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  if (session?.subdomain) {
    config.headers['X-Tenant-Subdomain'] = session.subdomain;
  } else {
    const subdomain = localStorage.getItem('lastTenantSubdomain');
    if (subdomain) {
      config.headers['X-Tenant-Subdomain'] = subdomain;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.message || error.response?.data?.detail;
    if (error.response?.status === 402 && message) {
      window.dispatchEvent(new CustomEvent('gymflow:subscription-expired', { detail: message }));
    }
    return Promise.reject(error);
  }
);

export const getMySubscription = async () => {
  const response = await api.get('/platform/subscriptions/me');
  return response.data;
};

// ─── MEMBERS ────────────────────────────────────────────────────────────────

export const addMember = async (memberData) => {
  const response = await api.post('/members/', memberData);
  return response.data;
};

export const uploadPhoto = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post('/members/upload-photo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const getMembers = async (search = '', status = 'All Status') => {
  const response = await api.get(`/members/?search=${search}&status_filter=${status}`);
  return response.data;
};

export const getMemberById = async (id) => {
  const response = await api.get(`/members/${id}`);
  return response.data;
};

export const renewMembership = async (memberId, renewalData) => {
  const response = await api.post(`/members/${memberId}/renew`, renewalData);
  return response.data;
};

export const getMemberRenewals = async (memberId) => {
  const response = await api.get(`/members/${memberId}/renewals`);
  return response.data;
};

// ─── DASHBOARD ANALYTICS ────────────────────────────────────────────────────

// Alias so both naming conventions work
export const getDashboardStats = async () => fetchDashboardStats();

export const fetchDashboardStats = async () => {
  try {
    const response = await api.get('/dashboard/stats');
    return response.data;
  } catch {
    return {
      totalMembers: 0, activeMembers: 0, expiredMembers: 0,
      expiringSoon: 0, newSignups: 0, monthlyRevenue: 0, attendanceToday: 0,
    };
  }
};

export const fetchRevenueChart = async () => {
  try {
    const response = await api.get('/dashboard/revenue-chart');
    return response.data;
  } catch {
    return [];
  }
};

export const fetchPlanBreakdown = async () => {
  try {
    const response = await api.get('/dashboard/plan-breakdown');
    return response.data;
  } catch {
    return [];
  }
};

export const fetchRecentMembers = async () => {
  try {
    const response = await api.get('/dashboard/recent-members');
    return response.data;
  } catch {
    return [];
  }
};

export const fetchExpiringMembers = async () => {
  try {
    const response = await api.get('/dashboard/expiring-members');
    return response.data;
  } catch {
    return [];
  }
};

// ─── PAYMENTS ────────────────────────────────────────────────────────────────

export const addPayment = async (paymentData) => {
  const response = await api.post('/payments/', paymentData);
  return response.data;
};

export const getAllPayments = async (search = '', statusFilter = '', skip = 0, limit = 50) => {
  try {
    const response = await api.get(`/payments/all?search=${search}&status_filter=${statusFilter}&skip=${skip}&limit=${limit}`);
    return response.data;
  } catch {
    return [];
  }
};

export const getPaymentSummary = async () => {
  try {
    const response = await api.get('/payments/summary');
    return response.data;
  } catch {
    return { totalCollected: 0, thisMonth: 0, pendingRevenue: 0, unpaidMembers: 0 };
  }
};

export const getTransactions = async (skip = 0, limit = 50) => {
  try {
    const response = await api.get(`/payments/transactions/all?skip=${skip}&limit=${limit}`);
    return response.data;
  } catch {
    return [];
  }
};

export const downloadInvoice = (paymentId) => {
  window.open(`${API_BASE_URL}/payments/${paymentId}/invoice`, '_blank');
};

export const exportPaymentsToExcel = () => {
  window.open(`${API_BASE_URL}/payments/export/excel`, '_blank');
};

// --- ATTENDANCE (DAY 7) ---
export const scanAttendance = async (memberCode = null, scanMethod = 'QR', memberName = null) => {
  let url = '/attendance/scan?scan_method=' + scanMethod;
  if (memberCode) {
    url += '&member_code=' + encodeURIComponent(memberCode);
  }
  if (memberName) {
    url += '&member_name=' + encodeURIComponent(memberName);
  }
  const response = await api.post(url);
  return response.data;
};

export const searchMembers = async (search = '') => {
  try {
    const response = await api.get(`/attendance/search?search=${encodeURIComponent(search)}&limit=10`);
    return response.data;
  } catch {
    return [];
  }
};

export const getAttendanceHistory = async (search = '', skip = 0, limit = 100) => {
  try {
    const response = await api.get(`/attendance/all?search=${search}&skip=${skip}&limit=${limit}`);
    return response.data;
  } catch {
    return [];
  }
};

export const exportAttendanceToExcel = () => {
  window.open(`${API_BASE_URL}/attendance/export/excel`, '_blank');
};

export const getAttendanceAnalytics = async () => {
  try {
    const response = await api.get('/attendance/analytics');
    return response.data;
  } catch {
    // Return mock 7-day data if API fails
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return days.map(d => ({ date: d, checkins: 0 }));
  }
};

// ─── REPORTS (DAY 8) ────────────────────────────────────────────────────────
export const exportMembersReport = () => {
  window.open(`${API_BASE_URL}/reports/members/excel`, '_blank');
};

export const exportPaymentsReport = () => {
  window.open(`${API_BASE_URL}/reports/payments/excel`, '_blank');
};

export const exportRevenueReport = () => {
  window.open(`${API_BASE_URL}/reports/revenue/excel`, '_blank');
};

// ─── BACKUPS (DAY 8) ────────────────────────────────────────────────────────
export const triggerBackup = async () => {
  const response = await api.post('/backups/create');
  return response.data;
};

export const getBackupsList = async () => {
  try {
    const response = await api.get('/backups/');
    return response.data;
  } catch {
    return [];
  }
};

export const downloadBackup = (filename) => {
  window.open(`${API_BASE_URL}/backups/download/${filename}`, '_blank');
};
