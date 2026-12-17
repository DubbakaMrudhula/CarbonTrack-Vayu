import axiosInstance from './axiosInstance';

const chatService = {
  async sendMessage(message, history = []) {
    const response = await axiosInstance.post('/chat', { message, history });
    return response.data;
  }
};

export default chatService;
