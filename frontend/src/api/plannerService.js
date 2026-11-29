import axiosInstance from './axiosInstance';

export const plannerService = {
  async compareModes(arg1, unitArg = 'km') {
    const params =
      arg1 && typeof arg1 === 'object'
        ? {
            category: arg1.category || 'TRANSPORTATION',
            quantity: arg1.quantity,
            unit: arg1.unit
          }
        : {
            category: 'TRANSPORTATION',
            distance: arg1,
            unit: unitArg
          };
    const response = await axiosInstance.get('/planner/compare', { params });
    return response.data;
  },

  async getWhatIfSuggestions(category = null) {
    const params = category ? { category } : {};
    const response = await axiosInstance.get('/planner/whatif/suggestions', { params });
    return response.data;
  },

  async simulateWhatIf(payload) {
    const response = await axiosInstance.post('/planner/whatif', payload);
    return response.data;
  }
};

export default plannerService;
