import { ArrowRight, Folders, ShieldCheck, User as UserIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import useAuth from '../hooks/useAuth';

export default function WorkspacePage() {
  const { user } = useAuth();

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-surface border border-border rounded-lg p-6 shadow-card">
          <div className="flex items-start gap-3.5">
            <div className="h-9 w-9 rounded-md bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-ink">Authenticated Workspace</h1>
              <p className="mt-1 text-sm text-ink-secondary">
                Your session is verified against the DevTrack API. Manage your projects and team collaborations below.
              </p>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-border grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <span className="text-xs text-ink-secondary block">Name</span>
              <span className="font-medium text-ink inline-flex items-center gap-1.5 mt-0.5">
                <UserIcon className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                {user?.name}
              </span>
            </div>
            <div>
              <span className="text-xs text-ink-secondary block">Email</span>
              <span className="font-medium text-ink mt-0.5 block">{user?.email}</span>
            </div>
            <div>
              <span className="text-xs text-ink-secondary block">Role</span>
              <span className="inline-block mt-0.5 rounded bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary capitalize">
                {user?.role || 'user'}
              </span>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-ink-secondary">
              <Folders className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>View project delivery analytics, tasks, and issues across your workspace.</span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-canvas transition-colors shrink-0"
              >
                <span>Open Dashboard</span>
              </Link>
              <Link
                to="/projects"
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors shrink-0"
              >
                <span>Go to Projects</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
