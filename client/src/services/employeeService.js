import api from './api';

export async function listEmployees(params = {}) {
  const cleanParams = {};
  if (params.search) cleanParams.search = params.search;
  if (params.department) cleanParams.department = params.department;
  if (params.team) cleanParams.team = params.team;
  if (params.status) cleanParams.status = params.status;
  if (params.role) cleanParams.role = params.role;
  if (params.page) cleanParams.page = params.page;
  if (params.limit) cleanParams.limit = params.limit;

  const response = await api.get('/employees', { params: cleanParams });
  return {
    employees: response.data.data.employees,
    pagination: response.data.meta?.pagination || {
      page: 1,
      limit: 12,
      total: 0,
      totalPages: 1,
    },
  };
}

export async function getEmployeeProfile(employeeId) {
  const response = await api.get(`/employees/${employeeId}`);
  return response.data.data;
}

export async function inviteEmployee(payload) {
  const response = await api.post('/employees/invite', payload);
  return response.data.data;
}

export async function updateEmployee(employeeId, payload) {
  const response = await api.patch(`/employees/${employeeId}`, payload);
  return response.data.data.employee;
}

export async function updateEmployeeStatus(employeeId, employmentStatus) {
  const response = await api.patch(`/employees/${employeeId}/status`, { employmentStatus });
  return response.data.data.employee;
}

export async function updateEmployeeRole(employeeId, role) {
  const response = await api.patch(`/employees/${employeeId}/role`, { role });
  return response.data.data.employee;
}
