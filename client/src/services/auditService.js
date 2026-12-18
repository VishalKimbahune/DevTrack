import api from './api';

export async function listAuditLogs(params = {}) {
  const cleanParams = {};
  if (params.entityType) cleanParams.entityType = params.entityType;
  if (params.action) cleanParams.action = params.action;
  if (params.page) cleanParams.page = params.page;
  if (params.limit) cleanParams.limit = params.limit;

  const response = await api.get('/audit-logs', { params: cleanParams });
  return {
    logs: response.data.data.logs,
    pagination: response.data.meta?.pagination || {
      page: 1,
      limit: 25,
      total: 0,
      totalPages: 1,
    },
  };
}
