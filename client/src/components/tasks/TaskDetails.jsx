import { useEffect, useState } from 'react';
import { Calendar, FileText, Pencil, Trash2, User as UserIcon, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { listProjectDocuments } from '../../services/documentService';
import { formatProjectDate } from '../projects/projectMeta';
import {
  getProjectParticipants,
  TASK_STATUS_COLUMNS,
  TaskPriorityBadge,
} from './taskMeta';

export default function TaskDetails({
  task,
  project,
  currentUserId,
  isManager = false,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
  onAssignChange,
  isUpdating,
}) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [attachments, setAttachments] = useState([]);

  const projectId = project?.id || project?._id;
  useEffect(() => {
    if (!projectId || !task?.id) return;
    listProjectDocuments(projectId, { relatedTask: task.id })
      .then((res) => setAttachments(res.documents || []))
      .catch(() => {});
  }, [projectId, task?.id]);

  const participants = getProjectParticipants(project);
  const canDelete = Boolean(isManager);
  const currentAssigneeId = task.assignee?.id || task.assignee?._id || '';
  const createdById = task.createdBy?.id || task.createdBy?._id || '';
  const canModifyTask = Boolean(
    isManager ||
      (currentUserId &&
        (currentAssigneeId === currentUserId ||
          (!currentAssigneeId && createdById === currentUserId)))
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-details-title"
    >
      <div className="w-full max-w-xl bg-surface border border-border rounded-lg shadow-card">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-border">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <TaskPriorityBadge priority={task.priority} />
            </div>
            <h2 id="task-details-title" className="text-lg font-semibold text-ink">
              {task.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="rounded-md p-1 text-ink-secondary hover:text-ink hover:bg-canvas transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <h3 className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
              Description
            </h3>
            <p className="mt-1.5 text-sm text-ink whitespace-pre-line">
              {task.description || 'No description provided.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-border">
            <div>
              <label
                htmlFor="details-task-status"
                className="block text-xs font-medium text-ink-secondary mb-1"
              >
                Status
              </label>
              <select
                id="details-task-status"
                value={task.status}
                disabled={isUpdating || !canModifyTask}
                onChange={(e) => onStatusChange(task.id, e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
              >
                {TASK_STATUS_COLUMNS.map((col) => (
                  <option key={col.value} value={col.value}>
                    {col.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="details-task-assignee"
                className="block text-xs font-medium text-ink-secondary mb-1"
              >
                Assignee
              </label>
              <select
                id="details-task-assignee"
                value={currentAssigneeId}
                disabled={isUpdating || !isManager}
                onChange={(e) => onAssignChange(task.id, e.target.value || null)}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-2">
            <div>
              <span className="text-xs text-ink-secondary block">Due Date</span>
              <span className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-ink">
                <Calendar className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                {formatProjectDate(task.dueDate)}
              </span>
            </div>

            <div>
              <span className="text-xs text-ink-secondary block">Created By</span>
              <span className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-ink">
                <UserIcon className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                {task.createdBy?.name || 'Unknown'}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-border space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Attachments ({attachments.length})
              </span>
              {projectId && (
                <Link
                  to={`/projects/${projectId}/documents`}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Open project docs
                </Link>
              )}
            </div>
            {attachments.length > 0 && (
              <ul className="space-y-1 text-xs text-ink">
                {attachments.map((doc) => (
                  <li key={doc.id} className="truncate">
                    • {doc.name} ({doc.originalFilename})
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-4 border-t border-border flex items-center justify-between gap-3">
            <div>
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
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => onDelete(task.id)}
                      className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      Confirm delete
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

            {canModifyTask && (
              <button
                type="button"
                onClick={() => onEdit(task)}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 py-1.5 text-sm font-medium text-ink hover:bg-canvas transition-colors"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit task</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
