import axiosInstance from './axiosInstance';

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

export const activityService = {
  createActivity: async (activityData) => {
    const response = await axiosInstance.post('/activities', activityData);
    return response.data;
  },

  listActivities: async (params = {}) => {
    const response = await axiosInstance.get('/activities', { params });
    return response.data;
  },

  getActivityById: async (id) => {
    const response = await axiosInstance.get(`/activities/${id}`);
    return response.data;
  },

  updateActivity: async (id, activityData) => {
    const response = await axiosInstance.put(`/activities/${id}`, activityData);
    return response.data;
  },

  patchActivity: async (id, patchData) => {
    const response = await axiosInstance.patch(`/activities/${id}`, patchData);
    return response.data;
  },

  deleteActivity: async (id) => {
    const response = await axiosInstance.delete(`/activities/${id}`);
    return response.data;
  },

  analyzeImage: async (file, { autoLog = true, logDate = null } = {}) => {
    const dataUrl = await readFileAsDataUrl(file);
    const response = await axiosInstance.post(
      '/activities/analyze-image',
      {
        imageBase64: dataUrl,
        mimeType: file.type || 'image/jpeg',
        autoLog: Boolean(autoLog),
        logDate: logDate || null
      },
      { timeout: 35000 }
    );
    return response.data;
  }
};

export default activityService;

