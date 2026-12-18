import api from './api';

export async function listAccessibleMilestones(params = {}) {
  const response = await api.get('/milestones', { params });
  return {
    milestones: response.data.data.milestones || [],
    pagination: response.data.meta?.pagination || {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
    },
  };
}

export async function listProjectMilestones(projectId, params = {}) {
  const response = await api.get(`/projects/${projectId}/milestones`, { params });
  return {
    milestones: response.data.data.milestones || [],
    pagination: response.data.meta?.pagination || {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
    },
  };
}

export async function createMilestone(projectId, payload) {
  const response = await api.post(`/projects/${projectId}/milestones`, payload);
  return response.data.data.milestone;
}

export async function getMilestoneById(id) {
  const response = await api.get(`/milestones/${id}`);
  return response.data.data.milestone;
}

export async function updateMilestone(id, payload) {
  const response = await api.patch(`/milestones/${id}`, payload);
  return response.data.data.milestone;
}

export async function updateMilestoneTasks(id, linkedTasks) {
  const response = await api.patch(`/milestones/${id}/tasks`, { linkedTasks });
  return response.data.data.milestone;
}

export async function deleteMilestone(id) {
  await api.delete(`/milestones/${id}`);
}
