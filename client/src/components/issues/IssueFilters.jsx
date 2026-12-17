import { Search, X } from 'lucide-react';
import {
  ISSUE_SEVERITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
  ISSUE_TYPE_OPTIONS,
} from './issueMeta';

export default function IssueFilters({
  search,
  type,
  severity,
  status,
  onSearchChange,
  onTypeChange,
  onSeverityChange,
  onStatusChange,
  onReset,
}) {
  const hasFilters = Boolean(search || type || severity || status);

  return (
    <div className="bg-surface border border-border rounded-lg p-3.5 shadow-card flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
      <div className="relative flex-1">
        <Search
          className="h-4 w-4 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search issues"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search issues by title..."
          className="w-full rounded-md border border-border bg-canvas pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-secondary/70 focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Filter issues by type"
          value={type}
          onChange={(e) => onTypeChange(e.target.value)}
          className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All types</option>
          {ISSUE_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter issues by severity"
          value={severity}
          onChange={(e) => onSeverityChange(e.target.value)}
          className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All severities</option>
          {ISSUE_SEVERITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter issues by status"
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
          className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All statuses</option>
          {ISSUE_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-2 text-xs font-medium text-ink-secondary hover:text-ink hover:bg-canvas transition-colors"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}
      </div>
    </div>
  );
}
