import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Bug,
  Building2,
  Check,
  CheckSquare,
  ChevronRight,
  Clock,
  FileText,
  Flag,
  FolderKanban,
  Folders,
  LayoutGrid,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldAlert,
  TriangleAlert,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'DT';
}

const ROUTE_LABELS = {
  dashboard: 'Dashboard',
  projects: 'Projects',
  tasks: 'Tasks',
  issues: 'Issues',
  employees: 'Employees',
  teams: 'Teams & Departments',
  timesheets: 'Timesheets',
  milestones: 'Milestones',
  risks: 'Risks & Blockers',
  documents: 'Documents',
  notifications: 'Notifications',
  'audit-logs': 'Audit Logs',
};

export default function AppShell({ children }) {
  const { user, isManager, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const navSections = useMemo(() => {
    const workspaceItems = [
      { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
      { to: '/dashboard', label: 'Dashboard', icon: BarChart3, end: false },
      { to: '/projects', label: isManager ? 'Projects' : 'My Projects', icon: Folders, end: false },
      { to: '/tasks', label: isManager ? 'Tasks' : 'My Tasks', icon: CheckSquare, end: false },
      { to: '/issues', label: 'Issues', icon: Bug, end: false },
    ];

    const workforceItems = [
      { to: '/employees', label: isManager ? 'Employees' : 'Directory', icon: Users, end: false },
      { to: '/teams', label: 'Teams & Departments', icon: Building2, end: false },
      {
        to: '/timesheets',
        label: isManager ? 'Timesheets' : 'My Timesheets',
        icon: Clock,
        end: false,
      },
    ];

    const operationsItems = [
      { to: '/milestones', label: 'Milestones', icon: Flag, end: false },
      { to: '/risks', label: 'Risks & Blockers', icon: TriangleAlert, end: false },
      { to: '/documents', label: 'Documents', icon: FileText, end: false },
    ];

    const managementItems = [
      { to: '/notifications', label: 'Notifications', icon: Bell, end: false },
      ...(isManager
        ? [{ to: '/audit-logs', label: 'Audit Logs', icon: ShieldAlert, end: false }]
        : user?.id
          ? [{ to: `/employees/${user.id}`, label: 'My Profile', icon: UserIcon, end: true }]
          : []),
    ];

    return [
      { title: 'Workspace', items: workspaceItems },
      { title: 'Workforce', items: workforceItems },
      { title: 'Project Operations', items: operationsItems },
      { title: 'Management', items: managementItems },
    ];
  }, [isManager, user?.id]);

  const loadNotifications = useCallback(async () => {
    try {
      const result = await listNotifications({ limit: 5 });
      if (result) {
        setNotifications(result.notifications || []);
        setUnreadCount(result.unreadCount || 0);
      }
    } catch {
      // Non-blocking in navigation header
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, location.pathname]);

  async function handleMarkRead(notificationId) {
    try {
      await markNotificationRead(notificationId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore header action failure
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore header action failure
    }
  }

  function handleGlobalSearch(event) {
    event.preventDefault();
    const query = globalSearch.trim();
    if (!query) return;
    navigate(`/employees?search=${encodeURIComponent(query)}`);
    setGlobalSearch('');
  }

  const breadcrumbs = useMemo(() => {
    const segments = location.pathname.split('/').filter(Boolean);
    if (segments.length === 0) {
      return [isManager ? 'Overview' : 'My Overview'];
    }
    return segments.map((seg) => ROUTE_LABELS[seg] || 'Details');
  }, [location.pathname, isManager]);

  function renderNavLinks(onItemClick) {
    return (
      <nav aria-label="Primary navigation" className="mt-4 space-y-4">
        {navSections.map((section) => (
          <div key={section.title}>
            {!isCollapsed && (
              <p className="px-2 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#99A89F]">
                {section.title}
              </p>
            )}
            <div className="space-y-1">
              {section.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onItemClick}
                  title={isCollapsed ? label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#2C4437] text-white border border-white/15'
                        : 'text-[#C2CFC7] hover:text-white hover:bg-[#24372D]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!isCollapsed && <span className="truncate">{label}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
    );
  }

  return (
    <div className="h-screen overflow-hidden bg-canvas text-ink flex">
      {/* Desktop Collapsible Charcoal-Green Sidebar */}
      <aside
        className={`h-full overflow-hidden bg-[#1B2A22] text-[#E6ECE8] border-r border-[#2D4036] hidden md:flex flex-col shrink-0 transition-all duration-150 ${
          isCollapsed ? 'w-16 p-3' : 'w-64 p-4'
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-1 py-1 shrink-0">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-md bg-[#355C4A] text-white flex items-center justify-center shrink-0">
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <span className="text-base font-semibold tracking-tight text-white block leading-tight">
                  DevTrack
                </span>
                <span className="text-[11px] text-[#C2CFC7] block">Operations</span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded p-1 text-[#C2CFC7] hover:text-white hover:bg-[#24372D] transition-colors"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none mt-2">
          {renderNavLinks(undefined)}
        </div>

        <button
          type="button"
          onClick={logout}
          title={isCollapsed ? 'Sign out' : undefined}
          className="mt-3 shrink-0 inline-flex items-center justify-center gap-2 rounded-md border border-[#2D4036] bg-[#24372D] px-3 py-2 text-sm font-medium text-[#E6ECE8] hover:bg-[#2C4437] hover:text-white transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0 text-[#C2CFC7]" aria-hidden="true" />
          {!isCollapsed && <span>Sign out</span>}
        </button>
      </aside>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={() => setIsMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 h-full overflow-hidden bg-[#1B2A22] text-[#E6ECE8] p-4 flex flex-col z-10">
            <div className="flex items-center justify-between px-1 py-1 shrink-0">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-md bg-[#355C4A] text-white flex items-center justify-center">
                  <FolderKanban className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="text-base font-semibold text-white">DevTrack</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded p-1 text-[#C2CFC7] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none mt-2">
              {renderNavLinks(() => setIsMobileOpen(false))}
            </div>

            <button
              type="button"
              onClick={logout}
              className="mt-3 shrink-0 inline-flex items-center justify-center gap-2 rounded-md border border-[#2D4036] bg-[#24372D] px-3 py-2 text-sm font-medium text-white hover:bg-[#2C4437]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <header className="shrink-0 border-b border-border bg-surface px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden rounded-md border border-border p-1.5 text-ink hover:bg-canvas"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-ink-secondary truncate">
              <span className="font-medium text-ink hidden sm:inline">DevTrack</span>
              {breadcrumbs.map((crumb, idx) => (
                <span key={`${crumb}-${idx}`} className="inline-flex items-center gap-1.5">
                  <ChevronRight className="h-3.5 w-3.5 hidden sm:inline" aria-hidden="true" />
                  <span
                    className={
                      idx === breadcrumbs.length - 1 ? 'font-medium text-ink' : 'text-ink-secondary'
                    }
                  >
                    {crumb}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <form onSubmit={handleGlobalSearch} className="hidden lg:block relative w-64">
              <Search
                className="h-3.5 w-3.5 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Global search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Find employee by name or ID..."
                className="w-full rounded-md border border-border bg-canvas pl-8 pr-3 py-1.5 text-xs text-ink placeholder:text-ink-secondary/70 focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </form>

            {/* Notification Bell Center */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setIsNotifOpen((prev) => !prev)}
                className="relative rounded-md border border-border bg-surface p-2 text-ink-secondary hover:text-ink hover:bg-canvas transition-colors"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[1.1rem] h-[1.1rem] rounded-full bg-accent px-1 text-[10px] font-semibold text-white flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {isNotifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-surface border border-border rounded-lg shadow-card z-40">
                  <div className="px-4 py-2.5 border-b border-border flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                        <span>Mark all read</span>
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-ink-secondary">
                      No notifications yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border max-h-72 overflow-y-auto">
                      {notifications.map((notif) => (
                        <li
                          key={notif.id}
                          className={`px-4 py-2.5 text-xs ${
                            notif.isRead ? 'bg-surface' : 'bg-primary-soft/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={notif.link || '/notifications'}
                              onClick={() => {
                                if (!notif.isRead) handleMarkRead(notif.id);
                                setIsNotifOpen(false);
                              }}
                              className="font-medium text-ink hover:text-primary"
                            >
                              {notif.title}
                            </Link>
                            {!notif.isRead && (
                              <button
                                type="button"
                                onClick={() => handleMarkRead(notif.id)}
                                className="text-[10px] font-medium text-primary hover:underline shrink-0"
                              >
                                Read
                              </button>
                            )}
                          </div>
                          <p className="mt-0.5 text-ink-secondary line-clamp-2">{notif.message}</p>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="px-4 py-2 border-t border-border text-center">
                    <Link
                      to="/notifications"
                      onClick={() => setIsNotifOpen(false)}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Open Notification Center
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Pill */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-border">
              <div className="h-8 w-8 rounded-full bg-primary text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {getInitials(user?.name)}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-xs font-semibold text-ink">{user?.name}</p>
                <p className="text-[11px] text-ink-secondary">
                  {user?.role || 'EMPLOYEE'} {user?.employeeId ? `· ${user.employeeId}` : ''}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
}
