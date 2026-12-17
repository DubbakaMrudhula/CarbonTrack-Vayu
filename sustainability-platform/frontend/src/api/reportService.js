import axiosInstance from './axiosInstance';

function parseFilename(disposition, fallback) {
  const match = /filename="?([^";]+)"?/i.exec(disposition || '');
  return match ? match[1] : fallback;
}

export const reportService = {
  async downloadMonthlyReport(month) {
    const response = await axiosInstance.get('/reports/monthly', {
      params: { month },
      responseType: 'blob'
    });
    const filename = parseFilename(response.headers?.['content-disposition'], `vayu-report-${month}.pdf`);
    return { blob: response.data, filename };
  },

  async downloadMonthlyCsv(month) {
    const response = await axiosInstance.get('/reports/monthly/csv', {
      params: { month },
      responseType: 'blob'
    });
    const filename = parseFilename(response.headers?.['content-disposition'], `vayu-monthly-data-${month}.csv`);
    return { blob: response.data, filename };
  },

  async getEmailDigestPreferences() {
    const response = await axiosInstance.get('/reports/email-preferences');
    return response.data;
  },

  async updateEmailDigestPreferences(emailReportsEnabled) {
    const response = await axiosInstance.put('/reports/email-preferences', { emailReportsEnabled });
    return response.data;
  },

  async sendEmailDigestNow(period = 'WEEKLY', month = null) {
    const params = { period };
    if (month) params.month = month;
    const response = await axiosInstance.post('/reports/email-digest/send', null, { params });
    return response.data;
  }
};

export default reportService;
