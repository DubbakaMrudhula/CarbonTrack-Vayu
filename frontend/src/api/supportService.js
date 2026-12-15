import axiosInstance from './axiosInstance';

const supportService = {
  async createTicket(payload) {
    const response = await axiosInstance.post('/support/tickets', payload);
    return response.data;
  },

  async listMyTickets() {
    const response = await axiosInstance.get('/support/tickets');
    return response.data;
  },

  async getMyTicket(id) {
    const response = await axiosInstance.get(`/support/tickets/${id}`);
    return response.data;
  },

  async listAdminTickets(status = 'ALL') {
    const params = status && status !== 'ALL' ? { status } : undefined;
    const response = await axiosInstance.get('/admin/support/tickets', { params });
    return response.data;
  },

  async replyAdminTicket(id, payload) {
    const response = await axiosInstance.patch(`/admin/support/tickets/${id}/reply`, payload);
    return response.data;
  },

  async listOrgMemberTickets(status = 'ALL') {
    const params = status && status !== 'ALL' ? { status } : undefined;
    const response = await axiosInstance.get('/support/org/tickets', { params });
    return response.data;
  },

  async replyOrgMemberTicket(id, payload) {
    const response = await axiosInstance.patch(`/support/org/tickets/${id}/reply`, payload);
    return response.data;
  },

  async escalateOrgMemberTicket(id, payload = {}) {
    const response = await axiosInstance.post(`/support/org/tickets/${id}/escalate`, payload);
    return response.data;
  }
};

export default supportService;
