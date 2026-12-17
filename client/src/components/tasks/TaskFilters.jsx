import { Search, X } from 'lucide-react';
import {
  getProjectParticipants,
  TASK_PRIORITY_OPTIONS,
  TASK_STATUS_COLUMNS,
} from './taskMeta';

export default function TaskFilters({
  project,
  search,
  status,
  priority,
  assignee,
  onSearchChange,
  onStatusChange,
  onPriorityChange,
  onAssigneeChange,
  onReset,
}) {
  const participants = getProjectParticipants(project);
  const hasFilters = Boolean(search || status || priority || assignee);

  return (
    <div className="bg-surface border border-border rounded-lg p-3.5 shadow-card flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
      <div className="relative flex-1">
        <Search
          className="h-4 w-4 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search tasks"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search tasks by title..."
          className="w-full rounded-md border border-border bg-canvas pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-secondary/70 focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Filter tasks by status"
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
          className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All statuses</option>
          {TASK_STATUS_COLUMNS.map((col) => (
            <option key={col.value} value={col.value}>
              {col.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter tasks by priority"
          value={priority}
          onChange={(e) => onPriorityChange(e.target.value)}
          className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All priorities</option>
          {TASK_PRIORITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter tasks by assignee"
          value={assignee}
          onChange={(e) => onAssigneeChange(e.target.value)}
          className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All assignees</option>
          <option value="unassigned">Unassigned</option>
          {participants.map((member) => {
            const memberId = member.id || member._id;
            return (
              <option key={memberId} value={memberId}>
                {member.name}
              </option>
            );
          })}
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
