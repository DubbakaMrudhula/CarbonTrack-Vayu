import axiosInstance from './axiosInstance';

export const notificationService = {
  async getNotifications() {
    const response = await axiosInstance.get('/notifications');
    return response.data;
  },

  async getUnreadCount() {
    const response = await axiosInstance.get('/notifications/unread-count');
    return response.data;
  },

  async markAsRead(id) {
    const response = await axiosInstance.patch(`/notifications/${id}/read`);
    return response.data;
  },

  async markAllAsRead() {
    const response = await axiosInstance.patch('/notifications/read-all');
    return response.data;
  }
};

export default notificationService;

