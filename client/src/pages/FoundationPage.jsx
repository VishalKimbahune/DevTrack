import { FolderKanban, ShieldCheck } from 'lucide-react';

export default function FoundationPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      <aside className="w-64 bg-sidebar border-r border-border p-5 hidden md:flex flex-col justify-between">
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
          <div className="mt-2 rounded-md bg-surface border border-border px-3 py-2 text-sm font-medium text-ink">
            Foundation Ready
          </div>
        </div>
        <p className="px-2 text-xs text-ink-secondary">v0.1.0</p>
      </aside>

      <main className="flex-1 p-6 md:p-10">
        <div className="max-w-3xl mx-auto">
          <div className="bg-surface border border-border rounded-lg p-6 shadow-card">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-md bg-primary-soft text-primary flex items-center justify-center">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-ink">DevTrack Development Foundation</h1>
                <p className="text-sm text-ink-secondary">
                  Client and server scaffolding is configured and ready for incremental feature milestones.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
