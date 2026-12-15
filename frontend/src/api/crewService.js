import axiosInstance from './axiosInstance';

const crewService = {
  listMyCrews: async () => {
    const res = await axiosInstance.get('/crews');
    return res.data;
  },

  createCrew: async (payload) => {
    const res = await axiosInstance.post('/crews', payload);
    return res.data;
  },

  joinCrew: async (payload) => {
    const res = await axiosInstance.post('/crews/join', payload);
    return res.data;
  },

  getCrewDetail: async (id) => {
    const res = await axiosInstance.get(`/crews/${id}`);
    return res.data;
  },

  updateMySettings: async (id, payload) => {
    const res = await axiosInstance.patch(`/crews/${id}/me`, payload);
    return res.data;
  },

  leaveCrew: async (id) => {
    await axiosInstance.delete(`/crews/${id}/me`);
  },

  removeMember: async (crewId, memberId) => {
    await axiosInstance.delete(`/crews/${crewId}/members/${memberId}`);
  },

  regenerateCode: async (crewId) => {
    const res = await axiosInstance.post(`/crews/${crewId}/regenerate-code`);
    return res.data;
  },

  deleteCrew: async (crewId) => {
    await axiosInstance.delete(`/crews/${crewId}`);
  },

  getWeekAggregate: async (crewId, weekStart) => {
    const res = await axiosInstance.get(`/crews/${crewId}/week`, {
      params: weekStart ? { weekStart } : {}
    });
    return res.data;
  },

  setCrewChallenge: async (crewId, templateId) => {
    const res = await axiosInstance.put(`/crews/${crewId}/challenge`, { templateId });
    return res.data;
  }
};

export default crewService;
