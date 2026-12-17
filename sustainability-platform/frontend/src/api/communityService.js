import axiosInstance from './axiosInstance';

export const communityService = {
  async getMe() {
    const response = await axiosInstance.get('/community/me');
    return response.data;
  },

  async updateMe(payload) {
    const response = await axiosInstance.put('/community/me', payload);
    return response.data;
  },

  async checkUsernameAvailable(username) {
    const response = await axiosInstance.get('/community/username-available', {
      params: { username }
    });
    return response.data;
  },

  async getPublicProfile(username, date) {
    const response = await axiosInstance.get(`/community/profiles/${encodeURIComponent(username)}`, {
      params: date ? { date } : undefined
    });
    return response.data;
  },

  async getStats(days = 30, date) {
    const response = await axiosInstance.get('/community/stats', {
      params: date ? { days, date } : { days }
    });
    return response.data;
  },

  async getChallenge(date) {
    const response = await axiosInstance.get('/community/challenge', {
      params: date ? { date } : undefined
    });
    return response.data;
  },

  async joinChallenge(templateId, date) {
    const response = await axiosInstance.post(`/challenges/${templateId}/join`, null, {
      params: date ? { date } : undefined
    });
    return response.data;
  }
};

export default communityService;
