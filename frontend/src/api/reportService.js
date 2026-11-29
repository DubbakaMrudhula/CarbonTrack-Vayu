import axiosInstance from './axiosInstance';

export const reportService = {
  async downloadMonthlyReport(month) {
    const response = await axiosInstance.get('/reports/monthly', {
      params: { month },
      responseType: 'blob'
    });
    const disposition = response.headers?.['content-disposition'] || '';
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    const filename = match ? match[1] : `vayu-report-${month}.pdf`;
    return { blob: response.data, filename };
  }
};

export default reportService;
