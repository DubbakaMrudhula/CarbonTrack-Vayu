import axiosInstance from './axiosInstance';

export function toLocalISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDateRangeForDays(days) {
  const safeDays = Math.max(1, Math.min(366, Number(days) || 30));
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (safeDays - 1));
  return {
    from: toLocalISODate(start),
    to: toLocalISODate(end)
  };
}

export const analyticsService = {
  async getTotals(days = 30) {
    const { from, to } = getDateRangeForDays(days);
    return this.getTotalsByRange(from, to);
  },

  async getTotalsByRange(from, to) {
    const response = await axiosInstance.get(`/analytics/totals?from=${from}&to=${to}`);
    return response.data;
  },

  async getTrend(granularity = 'DAILY', days = 30) {
    const { from, to } = getDateRangeForDays(days);
    return this.getTrendByRange(granularity, from, to);
  },

  async getTrendByRange(granularity = 'DAILY', from, to) {
    const gran = String(granularity || 'DAILY').toUpperCase();
    const response = await axiosInstance.get(
      `/analytics/trend?granularity=${gran}&from=${from}&to=${to}`
    );
    return response.data;
  },

  async getPeriodCompare(daysOrPeriod = 7, date = null) {
    let period = 'WEEK';
    if (typeof daysOrPeriod === 'string') {
      period = daysOrPeriod.toUpperCase() === 'MONTH' ? 'MONTH' : 'WEEK';
    } else {
      period = Number(daysOrPeriod) <= 7 ? 'WEEK' : 'MONTH';
    }
    const targetDate = date || toLocalISODate(new Date());
    const response = await axiosInstance.get(
      `/analytics/period-compare?period=${period}&date=${targetDate}`
    );
    return response.data;
  },

  async getStreak(date = null) {
    const targetDate = date || toLocalISODate(new Date());
    const response = await axiosInstance.get(`/analytics/streak?date=${targetDate}`);
    return response.data;
  },

  async getFlow(from = null, to = null) {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const qs = params.toString();
    const response = await axiosInstance.get(`/analytics/flow${qs ? `?${qs}` : ''}`);
    return response.data;
  }
};

export default analyticsService;
