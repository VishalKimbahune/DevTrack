import { ArrowRight, BarChart3, Folders, ShieldCheck, User as UserIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { Badge, PageHeader } from '../components/ui';
import useAuth from '../hooks/useAuth';

export default function WorkspacePage() {
  const { user, isManager } = useAuth();

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-5">
        <PageHeader
          title="Authenticated Workspace"
          description={
            isManager
              ? 'Signed in with Manager operations permissions across projects, workforce, teams, and company analytics.'
              : 'Signed in as Employee with access to your assigned projects, tasks, issues, and team directory.'
          }
          badge={
            <Badge tone={isManager ? 'primary' : 'neutral'}>{user?.role || 'EMPLOYEE'}</Badge>
          }
          actions={
            <>
              <Link
                to="/dashboard"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 text-[13px] font-medium text-ink hover:bg-hover transition-colors shrink-0"
              >
                <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{isManager ? 'Open Analytics' : 'My Dashboard'}</span>
              </Link>
              <Link
                to="/projects"
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-[13px] font-medium text-white hover:bg-primary-hover transition-colors shrink-0"
              >
                <span>Go to Projects</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </>
          }
        />

        <div className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-5">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-md bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Active Session Identity</h2>
              <p className="mt-0.5 text-[13px] text-ink-secondary">
                Navigate to analytics, projects, or your workforce profile from the sidebar or quick links above.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-xs text-ink-secondary block">Name</span>
              <span className="font-medium text-ink inline-flex items-center gap-1.5 mt-0.5">
                <UserIcon className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                {user?.name}
              </span>
            </div>
            <div>
              <span className="text-xs text-ink-secondary block">Email</span>
              <span className="font-medium text-ink mt-0.5 block truncate">{user?.email}</span>
            </div>
            <div>
              <span className="text-xs text-ink-secondary block">Employee ID</span>
              <span className="font-mono text-[13px] font-medium text-ink mt-0.5 block">
                {user?.employeeId || 'Assigned'}
              </span>
            </div>
            <div>
              <span className="text-xs text-ink-secondary block">Workspace Access</span>
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-teal mt-0.5">
                <Folders className="h-3.5 w-3.5" aria-hidden="true" />
                Active
              </span>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
