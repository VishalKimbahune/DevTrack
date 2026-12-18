import { Check, Monitor, Moon, Shield, Sun, User as UserIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { Avatar, Badge, PageHeader } from '../components/ui';
import useAuth from '../hooks/useAuth';
import useTheme from '../hooks/useTheme';
import useToast from '../hooks/useToast';

export default function SettingsPage() {
  const { user, isManager } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  function handleSelectTheme(nextTheme) {
    setTheme(nextTheme);
    showToast({
      title: `${nextTheme === 'dark' ? 'Dark' : 'Light'} theme activated`,
      message: 'Your visual preference is saved for future sessions.',
      variant: 'success',
    });
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-5">
        <PageHeader
          title="Settings"
          description="Manage interface appearance, profile access, and workspace governance overview."
        />

        {/* Theme & Appearance */}
        <section className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-4">
          <div className="flex items-center gap-2">
            <Monitor className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-ink">Appearance</h2>
          </div>
          <p className="text-[13.5px] text-ink-secondary">
            Choose between DevTrack&apos;s crisp Slate Light workspace and Deep Graphite Dark mode.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <button
              type="button"
              onClick={() => handleSelectTheme('light')}
              aria-pressed={theme === 'light'}
              className={`rounded-lg border p-4 text-left transition-colors ${
                theme === 'light'
                  ? 'border-primary bg-primary-soft'
                  : 'border-border bg-subtle/40 hover:border-primary/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                  <Sun className="h-4 w-4 text-warning" aria-hidden="true" />
                  <span>Light Mode</span>
                </span>
                {theme === 'light' && (
                  <span className="h-5 w-5 rounded-full bg-primary text-white flex items-center justify-center">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-ink-secondary">
                Cool neutral slate canvas (#F3F5F7) with Deep Slate navigation and Precision Blue accents.
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleSelectTheme('dark')}
              aria-pressed={theme === 'dark'}
              className={`rounded-lg border p-4 text-left transition-colors ${
                theme === 'dark'
                  ? 'border-primary bg-primary-soft'
                  : 'border-border bg-subtle/40 hover:border-primary/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                  <Moon className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Dark Mode</span>
                </span>
                {theme === 'dark' && (
                  <span className="h-5 w-5 rounded-full bg-primary text-white flex items-center justify-center">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-ink-secondary">
                Deep graphite surfaces (#0F1419) with crisp contrast and restrained blue accents.
              </p>
            </button>
          </div>
        </section>

        {/* Account & Role Summary */}
        <section className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserIcon className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-[15px] font-semibold text-ink">Account &amp; Profile</h2>
            </div>
            {user?.id && (
              <Link
                to={`/employees/${user.id}`}
                className="text-xs font-medium text-primary hover:underline"
              >
                Open full profile
              </Link>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-border bg-subtle/40 p-4">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={user?.name} src={user?.profileImageUrl} size="lg" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink truncate">{user?.name}</p>
                <p className="text-xs text-ink-secondary truncate">{user?.email}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <Badge tone={isManager ? 'primary' : 'neutral'}>{user?.role || 'EMPLOYEE'}</Badge>
                  {user?.employeeId && <Badge tone="neutral">{user.employeeId}</Badge>}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Role Governance */}
        <section className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-ink">Workspace Access Policy</h2>
          </div>
          <p className="text-[13.5px] text-ink-secondary">
            {isManager
              ? 'You have Manager permissions: project lifecycle management, employee invitations, department/team administration, timesheet approvals, milestone authoring, and company-wide audit logs.'
              : 'You have Employee permissions: project participation, task execution, issue & risk reporting, document uploads within assigned projects, and personal timesheet tracking.'}
          </p>
          {isManager && (
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to="/employees"
                className="rounded-md border border-border bg-subtle/60 px-3 py-1.5 text-xs font-medium text-ink hover:border-primary/40"
              >
                Manage Employees
              </Link>
              <Link
                to="/teams"
                className="rounded-md border border-border bg-subtle/60 px-3 py-1.5 text-xs font-medium text-ink hover:border-primary/40"
              >
                Teams &amp; Departments
              </Link>
              <Link
                to="/audit-logs"
                className="rounded-md border border-border bg-subtle/60 px-3 py-1.5 text-xs font-medium text-ink hover:border-primary/40"
              >
                Audit Logs
              </Link>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
