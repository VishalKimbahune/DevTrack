import api from './api';

export async function getMyTimesheet(params = {}) {
  const response = await api.get('/timesheets/my', { params });
  return response.data.data;
}

export async function createTimeEntry(payload) {
  const response = await api.post('/timesheets/entries', payload);
  return response.data.data.entry;
}

export async function updateTimeEntry(id, payload) {
  const response = await api.patch(`/timesheets/entries/${id}`, payload);
  return response.data.data.entry;
}

export async function deleteTimeEntry(id) {
  await api.delete(`/timesheets/entries/${id}`);
}

export async function submitTimesheet(weekStart) {
  const response = await api.post('/timesheets/submit', { weekStart });
  return response.data.data.timesheet;
}

export async function listManagerTimesheets(params = {}) {
  const response = await api.get('/timesheets/manager', { params });
  return {
    timesheets: response.data.data.timesheets || [],
    summary: response.data.data.summary || {},
    teamWorkload: response.data.data.teamWorkload || [],
    pagination: response.data.meta?.pagination || {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
    },
  };
}

export async function approveTimesheet(id, reviewComment = '') {
  const response = await api.patch(`/timesheets/${id}/approve`, { reviewComment });
  return response.data.data.timesheet;
}

export async function rejectTimesheet(id, reviewComment) {
  const response = await api.patch(`/timesheets/${id}/reject`, { reviewComment });
  return response.data.data.timesheet;
}
