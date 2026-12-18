import { useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import useAuth from '../../hooks/useAuth';
import { getApiErrorMessage } from '../../services/authService';
import { toDateInputValue } from '../projects/projectMeta';
import { getProjectParticipants } from '../tasks/taskMeta';

export default function RiskForm({
  projects = [],
  initialRisk = null,
  defaultProjectId = '',
  onSubmit,
  onClose,
}) {
  const { isManager } = useAuth();
  const isEditing = Boolean(initialRisk);

  const [projectId, setProjectId] = useState(
    initialRisk?.project?.id || initialRisk?.project?._id || defaultProjectId || projects[0]?.id || ''
  );
  const [title, setTitle] = useState(initialRisk?.title || '');
  const [description, setDescription] = useState(initialRisk?.description || '');
  const [type, setType] = useState(initialRisk?.type || 'risk');
  const [category, setCategory] = useState(initialRisk?.category || 'technical');
  const [probability, setProbability] = useState(initialRisk?.probability || 'medium');
  const [impact, setImpact] = useState(initialRisk?.impact || 'medium');
  const [owner, setOwner] = useState(initialRisk?.owner?.id || initialRisk?.owner?._id || '');
  const [mitigationPlan, setMitigationPlan] = useState(initialRisk?.mitigationPlan || '');
  const [dueDate, setDueDate] = useState(toDateInputValue(initialRisk?.dueDate));

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedProject = projects.find((p) => p.id === projectId) || initialRisk?.project;
  const participants = getProjectParticipants(selectedProject);

  function validateForm() {
    const next = {};
    if (!projectId) next.projectId = 'Project is required';
    if (title.trim().length < 3) next.title = 'Title must be at least 3 characters';
    if (description.trim().length < 3) next.description = 'Description must be at least 3 characters';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError('');
    if (!validateForm()) return;

    const payload = {
      title: title.trim(),
      description: description.trim(),
      mitigationPlan: mitigationPlan.trim(),
      dueDate: dueDate || null,
    };

    if (isManager || !isEditing) {
      payload.type = type;
      payload.category = category;
      payload.probability = probability;
      payload.impact = impact;
    }

    if (isManager) {
      payload.owner = owner || null;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(projectId, payload);
    } catch (error) {
      setSubmitError(getApiErrorMessage(error, 'Failed to save risk.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="risk-form-title"
    >
      <div className="w-full max-w-lg bg-surface border border-border rounded-lg shadow-card max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 id="risk-form-title" className="text-base font-semibold text-ink">
            {isEditing ? 'Edit Risk / Blocker' : 'Report Risk or Blocker'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close risk form"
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
              <label htmlFor="risk-project" className="block text-sm font-medium text-ink mb-1">
                Project
              </label>
              <select
                id="risk-project"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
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
            <label htmlFor="risk-title" className="block text-sm font-medium text-ink mb-1">
              Title
            </label>
            <input
              id="risk-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Third-party payment API rate limit"
              className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
            />
            {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
          </div>

          <div>
            <label htmlFor="risk-desc" className="block text-sm font-medium text-ink mb-1">
              Description
            </label>
            <textarea
              id="risk-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600">{errors.description}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="risk-type" className="block text-sm font-medium text-ink mb-1">
                Type
              </label>
              <select
                id="risk-type"
                disabled={isEditing && !isManager}
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink disabled:opacity-60"
              >
                <option value="risk">Risk</option>
                <option value="blocker">Blocker</option>
              </select>
            </div>

            <div>
              <label htmlFor="risk-category" className="block text-sm font-medium text-ink mb-1">
                Category
              </label>
              <select
                id="risk-category"
                disabled={isEditing && !isManager}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink disabled:opacity-60"
              >
                <option value="technical">Technical</option>
                <option value="resource">Resource</option>
                <option value="schedule">Schedule</option>
                <option value="operational">Operational</option>
                <option value="external">External</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="risk-prob" className="block text-sm font-medium text-ink mb-1">
                Probability
              </label>
              <select
                id="risk-prob"
                disabled={isEditing && !isManager}
                value={probability}
                onChange={(e) => setProbability(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink disabled:opacity-60"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div>
              <label htmlFor="risk-impact" className="block text-sm font-medium text-ink mb-1">
                Impact
              </label>
              <select
                id="risk-impact"
                disabled={isEditing && !isManager}
                value={impact}
                onChange={(e) => setImpact(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink disabled:opacity-60"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="risk-owner" className="block text-sm font-medium text-ink mb-1">
                Owner {!isManager && <span className="text-xs text-ink-secondary">(Manager only)</span>}
              </label>
              <select
                id="risk-owner"
                disabled={!isManager}
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink disabled:opacity-60"
              >
                <option value="">Unassigned</option>
                {participants.map((m) => (
                  <option key={m.id || m._id} value={m.id || m._id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="risk-due" className="block text-sm font-medium text-ink mb-1">
                Target Date
              </label>
              <input
                id="risk-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
              />
            </div>
          </div>

          <div>
            <label htmlFor="risk-mitigation" className="block text-sm font-medium text-ink mb-1">
              Mitigation plan
            </label>
            <textarea
              id="risk-mitigation"
              rows={2}
              value={mitigationPlan}
              onChange={(e) => setMitigationPlan(e.target.value)}
              placeholder="Contingency or resolution steps..."
              className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
            />
          </div>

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
              <span>{isEditing ? 'Save changes' : 'Submit report'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
