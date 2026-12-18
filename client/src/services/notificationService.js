import api from './api';

export async function listNotifications(params = {}) {
  const cleanParams = {};
  if (params.unreadOnly) cleanParams.unreadOnly = true;
  if (params.page) cleanParams.page = params.page;
  if (params.limit) cleanParams.limit = params.limit;

  const response = await api.get('/notifications', { params: cleanParams });
  return {
    notifications: response.data.data.notifications,
    unreadCount: response.data.data.unreadCount || 0,
    pagination: response.data.meta?.pagination || {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
    },
  };
}

export async function markNotificationRead(notificationId) {
  const response = await api.patch(`/notifications/${notificationId}/read`);
  return response.data.data.notification;
}

export async function markAllNotificationsRead() {
  const response = await api.patch('/notifications/read-all');
  return response.data.data;
}
