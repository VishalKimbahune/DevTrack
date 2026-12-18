import { Link } from 'react-router-dom';
import { IssueSeverityBadge, IssueStatusBadge } from '../issues/issueMeta';

const SEVERITY_ROWS = [
  {
    key: 'critical',
    label: 'Critical',
    badgeClass: 'bg-danger-soft text-danger border-danger/25',
  },
  {
    key: 'high',
    label: 'High',
    badgeClass: 'bg-warning-soft text-warning border-warning/25',
  },
  {
    key: 'medium',
    label: 'Medium',
    badgeClass: 'bg-primary-soft text-primary border-primary/25',
  },
  {
    key: 'low',
    label: 'Low',
    badgeClass: 'bg-subtle text-ink-secondary border-border',
  },
];

export default function IssueSummary({
  issuesBySeverity,
  resolutionSummary,
  criticalAndHighIssues = [],
}) {
  return (
    <section className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">Issue Severity Summary</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            {resolutionSummary?.unresolved || 0} unresolved / {resolutionSummary?.resolved || 0}{' '}
            resolved
          </p>
        </div>
        <Link to="/issues" className="text-xs font-medium text-primary hover:underline">
          View all
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {SEVERITY_ROWS.map((row) => (
          <div key={row.key} className={`rounded-md border px-3 py-2 ${row.badgeClass}`}>
            <p className="text-[11px] font-medium">{row.label}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {issuesBySeverity?.[row.key] || 0}
            </p>
          </div>
        ))}
      </div>

      <div className="space-y-2.5 pt-2 border-t border-border">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
          Active Critical &amp; High Severity
        </h3>

        {criticalAndHighIssues.length === 0 ? (
          <p className="text-[13px] text-ink-secondary py-2">
            No open critical or high-severity issues.
          </p>
        ) : (
          <ul className="divide-y divide-border border border-border rounded-md">
            {criticalAndHighIssues.slice(0, 5).map((issue) => (
              <li key={issue.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to={`/issues/${issue.id}`}
                    className="text-[13px] font-medium text-ink hover:text-primary truncate block"
                  >
                    {issue.title}
                  </Link>
                  <p className="text-xs text-ink-secondary truncate">
                    {issue.project?.name || 'Project'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <IssueSeverityBadge severity={issue.severity} />
                  <IssueStatusBadge status={issue.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
