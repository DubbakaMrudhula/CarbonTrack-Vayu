import axiosInstance from './axiosInstance';

export const benchmarkService = {
  async getBenchmark(days = 30) {
    const response = await axiosInstance.get(`/benchmark?days=${days}`);
    return response.data;
  }
};

export default benchmarkService;

