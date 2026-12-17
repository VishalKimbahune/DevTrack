import { BarChart3, Bug, CheckSquare, FolderKanban, Folders, LayoutGrid, LogOut } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import useAuth from '../hooks/useAuth';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3, end: false },
  { to: '/projects', label: 'Projects', icon: Folders, end: false },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare, end: false },
  { to: '/issues', label: 'Issues', icon: Bug, end: false },
];

export default function AppShell({ children }) {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      <aside className="w-64 bg-sidebar border-r border-border p-5 hidden md:flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="h-8 w-8 rounded-md bg-primary text-white flex items-center justify-center">
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-base font-semibold tracking-tight text-ink">DevTrack</span>
          </div>

          <p className="mt-6 px-2 text-xs font-medium uppercase tracking-wider text-ink-secondary">
            Workspace
          </p>

          <nav aria-label="Primary navigation" className="mt-2 space-y-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-surface border border-border text-ink shadow-card'
                      : 'text-ink-secondary hover:text-ink hover:bg-surface/60'
                  }`
                }
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-canvas transition-colors"
        >
          <LogOut className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="border-b border-border bg-surface px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-4 md:hidden">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-md bg-primary text-white flex items-center justify-center">
                <FolderKanban className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="text-sm font-semibold text-ink">DevTrack</span>
            </div>

            <nav className="flex items-center gap-2 text-xs font-medium">
              {NAV_ITEMS.map(({ to, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `rounded px-2 py-1 ${
                      isActive ? 'bg-primary-soft text-primary' : 'text-ink-secondary'
                    }`
                  }
                >
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden md:block" />

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-ink">{user?.name}</p>
              <p className="text-xs text-ink-secondary">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="md:hidden inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
}
