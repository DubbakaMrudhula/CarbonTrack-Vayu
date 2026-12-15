import api from './axiosInstance';

const levelService = {
  async getOverview() {
    const res = await api.get('/levels');
    return res.data;
  },
  async selectTheme(themeId) {
    const res = await api.put('/levels/theme', { themeId });
    return res.data;
  }
};

export default levelService;
