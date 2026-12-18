import api from './api';

export async function listDepartments() {
  const response = await api.get('/departments');
  return response.data.data.departments;
}

export async function getDepartmentById(departmentId) {
  const response = await api.get(`/departments/${departmentId}`);
  return response.data.data;
}

export async function createDepartment(payload) {
  const response = await api.post('/departments', payload);
  return response.data.data.department;
}

export async function updateDepartment(departmentId, payload) {
  const response = await api.patch(`/departments/${departmentId}`, payload);
  return response.data.data.department;
}

export async function listTeams(params = {}) {
  const cleanParams = {};
  if (params.department) cleanParams.department = params.department;
  const response = await api.get('/teams', { params: cleanParams });
  return response.data.data.teams;
}

export async function createTeam(payload) {
  const response = await api.post('/teams', payload);
  return response.data.data.team;
}

export async function updateTeam(teamId, payload) {
  const response = await api.patch(`/teams/${teamId}`, payload);
  return response.data.data.team;
}

export async function addTeamMember(teamId, userId) {
  const response = await api.post(`/teams/${teamId}/members`, { userId });
  return response.data.data.team;
}

export async function removeTeamMember(teamId, userId) {
  const response = await api.delete(`/teams/${teamId}/members/${userId}`);
  return response.data.data.team;
}
