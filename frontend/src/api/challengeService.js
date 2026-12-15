import axiosInstance from './axiosInstance';

const challengeService = {
  getAvailable: async (date) => {
    const res = await axiosInstance.get('/challenges/available', { params: date ? { date } : {} });
    return res.data;
  },

  getCurrent: async (date) => {
    const res = await axiosInstance.get('/challenges/current', { params: date ? { date } : {} });
    return res.data;
  },

  getHistory: async (page = 0, size = 10) => {
    const res = await axiosInstance.get('/challenges/history', { params: { page, size } });
    return res.data;
  },

  join: async (templateId, date) => {
    const res = await axiosInstance.post(`/challenges/${templateId}/join`, null, {
      params: date ? { date } : {}
    });
    return res.data;
  },

  leave: async (id) => {
    await axiosInstance.delete(`/challenges/${id}`);
  }
};

export default challengeService;
