import axiosInstance from './axiosInstance';

const publicFactorService = {
  getPublicFactors: async () => {
    const res = await axiosInstance.get('/public/emission-factors');
    return res.data;
  }
};

export default publicFactorService;
