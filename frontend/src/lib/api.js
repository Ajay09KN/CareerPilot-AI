import axios from 'axios';

const baseURL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export const api = axios.create({
  baseURL,
  withCredentials: true, // the session lives in an HTTP-only cookie
  headers: { 'X-Requested-With': 'CareerPilot' },
  timeout: 330000, // AI generation (roadmaps) can take a few minutes
});

let unauthorizedHandler = null;
export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn;
};

const SESSION_CODES = new Set(['NO_TOKEN', 'TOKEN_EXPIRED', 'TOKEN_INVALID', 'TOKEN_REVOKED']);

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const code = err?.response?.data?.error?.code;
    const url = err?.config?.url || '';
    // An expired or revoked session anywhere in the app sends the user back to login (not for the login form itself).
    if (err?.response?.status === 401 && SESSION_CODES.has(code) && !/\/auth\/(login|register|me)$/.test(url)) {
      unauthorizedHandler?.(code);
    }
    return Promise.reject(err);
  }
);

/** Normalises any thrown value into a displayable error. */
export function parseError(err) {
  const data = err?.response?.data?.error;
  if (data) {
    return {
      message: data.message || 'Something went wrong.',
      code: data.code || 'ERROR',
      status: err.response.status,
      retryable: data.retryable ?? data.details?.retryable ?? err.response.status >= 500,
      details: Array.isArray(data.details) ? data.details : undefined,
    };
  }
  if (err?.code === 'ECONNABORTED') {
    return { message: 'The request took too long. Please try again.', code: 'TIMEOUT', status: 0, retryable: true };
  }
  if (err?.request || err?.message === 'Network Error') {
    return { message: 'Cannot reach the server. Check your connection and try again.', code: 'NETWORK', status: 0, retryable: true };
  }
  return { message: err?.message || 'Something went wrong.', code: 'ERROR', status: 0, retryable: false };
}

/** GET/POST helpers that unwrap response.data. */
export const get = (url, params) => api.get(url, { params }).then((r) => r.data);
export const post = (url, body, config) => api.post(url, body ?? {}, config).then((r) => r.data);
export const put = (url, body) => api.put(url, body ?? {}).then((r) => r.data);
export const patch = (url, body) => api.patch(url, body ?? {}).then((r) => r.data);
export const del = (url, body) => api.delete(url, body ? { data: body } : undefined).then((r) => r.data);
