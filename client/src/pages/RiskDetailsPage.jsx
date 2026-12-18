import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Loader2,
  MessageSquare,
  Pencil,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import RiskForm from '../components/risks/RiskForm';
import { formatProjectDate } from '../components/projects/projectMeta';
import { getProjectParticipants } from '../components/tasks/taskMeta';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import { getProjectById } from '../services/projectService';
import {
  addRiskComment,
  assignRisk,
  deleteRisk,
  getRiskById,
  listRiskComments,
  updateRisk,
  updateRiskStatus,
} from '../services/riskService';

export default function RiskDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isManager } = useAuth();

  const [risk, setRisk] = useState(null);
  const [project, setProject] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [riskData, commentList] = await Promise.all([
        getRiskById(id),
        listRiskComments(id),
      ]);
      setRisk(riskData);
      setComments(commentList);

      const projId = riskData.project?.id || riskData.project?._id || riskData.project;
      if (projId) {
        const projData = await getProjectById(projId);
        setProject(projData);
      }
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to load risk details.'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const ownerId = risk?.owner?.id || risk?.owner?._id || '';
  const reporterId = risk?.reportedBy?.id || risk?.reportedBy?._id || '';
  const canUpdateProgress = Boolean(
    isManager || (user?.id && (user.id === ownerId || (!ownerId && user.id === reporterId)))
  );
  const participants = getProjectParticipants(project);

  async function handleStatusChange(nextStatus) {
    setIsUpdating(true);
    setErrorMessage('');
    try {
      const updated = await updateRiskStatus(id, { status: nextStatus });
      setRisk(updated);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to update risk status.'));
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleAssign(nextOwner) {
    setIsUpdating(true);
    setErrorMessage('');
    try {
      const updated = await assignRisk(id, nextOwner || null);
      setRisk(updated);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to assign risk owner.'));
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleEditSave(_projectId, payload) {
    const updated = await updateRisk(id, payload);
    setRisk(updated);
    setIsEditOpen(false);
  }

  async function handleDelete() {
    setIsUpdating(true);
    try {
      await deleteRisk(id);
      navigate('/risks', { replace: true });
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to delete risk.'));
      setIsUpdating(false);
    }
  }

  async function handleAddComment(event) {
    event.preventDefault();
    if (!commentText.trim()) return;
    try {
      const created = await addRiskComment(id, commentText.trim());
      setComments((prev) => [...prev, created]);
      setCommentText('');
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to post update.'));
    }
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <Link
            to="/risks"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Risk Register</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <Loader2 className="h-4 w-4 animate-spin text-primary mr-2" aria-hidden="true" />
            <span className="text-sm text-ink-secondary">Loading risk details...</span>
          </div>
        ) : errorMessage && !risk ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-6 text-sm text-red-700 flex items-center gap-2"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : risk ? (
          <>
            {errorMessage && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {errorMessage}
              </div>
            )}

            <div className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-medium text-primary capitalize">
                    {risk.type} · {risk.category} · {risk.severity} severity
                  </span>
                  <h1 className="mt-1 text-2xl font-semibold text-ink">{risk.title}</h1>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {canUpdateProgress && (
                    <button
                      type="button"
                      onClick={() => setIsEditOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  )}
                  {isManager && (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={handleDelete}
                      className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-surface px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>

              <p className="text-sm text-ink whitespace-pre-line">{risk.description}</p>

              {risk.mitigationPlan && (
                <div className="rounded-md border border-border bg-canvas/70 p-3.5">
                  <span className="text-xs font-medium uppercase tracking-wider text-ink-secondary block">
                    Mitigation Plan
                  </span>
                  <p className="mt-1 text-sm text-ink">{risk.mitigationPlan}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-border">
                <div>
                  <label htmlFor="risk-detail-status" className="block text-xs font-medium text-ink-secondary mb-1">
                    Status
                  </label>
                  <select
                    id="risk-detail-status"
                    value={risk.status}
                    disabled={isUpdating || !canUpdateProgress}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink disabled:opacity-60"
                  >
                    <option value="open">Open</option>
                    <option value="investigating">Investigating</option>
                    <option value="mitigating">Mitigating</option>
                    <option value="resolved" disabled={!isManager && risk.status !== 'resolved'}>
                      Resolved
                    </option>
                    <option value="closed" disabled={!isManager && risk.status !== 'closed'}>
                      Closed
                    </option>
                  </select>
                </div>

                <div>
                  <label htmlFor="risk-detail-owner" className="block text-xs font-medium text-ink-secondary mb-1">
                    Owner {!isManager && <span className="font-normal">(Manager only)</span>}
                  </label>
                  <select
                    id="risk-detail-owner"
                    value={ownerId}
                    disabled={isUpdating || !isManager}
                    onChange={(e) => handleAssign(e.target.value)}
                    className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink disabled:opacity-60"
                  >
                    <option value="">Unassigned</option>
                    {participants.map((m) => (
                      <option key={m.id || m._id} value={m.id || m._id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-border text-sm">
                <div>
                  <span className="text-xs text-ink-secondary block">Probability / Impact</span>
                  <span className="font-medium text-ink capitalize">
                    {risk.probability} / {risk.impact}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-ink-secondary block">Reported By</span>
                  <span className="inline-flex items-center gap-1 font-medium text-ink">
                    <UserIcon className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    {risk.reportedBy?.name || 'Member'}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-ink-secondary block">Target Date</span>
                  <span className="inline-flex items-center gap-1 font-medium text-ink">
                    <Calendar className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    {formatProjectDate(risk.dueDate)}
                  </span>
                </div>
              </div>
            </div>

            <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-base font-semibold text-ink">Update History &amp; Comments</h2>
              </div>

              {comments.length === 0 ? (
                <p className="text-sm text-ink-secondary">No updates posted yet.</p>
              ) : (
                <ul className="space-y-3">
                  {comments.map((c) => (
                    <li key={c.id} className="rounded-md border border-border bg-canvas/50 p-3.5">
                      <div className="flex items-center justify-between text-xs text-ink-secondary">
                        <span className="font-medium text-ink">{c.author?.name || 'Member'}</span>
                        <span>{formatProjectDate(c.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-sm text-ink">{c.content}</p>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={handleAddComment} className="flex gap-2 pt-2">
                <input
                  type="text"
                  aria-label="Post risk update"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add mitigation note or escalation comment..."
                  className="flex-1 rounded-md border border-border px-3 py-2 text-sm text-ink"
                />
                <button
                  type="submit"
                  className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
                >
                  Post Update
                </button>
              </form>
            </section>
          </>
        ) : null}
      </div>

      {isEditOpen && risk && (
        <RiskForm
          projects={project ? [project] : []}
          initialRisk={risk}
          onSubmit={handleEditSave}
          onClose={() => setIsEditOpen(false)}
        />
      )}
    </AppShell>
  );
}
