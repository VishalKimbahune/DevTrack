import { useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import useAuth from '../../hooks/useAuth';
import { getApiErrorMessage } from '../../services/authService';
import { toDateInputValue } from '../projects/projectMeta';
import { getProjectParticipants } from '../tasks/taskMeta';
import {
  ISSUE_SEVERITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
  ISSUE_TYPE_OPTIONS,
} from './issueMeta';

export default function IssueForm({ project, initialIssue = null, onSubmit, onClose }) {
  const { isManager } = useAuth();
  const isEditing = Boolean(initialIssue);
  const participants = getProjectParticipants(project);

  const [title, setTitle] = useState(initialIssue?.title || '');
  const [description, setDescription] = useState(initialIssue?.description || '');
  const [type, setType] = useState(initialIssue?.type || 'bug');
  const [severity, setSeverity] = useState(initialIssue?.severity || 'medium');
  const [status, setStatus] = useState(initialIssue?.status || 'open');
  const [assignee, setAssignee] = useState(
    initialIssue?.assignee?.id || initialIssue?.assignee?._id || ''
  );
  const [dueDate, setDueDate] = useState(toDateInputValue(initialIssue?.dueDate));
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateForm() {
    const errors = {};
    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();

    if (!trimmedTitle) {
      errors.title = 'Issue title is required';
    } else if (trimmedTitle.length < 3) {
      errors.title = 'Issue title must be at least 3 characters';
    } else if (trimmedTitle.length > 150) {
      errors.title = 'Issue title must be at most 150 characters';
    }

    if (!trimmedDesc) {
      errors.description = 'Issue description is required';
    } else if (trimmedDesc.length > 3000) {
      errors.description = 'Description must be at most 3000 characters';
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
      type,
      severity,
      dueDate: dueDate || null,
    };
    if (isManager) {
      payload.status = status;
      payload.assignee = assignee || null;
    } else if (!isEditing || status !== initialIssue?.status) {
      payload.status = status;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      setSubmitError(getApiErrorMessage(error, 'Failed to save issue. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-form-title"
    >
      <div className="w-full max-w-lg bg-surface border border-border rounded-lg shadow-card max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 id="issue-form-title" className="text-base font-semibold text-ink">
            {isEditing ? 'Edit Issue' : 'Report New Issue'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close issue form"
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
            <label htmlFor="issue-title" className="block text-sm font-medium text-ink mb-1.5">
              Issue title
            </label>
            <input
              id="issue-title"
              name="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Token refresh fails on 401 retry"
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="issue-description"
              className="block text-sm font-medium text-ink mb-1.5"
            >
              Description
            </label>
            <textarea
              id="issue-description"
              name="description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Steps to reproduce, expected behavior, and actual outcome..."
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.description}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="issue-type" className="block text-sm font-medium text-ink mb-1.5">
                Type
              </label>
              <select
                id="issue-type"
                name="type"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {ISSUE_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="issue-severity"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Severity
              </label>
              <select
                id="issue-severity"
                name="severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {ISSUE_SEVERITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="issue-status" className="block text-sm font-medium text-ink mb-1.5">
                Status
              </label>
              <select
                id="issue-status"
                name="status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {ISSUE_STATUS_OPTIONS.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    disabled={
                      !isManager &&
                      ['resolved', 'closed'].includes(opt.value) &&
                      status !== opt.value
                    }
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="issue-assignee" className="block text-sm font-medium text-ink mb-1.5">
                Assignee
                {!isManager && (
                  <span className="ml-1 text-xs font-normal text-ink-secondary">(Manager only)</span>
                )}
              </label>
              <select
                id="issue-assignee"
                name="assignee"
                value={assignee}
                disabled={!isManager}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
              >
                <option value="">Unassigned</option>
                {participants.map((member) => {
                  const memberId = member.id || member._id;
                  return (
                    <option key={memberId} value={memberId}>
                      {member.name}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label htmlFor="issue-due-date" className="block text-sm font-medium text-ink mb-1.5">
                Due date
              </label>
              <input
                id="issue-due-date"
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
                {isSubmitting ? 'Saving...' : isEditing ? 'Save changes' : 'Submit issue'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
