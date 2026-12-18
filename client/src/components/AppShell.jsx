import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Bug,
  Building2,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Flag,
  FolderKanban,
  Folders,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  TriangleAlert,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import useTheme from '../hooks/useTheme';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';
import { searchWorkspace } from '../services/searchService';
import { Avatar, Dropdown } from './ui';

const SIDEBAR_STORAGE_KEY = 'devtrack_sidebar_collapsed';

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
  settings: 'Settings',
};

const SEARCH_SECTIONS = [
  {
    key: 'projects',
    label: 'Projects',
    getLabel: (item) => item.name,
    getMeta: (item) => item.status,
    getTo: (item) => `/projects/${item.id}`,
  },
  {
    key: 'tasks',
    label: 'Tasks',
    getLabel: (item) => item.title,
    getMeta: (item) => `${item.projectName || 'Project'} · ${item.status}`,
    getTo: (item) => (item.projectId ? `/projects/${item.projectId}/tasks` : '/tasks'),
  },
  {
    key: 'issues',
    label: 'Issues',
    getLabel: (item) => item.title,
    getMeta: (item) => `${item.severity} · ${item.status}`,
    getTo: (item) => `/issues/${item.id}`,
  },
  {
    key: 'employees',
    label: 'Employees',
    getLabel: (item) => item.name,
    getMeta: (item) => item.designation || item.employeeId || item.email,
    getTo: (item) => `/employees/${item.id}`,
  },
  {
    key: 'milestones',
    label: 'Milestones',
    getLabel: (item) => item.name,
    getMeta: (item) => `${item.project?.name || 'Project'} · ${item.status}`,
    getTo: (item) => `/milestones/${item.id}`,
  },
  {
    key: 'risks',
    label: 'Risks & Blockers',
    getLabel: (item) => item.title,
    getMeta: (item) => `${item.type} · ${item.severity}`,
    getTo: (item) => `/risks/${item.id}`,
  },
  {
    key: 'documents',
    label: 'Documents',
    getLabel: (item) => item.name || item.originalFilename,
    getMeta: (item) => `${item.project?.name || 'Project'} · ${item.category}`,
    getTo: (item) =>
      item.project?.id ? `/projects/${item.project.id}/documents` : '/documents',
  },
];

function BrandMark() {
  return (
    <div className="h-8 w-8 rounded-[10px] bg-white text-[#030712] flex items-center justify-center shrink-0 shadow-xs">
      <FolderKanban className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
    </div>
  );
}

