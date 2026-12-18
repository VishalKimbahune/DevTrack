import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { formatProjectDate } from '../components/projects/projectMeta';
import { Badge, Button, EmptyState, ErrorState, PageHeader, TableSkeleton } from '../components/ui';
import { getApiErrorMessage } from '../services/authService';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';

function getDateGroupLabel(dateValue) {
  if (!dateValue) return 'Earlier';
  const target = new Date(dateValue);
  if (Number.isNaN(target.getTime())) return 'Earlier';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());

  if (startOfTarget.getTime() >= startOfToday.getTime()) return 'Today';
  if (startOfTarget.getTime() >= startOfYesterday.getTime()) return 'Yesterday';
  return 'Earlier';
}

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
      const result = await listNotifications({ unreadOnly, limit: 50 });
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

  const groupedNotifications = useMemo(() => {
    const groups = { Today: [], Yesterday: [], Earlier: [] };
    for (const notif of notifications) {
      const label = getDateGroupLabel(notif.createdAt);
      groups[label].push(notif);
    }
    return ['Today', 'Yesterday', 'Earlier']
      .map((label) => ({ label, items: groups[label] }))
      .filter((g) => g.items.length > 0);
  }, [notifications]);

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-5">
        <PageHeader
          title="Notification Center"
          description={`${unreadCount} unread notifications across your assigned work.`}
          actions={
            <>
              <Button
                variant={unreadOnly ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setUnreadOnly((prev) => !prev)}
              >
                {unreadOnly ? 'Showing Unread' : 'Filter Unread'}
              </Button>

              {unreadCount > 0 && (
                <Button size="sm" onClick={handleMarkAllRead}>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mark all read</span>
                </Button>
              )}
            </>
          }
        />

        {isLoading ? (
          <TableSkeleton rows={5} columns={3} />
        ) : errorMessage ? (
          <ErrorState message={errorMessage} onRetry={loadNotifications} />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="All caught up"
            description={
              unreadOnly ? 'No unread notifications.' : 'No notifications received yet.'
            }
          />
        ) : (
          <div className="space-y-5">
            {groupedNotifications.map((group) => (
              <section key={group.label} className="space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary px-1">
                  {group.label}
                </h2>
                <ul className="bg-surface border border-border rounded-lg divide-y divide-border shadow-card overflow-hidden">
                  {group.items.map((notif) => (
                    <li
                      key={notif.id}
                      className={`p-4 flex items-start justify-between gap-4 transition-colors ${
                        notif.isRead ? 'bg-surface' : 'bg-primary-soft/35'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-ink">{notif.title}</span>
                          {!notif.isRead && <Badge tone="warning">NEW</Badge>}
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
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleMarkRead(notif.id)}
                          className="shrink-0"
                        >
                          Mark as read
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
