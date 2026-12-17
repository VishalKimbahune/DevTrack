import api from './api';

export async function listProjectTasks(projectId, params = {}) {
  const cleanParams = {};
  if (params.search) cleanParams.search = params.search;
  if (params.status) cleanParams.status = params.status;
  if (params.priority) cleanParams.priority = params.priority;
  if (params.assignee) cleanParams.assignee = params.assignee;
  if (params.page) cleanParams.page = params.page;
  if (params.limit) cleanParams.limit = params.limit;

  const response = await api.get(`/projects/${projectId}/tasks`, { params: cleanParams });
  return {
    tasks: response.data.data.tasks,
    pagination: response.data.meta?.pagination || {
      page: 1,
      limit: 50,
      total: 0,
      totalPages: 1,
    },
  };
}

export async function createTask(projectId, payload) {
  const response = await api.post(`/projects/${projectId}/tasks`, payload);
  return response.data.data.task;
}

export async function getTaskById(taskId) {
  const response = await api.get(`/tasks/${taskId}`);
  return response.data.data.task;
}

export async function updateTask(taskId, payload) {
  const response = await api.patch(`/tasks/${taskId}`, payload);
  return response.data.data.task;
}

export async function updateTaskStatus(taskId, status) {
  const response = await api.patch(`/tasks/${taskId}/status`, { status });
  return response.data.data.task;
}

export async function assignTask(taskId, assignee) {
  const response = await api.patch(`/tasks/${taskId}/assign`, { assignee });
  return response.data.data.task;
}

export async function deleteTask(taskId) {
  await api.delete(`/tasks/${taskId}`);
}
