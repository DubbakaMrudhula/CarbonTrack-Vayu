import axiosInstance from './axiosInstance';

export const authService = {
  getProviders: async () => {
    const response = await axiosInstance.get('/auth/providers');
    return response.data;
  },

  register: async (data) => {
    const response = await axiosInstance.post('/auth/register', data);
    return response.data;
  },

  login: async (credentials) => {
    const response = await axiosInstance.post('/auth/login', credentials);
    return response.data;
  },

  googleAuth: async (payload) => {
    const response = await axiosInstance.post('/auth/google', payload);
    return response.data;
  },

  forgotPassword: async (email) => {
    const response = await axiosInstance.post('/auth/forgot-password', { email });
    return response.data;
  },

  validateResetToken: async (token) => {
    const response = await axiosInstance.get('/auth/reset-password/validate', {
      params: { token }
    });
    return response.data;
  },

  resetPassword: async ({ token, newPassword }) => {
    const response = await axiosInstance.post('/auth/reset-password', { token, newPassword });
    return response.data;
  }
};

export default authService;

