import axiosInstance from './axiosInstance';

const wrappedService = {
  getWrapped: async (period, value) => {
    const params = { period };
    if (value) params.value = value;
    const res = await axiosInstance.get('/wrapped', { params });
    return res.data;
  }
};

export default wrappedService;
