import axiosInstance from './axiosInstance';

const geoService = {
  async getConfig() {
    const response = await axiosInstance.get('/geo/config');
    return response.data;
  },

  async search(query) {
    const response = await axiosInstance.get('/geo/search', {
      params: { q: query }
    });
    return response.data;
  },

  async getRoute({ fromLat, fromLon, toLat, toLon, profile = 'CAR' }) {
    const response = await axiosInstance.get('/geo/route', {
      params: { fromLat, fromLon, toLat, toLon, profile }
    });
    return response.data;
  },

  async getStraightLine({ fromLat, fromLon, toLat, toLon }) {
    const response = await axiosInstance.get('/geo/straight-line', {
      params: { fromLat, fromLon, toLat, toLon }
    });
    return response.data;
  }
};

export default geoService;
