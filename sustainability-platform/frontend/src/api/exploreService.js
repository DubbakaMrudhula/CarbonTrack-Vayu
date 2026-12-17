import axiosInstance from './axiosInstance';

const exploreService = {
  getHeatmap: async (year) => {
    const res = await axiosInstance.get('/analytics/heatmap', { params: year ? { year } : {} });
    return res.data;
  },

  getDayReplay: async (date) => {
    const res = await axiosInstance.get('/analytics/day', { params: date ? { date } : {} });
    return res.data;
  },

  getGarden: async (date) => {
    const res = await axiosInstance.get('/garden', { params: date ? { date } : {} });
    return res.data;
  },

  getBudgetToday: async (date) => {
    const res = await axiosInstance.get('/budget/today', { params: date ? { date } : {} });
    return res.data;
  }
};

export default exploreService;
