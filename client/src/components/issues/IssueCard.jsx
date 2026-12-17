import { Calendar, User as UserIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatProjectDate } from '../projects/projectMeta';
import { IssueSeverityBadge, IssueStatusBadge, IssueTypeBadge } from './issueMeta';

export default function IssueCard({ issue }) {
  return (
    <Link
      to={`/issues/${issue.id}`}
      className="block bg-surface border border-border rounded-lg p-4 shadow-card hover:border-primary/40 transition-colors"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <IssueTypeBadge type={issue.type} />
            <IssueSeverityBadge severity={issue.severity} />
            <IssueStatusBadge status={issue.status} />
          </div>

          <h3 className="text-base font-semibold text-ink truncate">{issue.title}</h3>
          <p className="text-sm text-ink-secondary line-clamp-2">{issue.description}</p>
        </div>

        <div className="flex sm:flex-col items-start sm:items-end justify-between gap-1.5 text-xs text-ink-secondary shrink-0">
          <span className="inline-flex items-center gap-1">
            <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{issue.assignee?.name || 'Unassigned'}</span>
          </span>

          <span>Reported by {issue.reporter?.name || 'Unknown'}</span>

          {issue.dueDate && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Due {formatProjectDate(issue.dueDate)}</span>
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
