import axiosInstance from './axiosInstance';

const orgPortalService = {
  async getSummary() {
    const response = await axiosInstance.get('/org-portal/summary');
    return response.data;
  },

  async updateSummary(payload) {
    const response = await axiosInstance.patch('/org-portal/summary', payload);
    return response.data;
  },

  async listMembers() {
    const response = await axiosInstance.get('/org-portal/members');
    return response.data;
  },

  async removeMember(memberId) {
    await axiosInstance.delete(`/org-portal/members/${memberId}`);
  },

  async regenerateMemberCode() {
    const response = await axiosInstance.post('/org-portal/regenerate-member-code');
    return response.data;
  },

  async regenerateManagerCode() {
    const response = await axiosInstance.post('/org-portal/regenerate-manager-code');
    return response.data;
  },

  async sendInviteEmail(payload) {
    const response = await axiosInstance.post('/org-portal/invite-email', payload);
    return response.data;
  },

  async getDashboard(month) {
    const response = await axiosInstance.get('/org-portal/dashboard', {
      params: month ? { month } : undefined
    });
    return response.data;
  },

  async exportDashboardCsv(month) {
    const response = await axiosInstance.get('/org-portal/dashboard/export', {
      params: month ? { month } : undefined,
      responseType: 'blob'
    });
    return response.data;
  },

  async getVerification() {
    const response = await axiosInstance.get('/org-portal/verification');
    return response.data;
  },

  async submitVerification(payload) {
    const response = await axiosInstance.post('/org-portal/verification', payload);
    return response.data;
  }
};

export default orgPortalService;
