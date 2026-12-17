import api from './axiosInstance';

const offsetService = {
  async getSummary() {
    const res = await api.get('/offsets/summary');
    return res.data;
  },
  async claimMilestone(milestoneCode) {
    const res = await api.post('/offsets/claim', { milestoneCode });
    return res.data;
  }
};

export default offsetService;
