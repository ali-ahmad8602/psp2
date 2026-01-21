import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.error || error.message;
    return Promise.reject(new Error(message));
  }
);

// Pool APIs
export const poolApi = {
  getAll: (filters = {}) => api.get('/pools', { params: filters }),
  getById: (id) => api.get(`/pools/${id}`),
  getStats: (id) => api.get(`/pools/${id}/stats`),
  deploy: (data) => api.post('/pools', data),
  deposit: (id, amount) => api.post(`/pools/${id}/deposit`, { amount }),
  withdraw: (id, amount) => api.post(`/pools/${id}/withdraw`, { amount }),
  shutdown: (id) => api.post(`/pools/${id}/shutdown`),
  finalize: (id) => api.post(`/pools/${id}/finalize`),
  getLedger: (id, params = {}) => api.get(`/pools/${id}/ledger`, { params }),
  getLoans: (id) => api.get(`/pools/${id}/loans`),
};

// Loan APIs
export const loanApi = {
  getAll: (filters = {}) => api.get('/loans', { params: filters }),
  getById: (id) => api.get(`/loans/${id}`),
  request: (data) => api.post('/loans/request', data),
  precheck: (data) => api.post('/loans/precheck', data),
  repay: (id) => api.post(`/loans/${id}/repay`),
  getYield: (id) => api.get(`/loans/${id}/yield`),
};

// PSP APIs
export const pspApi = {
  getAll: (filters = {}) => api.get('/psps', { params: filters }),
  getById: (id) => api.get(`/psps/${id}`),
  create: (data) => api.post('/psps', data),
  update: (id, data) => api.put(`/psps/${id}`, data),
  suspend: (id) => api.post(`/psps/${id}/suspend`),
  activate: (id) => api.post(`/psps/${id}/activate`),
};

// Dashboard APIs
export const dashboardApi = {
  getOverview: () => api.get('/dashboard/overview'),
  getPoolDashboard: (id) => api.get(`/dashboard/pool/${id}`),
  sync: () => api.post('/dashboard/sync'),
  getAlerts: () => api.get('/dashboard/alerts'),
  reconcile: (poolId) => api.post(`/dashboard/reconcile/${poolId}`),
};

// Mock Order Book APIs
export const mockApi = {
  getOrders: (params = {}) => api.get('/mock/orders', { params }),
  getOrder: (id) => api.get(`/mock/orders/${id}`),
  createOrder: (data) => api.post('/mock/orders', data),
  reset: () => api.post('/mock/orders/reset'),
};

export default api;
