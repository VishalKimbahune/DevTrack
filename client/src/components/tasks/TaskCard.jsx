import { Calendar, User as UserIcon } from 'lucide-react';
import { formatProjectDate } from '../projects/projectMeta';
import { TASK_STATUS_COLUMNS, TaskPriorityBadge } from './taskMeta';

export default function TaskCard({ task, onSelect, onStatusChange, isUpdating }) {
  function handleDragStart(event) {
    event.dataTransfer.setData('text/plain', task.id);
    event.dataTransfer.effectAllowed = 'move';
  }

  return (
    <article
      draggable={!isUpdating}
      onDragStart={handleDragStart}
      className="bg-surface border border-border rounded-md p-3.5 shadow-card hover:border-primary/40 transition-colors space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onSelect(task)}
          className="text-left text-sm font-medium text-ink hover:text-primary transition-colors line-clamp-2"
        >
          {task.title}
        </button>
        <TaskPriorityBadge priority={task.priority} />
      </div>

      <div className="flex items-center justify-between text-xs text-ink-secondary gap-2">
        <span className="inline-flex items-center gap-1 truncate">
          <UserIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{task.assignee?.name || 'Unassigned'}</span>
        </span>

        {task.dueDate && (
          <span className="inline-flex items-center gap-1 shrink-0">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{formatProjectDate(task.dueDate)}</span>
          </span>
        )}
      </div>

      <div className="pt-2 border-t border-border">
        <label htmlFor={`task-status-${task.id}`} className="sr-only">
          Move {task.title} status
        </label>
        <select
          id={`task-status-${task.id}`}
          aria-label={`Status for ${task.title}`}
          value={task.status}
          disabled={isUpdating}
          onChange={(e) => onStatusChange(task.id, e.target.value)}
          className="w-full rounded border border-border bg-canvas px-2 py-1 text-xs text-ink focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
        >
          {TASK_STATUS_COLUMNS.map((col) => (
            <option key={col.value} value={col.value}>
              {col.label}
            </option>
          ))}
        </select>
      </div>
    </article>
  );
}
