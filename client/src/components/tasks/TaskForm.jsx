import { useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import useAuth from '../../hooks/useAuth';
import { getApiErrorMessage } from '../../services/authService';
import { toDateInputValue } from '../projects/projectMeta';
import {
  getProjectParticipants,
  TASK_PRIORITY_OPTIONS,
  TASK_STATUS_COLUMNS,
} from './taskMeta';

export default function TaskForm({ project, initialTask = null, onSubmit, onClose }) {
  const { user, isManager } = useAuth();
  const isEditing = Boolean(initialTask);
  const participants = getProjectParticipants(project);
  const canEditAssignee = isManager || !isEditing;
  const selectableAssignees = isManager
    ? participants
    : participants.filter((member) => (member.id || member._id) === user?.id);

  const [title, setTitle] = useState(initialTask?.title || '');
  const [description, setDescription] = useState(initialTask?.description || '');
  const [status, setStatus] = useState(initialTask?.status || 'todo');
  const [priority, setPriority] = useState(initialTask?.priority || 'medium');
  const [assignee, setAssignee] = useState(
    initialTask?.assignee?.id || initialTask?.assignee?._id || ''
  );
  const [dueDate, setDueDate] = useState(toDateInputValue(initialTask?.dueDate));
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateForm() {
    const errors = {};
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      errors.title = 'Task title is required';
    } else if (trimmedTitle.length < 3) {
      errors.title = 'Task title must be at least 3 characters';
    } else if (trimmedTitle.length > 150) {
      errors.title = 'Task title must be at most 150 characters';
    }

    if (description.trim().length > 2000) {
      errors.description = 'Description must be at most 2000 characters';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError('');

    if (!validateForm()) {
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      dueDate: dueDate || null,
    };

    if (canEditAssignee) {
      payload.assignee = assignee || null;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      setSubmitError(getApiErrorMessage(error, 'Failed to save task. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-form-title"
    >
      <div className="w-full max-w-lg bg-surface border border-border rounded-lg shadow-card">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 id="task-form-title" className="text-base font-semibold text-ink">
            {isEditing ? 'Edit Task' : 'Create Task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task form"
            className="rounded-md p-1 text-ink-secondary hover:text-ink hover:bg-canvas transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <div>
            <label htmlFor="task-title" className="block text-sm font-medium text-ink mb-1.5">
              Task title
            </label>
            <input
              id="task-title"
              name="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Implement JWT refresh interceptor"
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <label htmlFor="task-description" className="block text-sm font-medium text-ink mb-1.5">
              Description
            </label>
            <textarea
              id="task-description"
              name="description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Acceptance criteria, technical notes, or links..."
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.description}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="task-status" className="block text-sm font-medium text-ink mb-1.5">
                Status
              </label>
              <select
                id="task-status"
                name="status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {TASK_STATUS_COLUMNS.map((col) => (
                  <option key={col.value} value={col.value}>
                    {col.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-priority" className="block text-sm font-medium text-ink mb-1.5">
                Priority
              </label>
              <select
                id="task-priority"
                name="priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {TASK_PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="task-assignee" className="block text-sm font-medium text-ink mb-1.5">
                Assignee
                {!isManager && (
                  <span className="ml-1 text-xs font-normal text-ink-secondary">
                    {isEditing ? '(Manager only)' : '(Self or unassigned)'}
                  </span>
                )}
              </label>
              <select
                id="task-assignee"
                name="assignee"
                value={assignee}
                disabled={!canEditAssignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
              >
                <option value="">Unassigned</option>
                {selectableAssignees.map((member) => {
                  const memberId = member.id || member._id;
                  return (
                    <option key={memberId} value={memberId}>
                      {isManager ? member.name : `Assign to me (${member.name})`}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label htmlFor="task-due-date" className="block text-sm font-medium text-ink mb-1.5">
                Due date
              </label>
              <input
                id="task-due-date"
                name="dueDate"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-canvas transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>
                {isSubmitting ? 'Saving...' : isEditing ? 'Save changes' : 'Create task'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
