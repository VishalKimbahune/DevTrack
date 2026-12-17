import { Bug, ChevronLeft, ChevronRight } from 'lucide-react';
import IssueCard from './IssueCard';

export default function IssueList({
  issues,
  pagination,
  onPageChange,
  onCreateClick,
  hasActiveFilters,
}) {
  if (issues.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-lg p-10 text-center shadow-card">
        <div className="mx-auto h-10 w-10 rounded-md bg-primary-soft text-primary flex items-center justify-center">
          <Bug className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-ink">
          {hasActiveFilters ? 'No matching issues' : 'No issues reported'}
        </h3>
        <p className="mt-1 text-sm text-ink-secondary max-w-sm mx-auto">
          {hasActiveFilters
            ? 'Try adjusting your search or filter criteria.'
            : 'Report bugs, feature requests, or technical improvements for this project.'}
        </p>
        {!hasActiveFilters && onCreateClick && (
          <button
            type="button"
            onClick={onCreateClick}
            className="mt-5 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            Report Issue
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {issues.map((issue) => (
          <IssueCard key={issue.id} issue={issue} />
        ))}
      </div>

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between bg-surface border border-border rounded-lg px-4 py-3 text-sm shadow-card">
          <span className="text-ink-secondary">
            Page <strong className="font-medium text-ink">{pagination.page}</strong> of{' '}
            <strong className="font-medium text-ink">{pagination.totalPages}</strong> (
            {pagination.total} issues)
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange(pagination.page + 1)}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
