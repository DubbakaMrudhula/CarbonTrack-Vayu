import axiosInstance from './axiosInstance';

export const experienceService = {
  async submitExperience(payload) {
    const response = await axiosInstance.post('/experiences', payload);
    return response.data;
  },

  async getMyExperiences() {
    const response = await axiosInstance.get('/experiences/mine');
    return response.data;
  },

  async getPublicFeatured() {
    const response = await axiosInstance.get('/public/experiences');
    return response.data;
  },

  async listAllForAdmin() {
    const response = await axiosInstance.get('/admin/experiences');
    return response.data;
  },

  async updateStatus(id, status) {
    const response = await axiosInstance.patch(`/admin/experiences/${id}/status`, { status });
    return response.data;
  }
};

export default experienceService;
