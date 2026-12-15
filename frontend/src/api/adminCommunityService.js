import axiosInstance from './axiosInstance';

export const adminCommunityService = {
  async listProfiles(params = {}) {
    const response = await axiosInstance.get('/admin/community/profiles', { params });
    return response.data;
  },

  async setHidden(userId, hidden, reason) {
    const response = await axiosInstance.patch(`/admin/community/profiles/${userId}/hide`, {
      hidden,
      reason
    });
    return response.data;
  },

  async resetUsername(userId) {
    const response = await axiosInstance.post(`/admin/community/profiles/${userId}/reset-username`);
    return response.data;
  },

  async listOrganizations() {
    const response = await axiosInstance.get('/admin/organizations');
    return response.data;
  },

  async createOrganization(name) {
    const response = await axiosInstance.post('/admin/organizations', { name });
    return response.data;
  },

  async deleteOrganization(id) {
    await axiosInstance.delete(`/admin/organizations/${id}`);
  },

  async regenerateManagerCode(id) {
    const response = await axiosInstance.post(`/admin/organizations/${id}/regenerate-manager-code`);
    return response.data;
  },

  async getOrganizationVerificationDocument(id) {
    const response = await axiosInstance.get(`/admin/organizations/${id}/verification-document`);
    return response.data;
  },

  async reviewOrganizationVerification(id, payload) {
    const response = await axiosInstance.patch(`/admin/organizations/${id}/verification`, payload);
    return response.data;
  }
};

export default adminCommunityService;
