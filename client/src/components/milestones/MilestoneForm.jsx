import { useEffect, useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { toDateInputValue } from '../projects/projectMeta';
import { getProjectParticipants } from '../tasks/taskMeta';
import { getApiErrorMessage } from '../../services/authService';
import { listProjectTasks } from '../../services/taskService';

export default function MilestoneForm({
  projects = [],
  initialMilestone = null,
  defaultProjectId = '',
  onSubmit,
  onClose,
}) {
  const isEditing = Boolean(initialMilestone);

  const [projectId, setProjectId] = useState(
    initialMilestone?.project?.id ||
      initialMilestone?.project?._id ||
      defaultProjectId ||
      projects[0]?.id ||
      ''
  );
  const [name, setName] = useState(initialMilestone?.name || '');
  const [description, setDescription] = useState(initialMilestone?.description || '');
  const [startDate, setStartDate] = useState(toDateInputValue(initialMilestone?.startDate));
  const [dueDate, setDueDate] = useState(toDateInputValue(initialMilestone?.dueDate));
  const [status, setStatus] = useState(initialMilestone?.status || 'upcoming');
  const [owner, setOwner] = useState(
    initialMilestone?.owner?.id || initialMilestone?.owner?._id || ''
  );
  const [linkedTasks, setLinkedTasks] = useState(
    Array.isArray(initialMilestone?.linkedTasks)
      ? initialMilestone.linkedTasks.map((t) => t.id || t._id || t)
      : []
  );

  const [availableTasks, setAvailableTasks] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedProject = projects.find((p) => p.id === projectId) || initialMilestone?.project;
  const participants = getProjectParticipants(selectedProject);

  useEffect(() => {
    if (!projectId) {
      setAvailableTasks([]);
      return;
    }
    listProjectTasks(projectId, { limit: 100 })
      .then((res) => setAvailableTasks(res.tasks || []))
      .catch(() => setAvailableTasks([]));
  }, [projectId]);

  function toggleTask(taskId) {
    setLinkedTasks((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  }

  function validateForm() {
    const next = {};
    if (!projectId) next.projectId = 'Project is required';
    if (name.trim().length < 3) next.name = 'Milestone name must be at least 3 characters';
    if (!dueDate) next.dueDate = 'Due date is required';
    if (startDate && dueDate && dueDate < startDate) {
      next.dueDate = 'Due date cannot be earlier than start date';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError('');
    if (!validateForm()) return;

    const payload = {
      name: name.trim(),
      description: description.trim(),
      startDate: startDate || null,
      dueDate,
      status,
      owner: owner || null,
      ...(isEditing ? {} : { linkedTasks }),
    };

    setIsSubmitting(true);
    try {
      await onSubmit(projectId, payload);
    } catch (error) {
      setSubmitError(getApiErrorMessage(error, 'Failed to save milestone.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="milestone-form-title"
    >
      <div className="w-full max-w-lg bg-surface border border-border rounded-lg shadow-card max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 id="milestone-form-title" className="text-base font-semibold text-ink">
            {isEditing ? 'Edit Milestone' : 'Create Milestone'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close milestone form"
            className="text-ink-secondary hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          {!isEditing && (
            <div>
              <label htmlFor="ms-project" className="block text-sm font-medium text-ink mb-1">
                Project
              </label>
              <select
                id="ms-project"
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setLinkedTasks([]);
                }}
                className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
              >
                <option value="">Select project...</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              {errors.projectId && <p className="mt-1 text-xs text-red-600">{errors.projectId}</p>}
            </div>
          )}

          <div>
            <label htmlFor="ms-name" className="block text-sm font-medium text-ink mb-1">
              Milestone name
            </label>
            <input
              id="ms-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Phase 2 Beta Release"
              className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="ms-desc" className="block text-sm font-medium text-ink mb-1">
              Description
            </label>
            <textarea
              id="ms-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ms-start" className="block text-sm font-medium text-ink mb-1">
                Start date
              </label>
              <input
                id="ms-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="ms-due" className="block text-sm font-medium text-ink mb-1">
                Due date
              </label>
              <input
                id="ms-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
              />
              {errors.dueDate && <p className="mt-1 text-xs text-red-600">{errors.dueDate}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ms-status" className="block text-sm font-medium text-ink mb-1">
                Status
              </label>
              <select
                id="ms-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
              >
                <option value="upcoming">Upcoming</option>
                <option value="in-progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>

            <div>
              <label htmlFor="ms-owner" className="block text-sm font-medium text-ink mb-1">
                Owner
              </label>
              <select
                id="ms-owner"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
              >
                <option value="">Default (Creator)</option>
                {participants.map((m) => (
                  <option key={m.id || m._id} value={m.id || m._id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!isEditing && availableTasks.length > 0 && (
            <div>
              <span className="block text-sm font-medium text-ink mb-1.5">
                Link Project Tasks ({linkedTasks.length} selected)
              </span>
              <div className="max-h-36 overflow-y-auto border border-border rounded-md p-2.5 space-y-1.5 bg-canvas/50">
                {availableTasks.map((task) => (
                  <label key={task.id} className="flex items-center gap-2 text-xs text-ink">
                    <input
                      type="checkbox"
                      checked={linkedTasks.includes(task.id)}
                      onChange={() => toggleTask(task.id)}
                    />
                    <span className="truncate">{task.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{isEditing ? 'Save changes' : 'Create milestone'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
