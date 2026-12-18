import api from './api';

export async function registerUser(payload) {
  const response = await api.post('/auth/register', payload);
  return response.data.data;
}

export async function loginUser(payload) {
  const response = await api.post('/auth/login', payload);
  return response.data.data;
}

export async function activateAccount(payload) {
  const response = await api.post('/auth/activate', payload);
  return response.data.data;
}

export async function fetchCurrentUser() {
  const response = await api.get('/auth/me');
  return response.data.data.user;
}

export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const apiError = error?.response?.data?.error;
  if (!apiError) {
    return error?.message || fallback;
  }

  if (Array.isArray(apiError.details) && apiError.details.length > 0) {
    return apiError.details.map((item) => item.message).join('. ');
  }

  return apiError.message || fallback;
}
