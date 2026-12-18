import api from './api';

export async function listAccessibleRisks(params = {}) {
  const response = await api.get('/risks', { params });
  return {
    risks: response.data.data.risks || [],
    pagination: response.data.meta?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 },
  };
}

export async function listProjectRisks(projectId, params = {}) {
  const response = await api.get(`/projects/${projectId}/risks`, { params });
  return {
    risks: response.data.data.risks || [],
    pagination: response.data.meta?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 },
  };
}

export async function createRisk(projectId, payload) {
  const response = await api.post(`/projects/${projectId}/risks`, payload);
  return response.data.data.risk;
}

export async function getRiskById(id) {
  const response = await api.get(`/risks/${id}`);
  return response.data.data.risk;
}

export async function updateRisk(id, payload) {
  const response = await api.patch(`/risks/${id}`, payload);
  return response.data.data.risk;
}

export async function updateRiskStatus(id, payload) {
  const response = await api.patch(`/risks/${id}/status`, payload);
  return response.data.data.risk;
}

export async function assignRisk(id, owner) {
  const response = await api.patch(`/risks/${id}/assign`, { owner });
  return response.data.data.risk;
}

export async function deleteRisk(id) {
  await api.delete(`/risks/${id}`);
}

export async function listRiskComments(id) {
  const response = await api.get(`/risks/${id}/comments`);
  return response.data.data.comments || [];
}

export async function addRiskComment(id, content) {
  const response = await api.post(`/risks/${id}/comments`, { content });
  return response.data.data.comment;
}
