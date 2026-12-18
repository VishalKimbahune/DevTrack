import { CheckCircle2, FolderKanban, ShieldCheck, BarChart3, Clock } from 'lucide-react';

const CAPABILITIES = [
  {
    icon: CheckCircle2,
    title: 'Project execution & triage',
    copy: 'Kanban boards, milestones, bugs, and issue threads in one structured workspace.',
  },
  {
    icon: Clock,
    title: 'Workforce & timesheets',
    copy: 'Weekly time logs, manager approvals, departments, and capacity clarity.',
  },
  {
    icon: BarChart3,
    title: 'Analytics & audit trails',
    copy: 'Real-time portfolio metrics, risk registers, and role-scoped activity history.',
  },
];

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-surface text-ink flex flex-col lg:flex-row">
      {/* Left Signature Midnight Navy Brand Panel */}
      <aside
        aria-label="About DevTrack"
        className="relative hidden lg:flex lg:w-[44%] xl:w-[42%] bg-[#0B0A1F] text-white p-10 xl:p-12 flex-col justify-between overflow-hidden isolate"
      >
        {/* Subtle Keylight-inspired ambient atmospheric lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(255,170,72,0.22) 0%, rgba(255,120,40,0.08) 45%, transparent 72%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 h-[28rem] w-[28rem] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(59,79,216,0.34) 0%, rgba(70,120,255,0.12) 48%, transparent 74%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        {/* Brand mark */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="h-10 w-10 rounded-[12px] bg-white text-[#030712] flex items-center justify-center shadow-elevated shrink-0">
            <FolderKanban className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
          </div>
          <div>
            <span className="text-[20px] font-semibold tracking-[-0.025em] text-white block leading-none">
              DevTrack<span className="text-[#7E8DF5]">.</span>
            </span>
            <span className="text-[11px] text-white/50 block mt-1">
              Engineering Operations Suite
            </span>
          </div>
        </div>

        {/* Hero statement + capability cards */}
        <div className="relative z-10 max-w-md space-y-7 my-10">
          <div className="space-y-3">
            <h2 className="text-[32px] font-semibold tracking-[-0.032em] text-[#E5E6EE] leading-[1.15]">
              Ship clearly.
              <br />
              Deliver without friction.
            </h2>
            <p className="text-[15px] leading-6 text-white/55">
              One calm, role-scoped command center for projects, tasks, issues, timesheets, and
              workforce delivery.
            </p>
          </div>

          <div className="space-y-2.5">
            {CAPABILITIES.map(({ icon: Icon, title: capTitle, copy }) => (
              <div
                key={capTitle}
                className="flex items-start gap-3 rounded-xl border border-white/[0.09] bg-white/[0.035] p-3.5"
              >
                <div className="h-8 w-8 rounded-lg bg-[#3B4FD8]/20 border border-[#7E8DF5]/25 text-[#9AA8FF] flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-white/90 leading-snug">
                    {capTitle}
                  </p>
                  <p className="text-[12.5px] text-white/50 leading-relaxed mt-0.5">{copy}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom trust line */}
        <div className="relative z-10 flex items-center justify-between gap-4 text-[12px] text-white/45 border-t border-white/[0.08] pt-5">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#7E8DF5]" aria-hidden="true" />
            Role-based access &amp; JWT secured
          </span>
          <span>© {new Date().getFullYear()} DevTrack</span>
        </div>
      </aside>

      {/* Mobile Brand Header Band */}
      <div className="lg:hidden relative bg-[#0B0A1F] text-white px-5 py-6 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(59,79,216,0.38) 0%, transparent 72%)',
          }}
        />
        <div className="relative z-10 flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-[10px] bg-white text-[#030712] flex items-center justify-center shadow-xs">
            <FolderKanban className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
          </div>
          <div>
            <span className="text-[17px] font-semibold tracking-[-0.02em] text-white block leading-tight">
              DevTrack<span className="text-[#7E8DF5]">.</span>
            </span>
            <span className="text-[11px] text-white/55 block">Operations Suite</span>
          </div>
        </div>
      </div>

      {/* Right Crisp Paper Auth Panel */}
      <main className="flex-1 bg-surface flex flex-col justify-center px-5 py-10 sm:px-10 lg:px-12">
        <div className="w-full max-w-[404px] mx-auto">
          <div className="mb-7">
            <h1 className="text-[30px] leading-[1.2] font-semibold tracking-[-0.026em] text-ink">
              {title}
            </h1>
            <p className="mt-2 text-[15px] leading-6 text-ink-secondary">{subtitle}</p>
          </div>

          {children}
        </div>
      </main>
    </div>
  );
}
