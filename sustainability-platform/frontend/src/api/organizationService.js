import axiosInstance from './axiosInstance';

export const organizationService = {
  async getMine() {
    const response = await axiosInstance.get('/organizations/mine');
    if (response.status === 204 || !response.data) {
      return null;
    }
    return response.data;
  },

  async join(payload) {
    const response = await axiosInstance.post('/organizations/join', payload);
    return response.data;
  },

  async updateMe(payload) {
    const response = await axiosInstance.patch('/organizations/mine/me', payload);
    return response.data;
  },

  async leave() {
    await axiosInstance.delete('/organizations/mine/me');
  },

  async listMembers() {
    const response = await axiosInstance.get('/organizations/mine/members');
    return response.data;
  },

  async removeMember(memberId) {
    await axiosInstance.delete(`/organizations/mine/members/${memberId}`);
  },

  async regenerateMemberCode() {
    const response = await axiosInstance.post('/organizations/mine/regenerate-member-code');
    return response.data;
  },

  async getDashboard(month) {
    const response = await axiosInstance.get('/organizations/mine/dashboard', {
      params: month ? { month } : undefined
    });
    return response.data;
  },

  async exportDashboardCsv(month) {
    const response = await axiosInstance.get('/organizations/mine/dashboard/export', {
      params: month ? { month } : undefined,
      responseType: 'blob'
    });
    return response.data;
  }
};

export default organizationService;
