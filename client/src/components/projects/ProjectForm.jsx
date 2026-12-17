import { useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { getApiErrorMessage } from '../../services/authService';
import { PROJECT_STATUS_OPTIONS, toDateInputValue } from './projectMeta';

export default function ProjectForm({ initialProject = null, onSubmit, onClose }) {
  const isEditing = Boolean(initialProject);

  const [name, setName] = useState(initialProject?.name || '');
  const [description, setDescription] = useState(initialProject?.description || '');
  const [status, setStatus] = useState(initialProject?.status || 'planning');
  const [startDate, setStartDate] = useState(toDateInputValue(initialProject?.startDate));
  const [dueDate, setDueDate] = useState(toDateInputValue(initialProject?.dueDate));
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateForm() {
    const errors = {};
    const trimmedName = name.trim();

    if (!trimmedName) {
      errors.name = 'Project name is required';
    } else if (trimmedName.length < 3) {
      errors.name = 'Project name must be at least 3 characters';
    } else if (trimmedName.length > 100) {
      errors.name = 'Project name must be at most 100 characters';
    }

    if (description.trim().length > 1000) {
      errors.description = 'Description must be at most 1000 characters';
    }

    if (startDate && dueDate && dueDate < startDate) {
      errors.dueDate = 'Due date cannot be earlier than start date';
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
      name: name.trim(),
      description: description.trim(),
      status,
      startDate: startDate || null,
      dueDate: dueDate || null,
    };

    setIsSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      setSubmitError(getApiErrorMessage(error, 'Failed to save project. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-form-title"
    >
      <div className="w-full max-w-lg bg-surface border border-border rounded-lg shadow-card">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 id="project-form-title" className="text-base font-semibold text-ink">
            {isEditing ? 'Edit Project' : 'Create New Project'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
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
            <label htmlFor="project-name" className="block text-sm font-medium text-ink mb-1.5">
              Project name
            </label>
            <input
              id="project-name"
              name="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Core API v2"
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="project-description"
              className="block text-sm font-medium text-ink mb-1.5"
            >
              Description
            </label>
            <textarea
              id="project-description"
              name="description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Scope, goals, or repository context..."
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.description}</p>
            )}
          </div>

          <div>
            <label htmlFor="project-status" className="block text-sm font-medium text-ink mb-1.5">
              Status
            </label>
            <select
              id="project-status"
              name="status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {PROJECT_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="project-start-date"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Start date
              </label>
              <input
                id="project-start-date"
                name="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label
                htmlFor="project-due-date"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Due date
              </label>
              <input
                id="project-due-date"
                name="dueDate"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              {fieldErrors.dueDate && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.dueDate}</p>
              )}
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
                {isSubmitting ? 'Saving...' : isEditing ? 'Save changes' : 'Create project'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
