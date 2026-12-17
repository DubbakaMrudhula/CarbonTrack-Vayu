import axiosInstance from './axiosInstance';

export const notesService = {
  async getNotes(date) {
    const params = date ? { date } : {};
    const response = await axiosInstance.get('/insights/notes', { params });
    return response.data;
  }
};

export default notesService;
