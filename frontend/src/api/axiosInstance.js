import axios from 'axios';

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '']);

export function resolveApiBaseUrl(
  configuredUrl = import.meta.env.VITE_API_BASE_URL,
  hostname = typeof window !== 'undefined' ? window.location?.hostname : ''
) {
  const trimmed = (configuredUrl || '').trim();
  const isRemoteHost = Boolean(hostname) && !LOCAL_HOSTNAMES.has(hostname);

  // Use same-origin /api when opened through ngrok or another remote host so HTTPS mixed content and localhost failures do not occur.
  if (isRemoteHost && (!trimmed || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(trimmed))) {
    return '/api';
  }

  return trimmed || 'http://localhost:8080/api';
}

const baseURL = resolveApiBaseUrl();

const axiosInstance = axios.create({
  baseURL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  }
});

// Request interceptor: Attach JWT Bearer token from localStorage
axiosInstance.interceptors.request.use(
  (config) => {
    if (typeof FormData !== 'undefined' && config.data instanceof FormData && config.headers) {
      if (typeof config.headers.delete === 'function') {
        config.headers.delete('Content-Type');
      } else {
        delete config.headers['Content-Type'];
        delete config.headers['content-type'];
      }
    }
    const token = localStorage.getItem('vayu_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: Normalize errors and handle 401 redirect
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    let normalizedError = {
      status: 500,
      message: 'Network error or server unavailable',
      fieldErrors: []
    };

    if (error.response) {
      const { status, data } = error.response;
      const isLoginRequest = error.config?.url?.includes('/auth/login');
      const rawMessage = data?.message || `Request failed with status ${status}`;
      const message =
        status === 403 && !isLoginRequest
          ? 'You do not have access to this page.'
          : rawMessage;

      normalizedError = {
        status,
        code: data?.code || null,
        message,
        fieldErrors: Array.isArray(data?.fieldErrors) ? data.fieldErrors : []
      };

      if (status === 401) {
        localStorage.removeItem('vayu_token');
        localStorage.removeItem('vayu_user');
        // Only redirect if not already on login or register
        if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
          window.location.href = '/login';
        }
      }
    } else {
      normalizedError.status = 0;
      normalizedError.isNetworkError = true;
      if (error.request) {
        normalizedError.message = 'No response from server. Check connection.';
      }
    }

    return Promise.reject(normalizedError);
  }
);

export default axiosInstance;

