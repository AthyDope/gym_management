import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api`
  : 'http://localhost:8000/api';

const platformApi = axios.create({
  baseURL: `${API_BASE_URL}/platform`,
});

platformApi.interceptors.request.use((config) => {
  const session = JSON.parse(localStorage.getItem('gymflowAuthSession') || 'null');
  const token = session?.access_token || localStorage.getItem('superAdminToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const superAdminLogin = async (credentials) => {
  const response = await platformApi.post('/auth/login', credentials);
  return response.data;
};

export const gymOwnerLogin = async (credentials) => {
  const response = await platformApi.post('/auth/gym-owner/login', credentials);
  return response.data;
};

export const receptionistLogin = async (credentials) => {
  const response = await platformApi.post('/auth/receptionist/login', credentials);
  return response.data;
};

export const refreshAuthToken = async (refreshToken) => {
  const response = await platformApi.post('/auth/refresh', { refresh_token: refreshToken });
  return response.data;
};

export const logoutSession = async (refreshToken) => {
  const response = await platformApi.post('/auth/logout', { refresh_token: refreshToken });
  return response.data;
};

export const requestPasswordReset = async (payload) => {
  const response = await platformApi.post('/auth/forgot-password', payload);
  return response.data;
};

export const getSuperAdminMe = async () => {
  const response = await platformApi.get('/auth/me');
  return response.data;
};

export const getTenantConfig = async (subdomain) => {
  const response = await platformApi.get(`/tenants/${subdomain}/config`);
  return response.data;
};

export const getPlatformSummary = async () => {
  const response = await platformApi.get('/analytics/summary');
  return response.data;
};

export const getPlatformRevenueChart = async () => {
  const response = await platformApi.get('/analytics/revenue');
  return response.data;
};

export const getGymGrowthChart = async () => {
  const response = await platformApi.get('/analytics/gym-growth');
  return response.data;
};

export const getSubscriptionAnalytics = async () => {
  const response = await platformApi.get('/subscriptions/analytics');
  return response.data;
};

export const getPlatformSubscriptions = async () => {
  const response = await platformApi.get('/subscriptions');
  return response.data;
};

export const getPlatformSubscriptionDetail = async (gymId) => {
  const response = await platformApi.get(`/subscriptions/${gymId}`);
  return response.data;
};

export const renewPlatformSubscription = async (gymId, payload) => {
  const response = await platformApi.post(`/subscriptions/${gymId}/renew`, payload);
  return response.data;
};

export const updatePlatformSubscriptionStatus = async (gymId, gymStatus, notes = '') => {
  const response = await platformApi.patch(`/subscriptions/${gymId}/status`, { gym_status: gymStatus, notes });
  return response.data;
};

export const runSubscriptionExpiryCheck = async () => {
  const response = await platformApi.post('/subscriptions/run-expiry-check');
  return response.data;
};

export const getPlatformGyms = async (search = '', statusFilter = 'All') => {
  const response = await platformApi.get(`/gyms?search=${encodeURIComponent(search)}&status_filter=${statusFilter}`);
  return response.data;
};

export const createPlatformGym = async (payload) => {
  const response = await platformApi.post('/gyms', payload);
  return response.data;
};

export const updatePlatformGymStatus = async (gymId, gymStatus) => {
  const response = await platformApi.patch(`/gyms/${gymId}/status`, { gym_status: gymStatus });
  return response.data;
};

export const renewPlatformGym = async (gymId, payload) => {
  const response = await platformApi.post(`/gyms/${gymId}/renew`, payload);
  return response.data;
};

export const deletePlatformGym = async (gymId) => {
  const response = await platformApi.delete(`/gyms/${gymId}`);
  return response.data;
};

export const getReceptionists = async () => {
  const response = await platformApi.get('/receptionists');
  return response.data;
};

export const createReceptionist = async (payload) => {
  const response = await platformApi.post('/receptionists', payload);
  return response.data;
};

export const updateReceptionistStatus = async (id, accountStatus) => {
  const response = await platformApi.patch(`/receptionists/${id}/status`, { account_status: accountStatus });
  return response.data;
};

export const resetReceptionistPassword = async (id, newPassword) => {
  const response = await platformApi.post(`/receptionists/${id}/reset-password`, { new_password: newPassword });
  return response.data;
};

export const getMyBranding = async () => {
  const response = await platformApi.get('/branding/me');
  return response.data;
};

export const updateMyBranding = async (payload) => {
  const response = await platformApi.patch('/branding/me', payload);
  return response.data;
};

export const uploadBrandAsset = async (assetType, file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await platformApi.post(`/branding/me/upload?asset_type=${assetType}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const getTenantDomains = async () => {
  const response = await platformApi.get('/branding/domains');
  return response.data;
};
