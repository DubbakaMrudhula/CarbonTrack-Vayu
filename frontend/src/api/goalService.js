import axiosInstance from './axiosInstance';

export const goalService = {
  async getActiveGoal() {
    const response = await axiosInstance.get('/goals/active');
    return response.data;
  },

  async getGoalProgress(goalId) {
    const response = await axiosInstance.get(`/goals/${goalId}/progress`);
    return response.data;
  },

  async getGoals() {
    const response = await axiosInstance.get('/goals');
    return response.data;
  },

  async createGoal(data) {
    const response = await axiosInstance.post('/goals', data);
    return response.data;
  },

  async cancelGoal(goalId) {
    const response = await axiosInstance.patch(`/goals/${goalId}/cancel`);
    return response.data;
  }
};

export default goalService;

