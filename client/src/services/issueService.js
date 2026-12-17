import api from './api';

export async function listProjectIssues(projectId, params = {}) {
  const cleanParams = {};
  if (params.search) cleanParams.search = params.search;
  if (params.type) cleanParams.type = params.type;
  if (params.severity) cleanParams.severity = params.severity;
  if (params.status) cleanParams.status = params.status;
  if (params.assignee) cleanParams.assignee = params.assignee;
  if (params.page) cleanParams.page = params.page;
  if (params.limit) cleanParams.limit = params.limit;

  const response = await api.get(`/projects/${projectId}/issues`, { params: cleanParams });
  return {
    issues: response.data.data.issues,
    pagination: response.data.meta?.pagination || {
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 1,
    },
  };
}

export async function createIssue(projectId, payload) {
  const response = await api.post(`/projects/${projectId}/issues`, payload);
  return response.data.data.issue;
}

export async function getIssueById(issueId) {
  const response = await api.get(`/issues/${issueId}`);
  return response.data.data.issue;
}

export async function updateIssue(issueId, payload) {
  const response = await api.patch(`/issues/${issueId}`, payload);
  return response.data.data.issue;
}

export async function updateIssueStatus(issueId, status) {
  const response = await api.patch(`/issues/${issueId}/status`, { status });
  return response.data.data.issue;
}

export async function assignIssue(issueId, assignee) {
  const response = await api.patch(`/issues/${issueId}/assign`, { assignee });
  return response.data.data.issue;
}

export async function deleteIssue(issueId) {
  await api.delete(`/issues/${issueId}`);
}

export async function listIssueComments(issueId) {
  const response = await api.get(`/issues/${issueId}/comments`);
  return response.data.data.comments;
}

export async function addIssueComment(issueId, content) {
  const response = await api.post(`/issues/${issueId}/comments`, { content });
  return response.data.data.comment;
}
