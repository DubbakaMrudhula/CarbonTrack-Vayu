import axiosInstance from './axiosInstance';

function cleanParams(params = {}) {
  const result = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      result[key] = value;
    }
  });
  return result;
}

export const adminService = {
  getOverview: async () => {
    const response = await axiosInstance.get('/admin/overview');
    return response.data;
  },

  getUsers: async (params = {}) => {
    const response = await axiosInstance.get('/admin/users', {
      params: cleanParams(params)
    });
    return response.data;
  },

  updateUserStatus: async (id, enabled) => {
    const response = await axiosInstance.patch(`/admin/users/${id}/status`, { enabled });
    return response.data;
  },

  getEmissionFactors: async (params = {}) => {
    const response = await axiosInstance.get('/admin/emission-factors', {
      params: cleanParams(params)
    });
    return response.data;
  },

  getEmissionFactorById: async (id) => {
    const response = await axiosInstance.get(`/admin/emission-factors/${id}`);
    return response.data;
  },

  createEmissionFactor: async (payload) => {
    const response = await axiosInstance.post('/admin/emission-factors', payload);
    return response.data;
  },

  updateEmissionFactor: async (id, payload) => {
    const response = await axiosInstance.put(`/admin/emission-factors/${id}`, payload);
    return response.data;
  },

  getAuditLog: async (params = {}) => {
    const response = await axiosInstance.get('/admin/audit-log', {
      params: cleanParams(params)
    });
    return response.data;
  },

  getPlatformAnalytics: async (params = {}) => {
    const response = await axiosInstance.get('/admin/analytics/summary', {
      params: cleanParams(params)
    });
    return response.data;
  },

  getUserAnalytics: async (userId, params = {}) => {
    const response = await axiosInstance.get(`/admin/analytics/users/${userId}`, {
      params: cleanParams(params)
    });
    return response.data;
  }
};

export default adminService;

