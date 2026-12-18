import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  FileText,
  Folder,
  Loader2,
  Pencil,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import IssueComments from '../components/issues/IssueComments';
import IssueForm from '../components/issues/IssueForm';
import {
  ISSUE_STATUS_OPTIONS,
  IssueSeverityBadge,
  IssueStatusBadge,
  IssueTypeBadge,
} from '../components/issues/issueMeta';
import { formatProjectDate } from '../components/projects/projectMeta';
import { getProjectParticipants } from '../components/tasks/taskMeta';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import { listProjectDocuments } from '../services/documentService';
import {
  addIssueComment,
  assignIssue,
  deleteIssue,
  getIssueById,
  listIssueComments,
  updateIssue,
  updateIssueStatus,
} from '../services/issueService';
import { getProjectById } from '../services/projectService';

export default function IssueDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isManager } = useAuth();

  const [issue, setIssue] = useState(null);
  const [project, setProject] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [comments, setComments] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [commentsError, setCommentsError] = useState('');

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const loadIssueAndComments = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    setIsLoadingComments(true);
    setCommentsError('');

    try {
      const [issueData, commentsData] = await Promise.all([
        getIssueById(id),
        listIssueComments(id),
      ]);
      setIssue(issueData);
      setComments(commentsData);

      const projectId = issueData.project?.id || issueData.project?._id || issueData.project;
      if (projectId) {
        const [projectData, docsRes] = await Promise.all([
          getProjectById(projectId),
          listProjectDocuments(projectId, { relatedIssue: id }).catch(() => ({ documents: [] })),
        ]);
        setProject(projectData);
        setAttachments(docsRes.documents || []);
      }
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to load issue details.'));
      setCommentsError(getApiErrorMessage(error, 'Unable to load comments.'));
    } finally {
      setIsLoading(false);
      setIsLoadingComments(false);
    }
  }, [id]);

  useEffect(() => {
    loadIssueAndComments();
  }, [loadIssueAndComments]);

  const ownerId = project?.owner?.id || project?.owner?._id;
  const reporterId = issue?.reporter?.id || issue?.reporter?._id;
  const currentAssigneeId = issue?.assignee?.id || issue?.assignee?._id || '';
  const canEdit = Boolean(
    isManager || (user?.id && (user.id === reporterId || user.id === currentAssigneeId))
  );
  const canDelete = Boolean(
    isManager || (user?.id && (user.id === ownerId || user.id === reporterId))
  );
  const participants = getProjectParticipants(project);
  const projectId = issue?.project?.id || issue?.project?._id || project?.id;

  async function handleStatusChange(nextStatus) {
    if (!issue || issue.status === nextStatus) return;
    setIsUpdating(true);
    try {
      const updated = await updateIssueStatus(issue.id, nextStatus);
      setIssue(updated);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to update issue status.'));
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleAssignChange(nextAssignee) {
    setIsUpdating(true);
    try {
      const updated = await assignIssue(issue.id, nextAssignee || null);
      setIssue(updated);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to update assignee.'));
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleUpdateIssue(payload) {
    const updated = await updateIssue(issue.id, payload);
    setIssue(updated);
    setIsEditOpen(false);
  }

  async function handleDeleteIssue() {
    setIsUpdating(true);
    try {
      await deleteIssue(issue.id);
      navigate(projectId ? `/projects/${projectId}/issues` : '/issues', { replace: true });
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to delete issue.'));
      setIsUpdating(false);
      setIsConfirmingDelete(false);
    }
  }

  async function handleAddComment(content) {
    const created = await addIssueComment(issue.id, content);
    setComments((prev) => [...prev, created]);
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <Link
            to={projectId ? `/projects/${projectId}/issues` : '/issues'}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Issues</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              <span>Loading issue details...</span>
            </div>
          </div>
        ) : errorMessage && !issue ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-6 shadow-card flex items-start gap-2.5 text-sm text-red-700"
          >
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : issue ? (
          <>
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <IssueTypeBadge type={issue.type} />
                    <IssueSeverityBadge severity={issue.severity} />
                    <IssueStatusBadge status={issue.status} />
                  </div>
                  <h1 className="text-2xl font-semibold tracking-tight text-ink">
                    {issue.title}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setIsEditOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  )}

                  {canDelete &&
                    (!isConfirmingDelete ? (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => setIsConfirmingDelete(true)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-surface px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={handleDeleteIssue}
                          className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                        >
                          {isUpdating ? 'Deleting...' : 'Confirm delete'}
                        </button>
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => setIsConfirmingDelete(false)}
                          className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
                        >
                          Cancel
                        </button>
                      </div>
                    ))}
                </div>
              </div>

              <p className="text-sm text-ink whitespace-pre-line">{issue.description}</p>

              <div className="pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="issue-detail-status"
                    className="block text-xs font-medium text-ink-secondary mb-1"
                  >
                    Status
                  </label>
                  <select
                    id="issue-detail-status"
                    value={issue.status}
                    disabled={isUpdating || !canEdit}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                  >
                    {ISSUE_STATUS_OPTIONS.map((opt) => (
                      <option
                        key={opt.value}
                        value={opt.value}
                        disabled={
                          !isManager &&
                          ['resolved', 'closed'].includes(opt.value) &&
                          issue.status !== opt.value
                        }
                      >
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="issue-detail-assignee"
                    className="block text-xs font-medium text-ink-secondary mb-1"
                  >
                    Assignee
                    {!isManager && (
                      <span className="ml-1 font-normal">(Manager only)</span>
                    )}
                  </label>
                  <select
                    id="issue-detail-assignee"
                    value={currentAssigneeId}
                    disabled={isUpdating || !isManager}
                    onChange={(e) => handleAssignChange(e.target.value)}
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
              </div>

              <div className="pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-xs text-ink-secondary block">Project</span>
                  <Link
                    to={projectId ? `/projects/${projectId}` : '/projects'}
                    className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                  >
                    <Folder className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{issue.project?.name || project?.name || 'Project'}</span>
                  </Link>
                </div>

                <div>
                  <span className="text-xs text-ink-secondary block">Reporter</span>
                  <span className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-ink">
                    <UserIcon className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    <span>{issue.reporter?.name || 'Unknown'}</span>
                  </span>
                </div>

                <div>
                  <span className="text-xs text-ink-secondary block">Created</span>
                  <span className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-ink">
                    <Calendar className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    <span>{formatProjectDate(issue.createdAt)}</span>
                  </span>
                </div>

                <div>
                  <span className="text-xs text-ink-secondary block">Due Date</span>
                  <span className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-ink">
                    <Calendar className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    <span>{formatProjectDate(issue.dueDate)}</span>
                  </span>
                </div>
              </div>
            </div>

            <IssueComments
              comments={comments}
              isLoading={isLoadingComments}
              error={commentsError}
              onAddComment={handleAddComment}
            />

            <section className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-ink">Attached Documents</h2>
                </div>
                {projectId && (
                  <Link
                    to={`/projects/${projectId}/documents`}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Manage attachments
                  </Link>
                )}
              </div>
              {attachments.length === 0 ? (
                <p className="text-xs text-ink-secondary">
                  No documents linked to this issue yet.
                </p>
              ) : (
                <ul className="divide-y divide-border border border-border rounded-md">
                  {attachments.map((doc) => (
                    <li
                      key={doc.id}
                      className="px-3.5 py-2 flex items-center justify-between text-xs"
                    >
                      <span className="font-medium text-ink">{doc.name}</span>
                      <span className="text-ink-secondary">{doc.originalFilename}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </div>

      {isEditOpen && issue && project && (
        <IssueForm
          project={project}
          initialIssue={issue}
          onSubmit={handleUpdateIssue}
          onClose={() => setIsEditOpen(false)}
        />
      )}
    </AppShell>
  );
}
