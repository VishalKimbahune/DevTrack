import { CheckCircle2, FolderKanban } from 'lucide-react';

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Left Enterprise Brand Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-[42%] bg-nav text-nav-text border-r border-nav-border p-10 flex-col justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-md bg-primary text-white flex items-center justify-center shadow-card">
            <FolderKanban className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className="text-lg font-semibold tracking-tight text-white block leading-tight">
              DevTrack
            </span>
            <span className="text-[11px] text-nav-muted block">Operations Suite</span>
          </div>
        </div>

        <div className="max-w-md space-y-5">
          <h2 className="text-2xl font-semibold tracking-tight text-white leading-snug">
            Unified engineering operations, delivery tracking, and workforce clarity.
          </h2>
          <ul className="space-y-3 text-sm text-nav-text/85">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-blue-400 mt-0.5 shrink-0" aria-hidden="true" />
              <span>Role-scoped project execution, Kanban boards, and issue triage</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-blue-400 mt-0.5 shrink-0" aria-hidden="true" />
              <span>Weekly timesheet tracking, milestone progress, and risk registers</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-blue-400 mt-0.5 shrink-0" aria-hidden="true" />
              <span>Executive delivery analytics and complete organizational audit logs</span>
            </li>
          </ul>
        </div>

        <p className="text-xs text-nav-muted">
          DevTrack Enterprise Operations &amp; Workforce Platform
        </p>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="flex-1 flex flex-col justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md mx-auto">
          <div className="flex lg:hidden items-center justify-center gap-2.5 mb-8">
            <div className="h-9 w-9 rounded-md bg-primary text-white flex items-center justify-center">
              <FolderKanban className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-xl font-semibold tracking-tight text-ink">DevTrack</span>
          </div>

          <div className="bg-surface border border-border rounded-lg p-6 sm:p-8 shadow-card">
            <div className="mb-6">
              <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
              <p className="mt-1 text-[13.5px] text-ink-secondary">{subtitle}</p>
            </div>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
