import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Bell, Check, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { formatProjectDate } from '../components/projects/projectMeta';
import { getApiErrorMessage } from '../services/authService';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadNotifications = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const result = await listNotifications({ unreadOnly, limit: 30 });
      setNotifications(result.notifications || []);
      setUnreadCount(result.unreadCount || 0);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to load notifications.'));
    } finally {
      setIsLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  async function handleMarkRead(id) {
    try {
      await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to update notification.'));
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to mark notifications as read.'));
    }
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Notification Center
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              {unreadCount} unread notifications across your assigned work.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setUnreadOnly((prev) => !prev)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                unreadOnly
                  ? 'border-primary bg-primary-soft text-primary'
                  : 'border-border bg-surface text-ink'
              }`}
            >
              {unreadOnly ? 'Showing Unread' : 'Filter Unread'}
            </button>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-1.5 text-xs font-medium text-white hover:bg-primary-hover"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mark all read</span>
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <div className="flex items-center gap-2 text-sm text-ink-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              <span>Loading notifications...</span>
            </div>
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-5 text-sm text-red-700 flex items-center gap-2"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : notifications.length === 0 ? (
          <div className="bg-surface border border-border rounded-lg p-10 text-center shadow-card">
            <Bell className="h-6 w-6 text-ink-secondary mx-auto" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-ink">All caught up</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {unreadOnly ? 'No unread notifications.' : 'No notifications received yet.'}
            </p>
          </div>
        ) : (
          <ul className="bg-surface border border-border rounded-lg divide-y divide-border shadow-card">
            {notifications.map((notif) => (
              <li
                key={notif.id}
                className={`p-4 flex items-start justify-between gap-4 ${
                  notif.isRead ? 'bg-surface' : 'bg-primary-soft/35'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{notif.title}</span>
                    {!notif.isRead && (
                      <span className="rounded bg-accent/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-ink-secondary">{notif.message}</p>
                  <div className="text-xs text-ink-secondary flex items-center gap-3 pt-1">
                    <span>{formatProjectDate(notif.createdAt)}</span>
                    {notif.link && (
                      <Link to={notif.link} className="text-primary font-medium hover:underline">
                        Open resource
                      </Link>
                    )}
                  </div>
                </div>

                {!notif.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(notif.id)}
                    className="rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-canvas shrink-0"
                  >
                    Mark as read
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
