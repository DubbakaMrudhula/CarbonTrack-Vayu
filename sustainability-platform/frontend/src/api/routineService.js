import axiosInstance from './axiosInstance';

export const routineService = {
  async listRoutines() {
    const response = await axiosInstance.get('/routines');
    return response.data;
  },

  async createRoutine(payload) {
    const response = await axiosInstance.post('/routines', payload);
    return response.data;
  },

  async updateRoutine(id, payload) {
    const response = await axiosInstance.put(`/routines/${id}`, payload);
    return response.data;
  },

  async toggleActive(id, active) {
    const response = await axiosInstance.patch(`/routines/${id}/active`, { active });
    return response.data;
  },

  async deleteRoutine(id) {
    await axiosInstance.delete(`/routines/${id}`);
  },

  async logRoutine(id, date) {
    const params = date ? { date } : {};
    const response = await axiosInstance.post(`/routines/${id}/log`, null, { params });
    return response.data;
  }
};

export default routineService;
