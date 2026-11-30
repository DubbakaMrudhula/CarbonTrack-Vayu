import axiosInstance from './axiosInstance';
import { isNetworkError } from '../offline/syncService';

const FACTORS_CACHE_KEY = 'vayu_emission_factors_v1';

function readCachedFactors(category) {
  try {
    const raw = localStorage.getItem(FACTORS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return category ? parsed.filter((f) => f.category === category) : parsed;
  } catch {
    return null;
  }
}

export const emissionFactorService = {
  getFactors: async (category) => {
    const params = category ? { category } : {};
    try {
      const response = await axiosInstance.get('/emission-factors', { params });
      if (!category && Array.isArray(response.data)) {
        try {
          localStorage.setItem(FACTORS_CACHE_KEY, JSON.stringify(response.data));
        } catch {
          // Ignore storage quota errors
        }
      }
      return response.data;
    } catch (err) {
      const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      if (isOffline || isNetworkError(err)) {
        const cached = readCachedFactors(category);
        if (cached) return cached;
      }
      throw err;
    }
  }
};

export default emissionFactorService;

