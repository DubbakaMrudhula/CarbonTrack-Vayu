import axiosInstance from './axiosInstance';

const baselineService = {
  getBaseline: async () => {
    const res = await axiosInstance.get('/baseline');
    if (res.status === 204 || !res.data) return null;
    return res.data;
  },

  saveBaseline: async (payload) => {
    const res = await axiosInstance.post('/baseline', payload);
    return res.data;
  },

  deleteBaseline: async () => {
    await axiosInstance.delete('/baseline');
  },

  dismissPrompt: async () => {
    await axiosInstance.patch('/baseline/dismiss');
  }
};

export default baselineService;
