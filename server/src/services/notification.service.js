const { Notification } = require('../models/Notification.model');
const AppError = require('../utils/AppError');

const SAFE_ACTOR_FIELDS = 'name email employeeId designation';

async function createNotification({
  recipientId,
  actorId = null,
  type,
  title,
  message,
  resourceType = 'project',
  resourceId = null,
  link = '',
  allowSelf = false,
  dedupeKey = null,
}) {
  if (!recipientId) return null;
  if (!allowSelf && actorId && String(recipientId) === String(actorId)) {
    return null;
  }

  return Notification.create({
    recipient: recipientId,
    actor: actorId,
    type,
    title,
    message,
    resourceType,
    resourceId,
    link,
    dedupeKey,
  });
}

async function createUniqueNotification(params) {
  if (!params?.recipientId || !params?.dedupeKey) {
    return createNotification(params);
  }
  const existing = await Notification.exists({
    recipient: params.recipientId,
    dedupeKey: params.dedupeKey,
  });
  if (existing) {
    return null;
  }
  return createNotification(params);
}

async function listMyNotifications(userId, { unreadOnly = false, page = 1, limit = 20 } = {}) {
  const filter = { recipient: userId };
  if (unreadOnly) {
    filter.isRead = false;
  }

  const skip = (page - 1) * limit;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('actor', SAFE_ACTOR_FIELDS),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: userId, isRead: false }),
  ]);

  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);

  return {
    notifications,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

async function markNotificationRead(notificationId, userId) {
  const notification = await Notification.findById(notificationId);
  if (!notification) {
    throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
  }

  if (notification.recipient.toString() !== userId) {
    throw new AppError('You cannot modify another user notification', 403, 'FORBIDDEN');
  }

  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
  }

  return notification.populate('actor', SAFE_ACTOR_FIELDS);
}

async function markAllNotificationsRead(userId) {
  const result = await Notification.updateMany(
    { recipient: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );

  return {
    modifiedCount: result.modifiedCount || 0,
  };
}

module.exports = {
  createNotification,
  createUniqueNotification,
  listMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