export default function AppShell({ children }) {
  const { user, isManager, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const [globalSearch, setGlobalSearch] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchContainerRef = useRef(null);
  const searchInputRef = useRef(null);

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifContainerRef = useRef(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(isCollapsed));
    } catch {
      // Ignore storage errors
    }
  }, [isCollapsed]);

  useEffect(() => {
    setIsMobileOpen(false);
  }, [location.pathname]);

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
      { to: '/settings', label: 'Settings', icon: Settings, end: false },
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
      const result = await listNotifications({ limit: 6 });
      if (result) {
        setNotifications(result.notifications || []);
        setUnreadCount(result.unreadCount || 0);
      }
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, location.pathname]);

  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === 'Escape') {
        setIsSearchOpen(false);
        setIsNotifOpen(false);
        setIsMobileOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!isSearchOpen) return undefined;
    function handleOutside(event) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) {
        setIsSearchOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isSearchOpen]);

  useEffect(() => {
    if (!isNotifOpen) return undefined;
    function handleOutside(event) {
      if (notifContainerRef.current && !notifContainerRef.current.contains(event.target)) {
        setIsNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isNotifOpen]);

  useEffect(() => {
    const trimmed = globalSearch.trim();
    if (trimmed.length < 2) {
      setSearchResults(null);
      setIsSearching(false);
      return undefined;
    }

    let cancelled = false;
    setIsSearching(true);
    setIsSearchOpen(true);

    const timer = window.setTimeout(async () => {
      try {
        const result = await searchWorkspace(trimmed);
        if (!cancelled) {
          setSearchResults(result);
        }
      } catch {
        if (!cancelled) {
          setSearchResults(null);
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [globalSearch]);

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

    if (searchResults) {
      for (const section of SEARCH_SECTIONS) {
        const first = searchResults[section.key]?.[0];
        if (first) {
          navigate(section.getTo(first));
          setGlobalSearch('');
          setIsSearchOpen(false);
          return;
        }
      }
    }

    navigate(`/employees?search=${encodeURIComponent(query)}`);
    setGlobalSearch('');
    setIsSearchOpen(false);
  }

  const breadcrumbs = useMemo(() => {
    const segments = location.pathname.split('/').filter(Boolean);
    if (segments.length === 0) {
      return [{ label: isManager ? 'Overview' : 'My Overview', to: '/' }];
    }
    let acc = '';
    return segments.map((seg) => {
      acc += `/${seg}`;
      return {
        label: ROUTE_LABELS[seg] || 'Details',
        to: ROUTE_LABELS[seg] ? acc : null,
      };
    });
  }, [location.pathname, isManager]);

  const totalSearchMatches = useMemo(() => {
    if (!searchResults) return 0;
    return SEARCH_SECTIONS.reduce(
      (sum, section) => sum + (searchResults[section.key]?.length || 0),
      0
    );
  }, [searchResults]);

  function renderNavLinks(onItemClick, compact = false) {
    return (
      <nav aria-label="Primary navigation" className="mt-2 space-y-5">
        {navSections.map((section) => (
          <div key={section.title}>
            {!compact && (
              <p className="px-2.5 mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-nav-muted/80">
                {section.title}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onItemClick}
                  title={compact ? label : undefined}
                  aria-label={compact ? label : undefined}
                  className={({ isActive }) =>
                    `relative flex items-center ${
                      compact ? 'justify-center px-2' : 'gap-2.5 px-2.5'
                    } rounded-lg py-2 text-[13.5px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      isActive
                        ? 'bg-nav-active text-white'
                        : 'text-nav-text/75 hover:text-white hover:bg-nav-hover'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-primary"
                        />
                      )}
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-nav-muted'
                        }`}
                        strokeWidth={isActive ? 2 : 1.75}
                        aria-hidden="true"
                      />
                      {!compact && <span className="truncate">{label}</span>}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
    );
  }

  function renderSidebarFooter(compact = false) {
    return (
      <div className="mt-3 pt-3 border-t border-nav-border shrink-0 space-y-2">
        {!compact && user && (
          <Link
            to={user.id ? `/employees/${user.id}` : '/settings'}
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-nav-hover transition-colors duration-150"
          >
            <div className="h-8 w-8 rounded-lg bg-white/10 border border-white/10 text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
              {(user.name || 'DT')
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0].toUpperCase())
                .join('')}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-white truncate leading-tight">
                {user.name}
              </p>
              <p className="text-[11px] text-nav-muted truncate mt-0.5">
                {user.role || 'EMPLOYEE'}
              </p>
            </div>
          </Link>
        )}

        <button
          type="button"
          onClick={logout}
          title={compact ? 'Sign out' : undefined}
          aria-label={compact ? 'Sign out' : undefined}
          className="w-full h-8 inline-flex items-center justify-center gap-2 rounded-lg border border-nav-border bg-nav-hover/60 px-3 text-[12.5px] font-medium text-nav-text/90 hover:bg-nav-active hover:text-white transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0 text-nav-muted" aria-hidden="true" />
          {!compact && <span>Sign out</span>}
        </button>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-x-hidden overflow-y-hidden bg-canvas text-ink flex">
      {/* Desktop Deep Navy Sidebar (#0B0A1F) */}
      <aside
        className={`h-full overflow-hidden bg-nav text-nav-text border-r border-nav-border hidden md:flex flex-col shrink-0 transition-[width,padding] duration-150 ${
          isCollapsed ? 'w-[68px] p-2.5' : 'w-60 p-3.5'
        }`}
      >
        <div
          className={`flex items-center ${
            isCollapsed ? 'justify-center flex-col gap-2' : 'justify-between gap-2'
          } px-1 py-1 shrink-0`}
        >
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <BrandMark />
            {!isCollapsed && (
              <div className="min-w-0">
                <span className="text-[16px] font-semibold tracking-[-0.02em] text-white block leading-tight">
                  DevTrack<span className="text-primary">.</span>
                </span>
                <span className="text-[10.5px] text-nav-muted block leading-tight mt-0.5">
                  Operations Suite
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-md p-1.5 text-nav-muted hover:text-white hover:bg-nav-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none mt-2 border-t border-nav-border/60 pt-2">
          {renderNavLinks(undefined, isCollapsed)}
        </div>

        {renderSidebarFooter(isCollapsed)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-[#030712]/55 dark:bg-black/75"
            onClick={() => setIsMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[272px] max-w-[85vw] h-full overflow-hidden bg-nav text-nav-text p-4 flex flex-col z-10 border-r border-nav-border shadow-elevated">
            <div className="flex items-center justify-between px-1 py-1 shrink-0">
              <Link
                to="/"
                onClick={() => setIsMobileOpen(false)}
                className="flex items-center gap-2.5 min-w-0"
              >
                <BrandMark />
                <div className="min-w-0">
                  <span className="text-[16px] font-semibold tracking-[-0.02em] text-white block leading-tight">
                    DevTrack<span className="text-primary">.</span>
                  </span>
                  <span className="text-[10.5px] text-nav-muted block leading-tight mt-0.5">
                    Operations Suite
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-nav-muted hover:text-white hover:bg-nav-hover transition-colors duration-150"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none mt-2 border-t border-nav-border/60 pt-2">
              {renderNavLinks(() => setIsMobileOpen(false), false)}
            </div>

            {renderSidebarFooter(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <header className="h-14 shrink-0 border-b border-border bg-surface px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden h-9 w-9 rounded-lg border border-border bg-surface shadow-xs inline-flex items-center justify-center text-ink hover:bg-hover transition-colors duration-150"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-[13px] text-ink-secondary truncate"
            >
              <Link
                to="/"
                className="font-medium text-ink-secondary hover:text-ink transition-colors duration-150 hidden sm:inline"
              >
                DevTrack
              </Link>
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5 min-w-0">
                    <ChevronRight
                      className="h-3.5 w-3.5 text-ink-muted shrink-0 hidden sm:inline"
                      aria-hidden="true"
                    />
                    {!isLast && crumb.to ? (
                      <Link
                        to={crumb.to}
                        className="text-ink-secondary hover:text-ink transition-colors duration-150 truncate"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span
                        className={
                          isLast ? 'font-semibold text-ink truncate' : 'text-ink-secondary truncate'
                        }
                      >
                        {crumb.label}
                      </span>
                    )}
                  </span>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Global Search */}
            <div ref={searchContainerRef} className="hidden md:block relative w-60 lg:w-80">
              <form onSubmit={handleGlobalSearch} className="relative">
                <Search
                  className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  aria-label="Global search"
                  aria-expanded={isSearchOpen && globalSearch.trim().length >= 2}
                  value={globalSearch}
                  onFocus={() => {
                    if (globalSearch.trim().length >= 2) setIsSearchOpen(true);
                  }}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search projects, tasks, people..."
                  className="w-full h-9 rounded-lg border border-border bg-canvas pl-9 pr-12 text-[13.5px] text-ink shadow-xs placeholder:text-ink-muted transition-[border-color,box-shadow,background-color] duration-150 focus:border-border-strong focus:bg-surface focus:outline-none focus:ring-[3px] focus:ring-focus/35"
                />
                <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 hidden lg:inline-flex items-center rounded-md border border-border bg-surface px-1.5 py-0.5 text-[10.5px] font-medium text-ink-muted">
                  ⌘K
                </kbd>
              </form>

              {isSearchOpen && globalSearch.trim().length >= 2 && (
                <div
                  role="region"
                  aria-label="Global search results"
                  className="absolute right-0 mt-2 w-96 max-w-[90vw] bg-surface border border-border rounded-lg shadow-elevated z-50 max-h-96 overflow-y-auto"
                >
                  {isSearching ? (
                    <div className="p-4 flex items-center gap-2 text-xs text-ink-secondary">
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin text-primary-ink"
                        aria-hidden="true"
                      />
                      <span>Searching workspace...</span>
                    </div>
                  ) : totalSearchMatches === 0 ? (
                    <p className="p-4 text-xs text-ink-secondary text-center">
                      No matching items found for &ldquo;{globalSearch.trim()}&rdquo;.
                    </p>
                  ) : (
                    <div className="divide-y divide-border">
                      {SEARCH_SECTIONS.map((section) => {
                        const items = searchResults?.[section.key] || [];
                        if (items.length === 0) return null;
                        return (
                          <div key={section.key} className="p-2">
                            <p className="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                              {section.label}
                            </p>
                            <ul className="space-y-0.5">
                              {items.map((item) => (
                                <li key={item.id || item._id}>
                                  <Link
                                    to={section.getTo(item)}
                                    onClick={() => {
                                      setIsSearchOpen(false);
                                      setGlobalSearch('');
                                    }}
                                    className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-[13px] hover:bg-hover transition-colors duration-150"
                                  >
                                    <span className="font-medium text-ink truncate">
                                      {section.getLabel(item)}
                                    </span>
                                    <span className="text-[11px] text-ink-secondary capitalize shrink-0">
                                      {section.getMeta(item)}
                                    </span>
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className="h-9 w-9 rounded-lg border border-border bg-surface shadow-xs inline-flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-warning" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {/* Notifications Bell */}
            <div ref={notifContainerRef} className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={isNotifOpen}
                onClick={() => setIsNotifOpen((prev) => !prev)}
                className="relative h-9 w-9 rounded-lg border border-border bg-surface shadow-xs inline-flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[1.05rem] h-[1.05rem] rounded-md bg-primary px-1 text-[10px] font-semibold text-white flex items-center justify-center shadow-xs">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {isNotifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-surface border border-border rounded-lg shadow-elevated z-40">
                  <div className="px-4 py-2.5 border-b border-border flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary-ink hover:underline"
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
                          className={`px-4 py-2.5 text-xs transition-colors duration-150 ${
                            notif.isRead ? 'bg-surface' : 'bg-primary-soft/60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={notif.link || '/notifications'}
                              onClick={() => {
                                if (!notif.isRead) handleMarkRead(notif.id);
                                setIsNotifOpen(false);
                              }}
                              className="font-medium text-ink hover:text-primary-ink"
                            >
                              {notif.title}
                            </Link>
                            {!notif.isRead && (
                              <button
                                type="button"
                                onClick={() => handleMarkRead(notif.id)}
                                className="text-[10.5px] font-medium text-primary-ink hover:underline shrink-0"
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
                      className="text-xs font-medium text-primary-ink hover:underline"
                    >
                      Open Notification Center
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <Dropdown
              widthClass="w-56"
              trigger={
                <button
                  type="button"
                  aria-label="Account menu"
                  className="flex items-center gap-2 pl-2.5 border-l border-border rounded-lg py-1 pr-1.5 hover:bg-hover transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <Avatar name={user?.name} src={user?.profileImageUrl} size="sm" />
                  <div className="hidden sm:block text-left leading-tight">
                    <p className="text-[13px] font-semibold text-ink">{user?.name}</p>
                    <p className="text-[11px] text-ink-secondary">
                      {user?.role || 'EMPLOYEE'} {user?.employeeId ? `· ${user.employeeId}` : ''}
                    </p>
                  </div>
                  <ChevronDown
                    className="h-3.5 w-3.5 text-ink-muted hidden sm:block"
                    aria-hidden="true"
                  />
                </button>
              }
            >
              {({ close }) => (
                <div className="py-1.5 text-[13px]">
                  <div className="px-3 py-2 border-b border-border">
                    <p className="font-semibold text-ink truncate">{user?.name}</p>
                    <p className="text-[11.5px] text-ink-secondary truncate">{user?.email}</p>
                  </div>
                  {user?.id && (
                    <Link
                      to={`/employees/${user.id}`}
                      onClick={close}
                      className="flex items-center gap-2 px-3 py-2 text-ink hover:bg-hover transition-colors duration-150"
                    >
                      <UserIcon className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                      <span>My Profile</span>
                    </Link>
                  )}
                  <Link
                    to="/settings"
                    onClick={close}
                    className="flex items-center gap-2 px-3 py-2 text-ink hover:bg-hover transition-colors duration-150"
                  >
                    <Settings className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    <span>Settings</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      toggleTheme();
                      close();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-ink hover:bg-hover text-left transition-colors duration-150"
                  >
                    {theme === 'dark' ? (
                      <Sun className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                    ) : (
                      <Moon className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    )}
                    <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
                  </button>
                  <div className="mt-1 pt-1 border-t border-border">
                    <button
                      type="button"
                      onClick={() => {
                        close();
                        logout();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-danger hover:bg-danger-soft/60 text-left transition-colors duration-150"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </Dropdown>
          </div>
        </header>

        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-6 lg:px-7 lg:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
