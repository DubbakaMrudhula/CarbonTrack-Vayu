import api from './axiosInstance';

const duelService = {
  async getOverview() {
    const res = await api.get('/duels');
    return res.data;
  },
  async createDuel(payload) {
    const res = await api.post('/duels', payload);
    return res.data;
  },
  async acceptDuel(id) {
    const res = await api.post(`/duels/${id}/accept`);
    return res.data;
  },
  async declineDuel(id) {
    const res = await api.post(`/duels/${id}/decline`);
    return res.data;
  },
  async earnShield() {
    const res = await api.post('/duels/streak-shields/earn');
    return res.data;
  },
  async useShield() {
    const res = await api.post('/duels/streak-shields/use');
    return res.data;
  }
};

export default duelService;
