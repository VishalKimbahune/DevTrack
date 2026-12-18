import api from './api';

export async function listAccessibleDocuments(params = {}) {
  const response = await api.get('/documents', { params });
  return {
    documents: response.data.data.documents || [],
    pagination: response.data.meta?.pagination || {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
    },
  };
}

export async function listProjectDocuments(projectId, params = {}) {
  const response = await api.get(`/projects/${projectId}/documents`, { params });
  return {
    documents: response.data.data.documents || [],
    pagination: response.data.meta?.pagination || {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
    },
  };
}

export async function uploadDocument(projectId, formData) {
  const response = await api.post(`/projects/${projectId}/documents`, formData, {
    headers: { 'Content-Type': undefined },
  });
  return response.data.data.document;
}

export async function getDocumentById(id) {
  const response = await api.get(`/documents/${id}`);
  return response.data.data.document;
}

export async function fetchDocumentBlob(id, inline = false) {
  const response = await api.get(`/documents/${id}/download`, {
    params: inline ? { inline: 'true' } : undefined,
    responseType: 'blob',
  });
  return response.data;
}

export async function deleteDocument(id) {
  await api.delete(`/documents/${id}`);
}
