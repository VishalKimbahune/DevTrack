import { FolderKanban } from 'lucide-react';

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-center px-4 py-10">
      <div className="w-full max-w-md mx-auto">
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <div className="h-9 w-9 rounded-md bg-primary text-white flex items-center justify-center">
            <FolderKanban className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="text-xl font-semibold tracking-tight text-ink">DevTrack</span>
        </div>

        <div className="bg-surface border border-border rounded-lg p-6 sm:p-8 shadow-card">
          <div className="mb-6">
            <h1 className="text-xl font-semibold text-ink">{title}</h1>
            <p className="mt-1 text-sm text-ink-secondary">{subtitle}</p>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
