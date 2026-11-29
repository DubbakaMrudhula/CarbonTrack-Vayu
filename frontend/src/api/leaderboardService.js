import axiosInstance from './axiosInstance';

export const leaderboardService = {
  async getLeaderboard(window = 'LAST_30_DAYS', date) {
    const response = await axiosInstance.get('/leaderboard', {
      params: date ? { window, date } : { window }
    });
    return response.data;
  },

  async getMyStanding(window = 'LAST_30_DAYS', date) {
    const response = await axiosInstance.get('/leaderboard/me', {
      params: date ? { window, date } : { window }
    });
    return response.data;
  }
};

export default leaderboardService;
