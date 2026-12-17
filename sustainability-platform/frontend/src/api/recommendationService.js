import axiosInstance from './axiosInstance';

export const recommendationService = {
  async getRecommendations(days = 30) {
    const response = await axiosInstance.get(`/recommendations?days=${days}`);
    return response.data;
  },

  async refreshRecommendations(days = 30) {
    const response = await axiosInstance.post(`/recommendations/refresh?days=${days}`);
    return response.data;
  }
};

export default recommendationService;
