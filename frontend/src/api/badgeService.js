import axiosInstance from './axiosInstance';

export const badgeService = {
  async getBadges() {
    const response = await axiosInstance.get('/badges');
    return response.data;
  }
};

export default badgeService;

