import api from './api';

export async function listProjects(params = {}) {
  const cleanParams = {};
  if (params.search) cleanParams.search = params.search;
  if (params.status) cleanParams.status = params.status;
  if (params.page) cleanParams.page = params.page;
  if (params.limit) cleanParams.limit = params.limit;

  const response = await api.get('/projects', { params: cleanParams });
  return {
    projects: response.data.data.projects,
    pagination: response.data.meta?.pagination || {
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 1,
    },
  };
}

export async function getProjectById(projectId) {
  const response = await api.get(`/projects/${projectId}`);
  return response.data.data.project;
}

export async function createProject(payload) {
  const response = await api.post('/projects', payload);
  return response.data.data.project;
}

export async function updateProject(projectId, payload) {
  const response = await api.patch(`/projects/${projectId}`, payload);
  return response.data.data.project;
}

export async function deleteProject(projectId) {
  await api.delete(`/projects/${projectId}`);
}

export async function addProjectMember(projectId, payload) {
  const response = await api.post(`/projects/${projectId}/members`, payload);
  return response.data.data.project;
}

export async function removeProjectMember(projectId, userId) {
  const response = await api.delete(`/projects/${projectId}/members/${userId}`);
  return response.data.data.project;
}
