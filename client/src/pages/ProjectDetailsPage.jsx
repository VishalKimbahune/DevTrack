import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bug,
  Calendar,
  CheckSquare,
  FileText,
  Flag,
  Loader2,
  Pencil,
  Trash2,
  TriangleAlert,
  UserPlus,
  Users,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import ProjectForm from '../components/projects/ProjectForm';
import { formatProjectDate, ProjectStatusBadge } from '../components/projects/projectMeta';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import {
  addProjectMember,
  deleteProject,
  getProjectById,
  removeProjectMember,
  updateProject,
} from '../services/projectService';

export default function ProjectDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isManager } = useAuth();

  const [project, setProject] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [memberEmail, setMemberEmail] = useState('');
  const [memberError, setMemberError] = useState('');
  const [isUpdatingMembers, setIsUpdatingMembers] = useState(false);

  const loadProject = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const data = await getProjectById(id);
      setProject(data);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to load project details.'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const ownerId = project?.owner?.id || project?.owner?._id;
  const isOwner = Boolean(isManager && user?.id && ownerId && user.id === ownerId);

  async function handleUpdateProject(payload) {
    const updated = await updateProject(id, payload);
    setProject(updated);
    setIsEditOpen(false);
  }

  async function handleDeleteProject() {
    setIsDeleting(true);
    setErrorMessage('');
    try {
      await deleteProject(id);
      navigate('/projects', { replace: true });
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to delete project.'));
      setIsDeleting(false);
      setIsConfirmingDelete(false);
    }
  }

  async function handleAddMember(event) {
    event.preventDefault();
    setMemberError('');
    const trimmedEmail = memberEmail.trim();

    if (!trimmedEmail) {
      setMemberError('Enter a teammate email address');
      return;
    }

    setIsUpdatingMembers(true);
    try {
      const updated = await addProjectMember(id, { email: trimmedEmail });
      setProject(updated);
      setMemberEmail('');
    } catch (error) {
      setMemberError(getApiErrorMessage(error, 'Unable to add member.'));
    } finally {
      setIsUpdatingMembers(false);
    }
  }

  async function handleRemoveMember(memberId) {
    setMemberError('');
    setIsUpdatingMembers(true);
    try {
      const updated = await removeProjectMember(id, memberId);
      setProject(updated);
    } catch (error) {
      setMemberError(getApiErrorMessage(error, 'Unable to remove member.'));
    } finally {
      setIsUpdatingMembers(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Projects</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              <span>Loading project details...</span>
            </div>
          </div>
        ) : errorMessage || !project ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-6 shadow-card flex items-start gap-2.5 text-sm text-red-700"
          >
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{errorMessage || 'Project not found.'}</span>
          </div>
        ) : (
          <>
            <div className="bg-surface border border-border rounded-lg p-6 shadow-card">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl font-semibold tracking-tight text-ink">
                      {project.name}
                    </h1>
                    <ProjectStatusBadge status={project.status} />
                  </div>
                  <p className="mt-2 text-sm text-ink-secondary whitespace-pre-line">
                    {project.description || 'No description provided.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to={`/projects/${project.id}/tasks`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
                  >
                    <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Task Board</span>
                  </Link>

                  <Link
                    to={`/projects/${project.id}/issues`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas transition-colors"
                  >
                    <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Issues</span>
                  </Link>

                  <Link
                    to={`/projects/${project.id}/milestones`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas transition-colors"
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Milestones</span>
                  </Link>

                  <Link
                    to={`/projects/${project.id}/risks`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas transition-colors"
                  >
                    <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Risks</span>
                  </Link>

                  <Link
                    to={`/projects/${project.id}/documents`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas transition-colors"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Docs</span>
                  </Link>

                  {isOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsEditOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>

                      {!isConfirmingDelete ? (
                        <button
                          type="button"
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
                            disabled={isDeleting}
                            onClick={handleDeleteProject}
                            className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                          >
                            {isDeleting ? 'Deleting...' : 'Confirm delete'}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setIsConfirmingDelete(false)}
                            className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-border grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-xs text-ink-secondary block">Project Owner</span>
                  <span className="font-medium text-ink mt-0.5 block">
                    {project.owner?.name}
                  </span>
                  <span className="text-xs text-ink-secondary">{project.owner?.email}</span>
                </div>

                <div>
                  <span className="text-xs text-ink-secondary block">Start Date</span>
                  <span className="font-medium text-ink inline-flex items-center gap-1.5 mt-0.5">
                    <Calendar className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    {formatProjectDate(project.startDate)}
                  </span>
                </div>

                <div>
                  <span className="text-xs text-ink-secondary block">Due Date</span>
                  <span className="font-medium text-ink inline-flex items-center gap-1.5 mt-0.5">
                    <Calendar className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    {formatProjectDate(project.dueDate)}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-ink">Project Members</h2>
                </div>
                <span className="text-xs text-ink-secondary">
                  {(project.members?.length || 0) + 1} total
                </span>
              </div>

              {isOwner && (
                <form onSubmit={handleAddMember} noValidate className="space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="email"
                      aria-label="Member email address"
                      value={memberEmail}
                      onChange={(e) => setMemberEmail(e.target.value)}
                      placeholder="Add teammate by email (e.g. dev@company.com)"
                      className="flex-1 rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <button
                      type="submit"
                      disabled={isUpdatingMembers}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60 transition-colors"
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      <span>Add member</span>
                    </button>
                  </div>
                  {memberError && (
                    <p role="alert" className="text-xs text-red-600">
                      {memberError}
                    </p>
                  )}
                </form>
              )}

              <ul className="divide-y divide-border border border-border rounded-md">
                <li className="px-4 py-3 flex items-center justify-between bg-canvas/50">
                  <div>
                    <p className="text-sm font-medium text-ink">{project.owner?.name}</p>
                    <p className="text-xs text-ink-secondary">{project.owner?.email}</p>
                  </div>
                  <span className="rounded bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                    Owner
                  </span>
                </li>

                {(!project.members || project.members.length === 0) ? (
                  <li className="px-4 py-4 text-sm text-ink-secondary">
                    No additional members assigned to this project yet.
                  </li>
                ) : (
                  project.members.map((member) => {
                    const memberId = member.id || member._id;
                    return (
                      <li key={memberId} className="px-4 py-3 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-ink">{member.name}</p>
                          <p className="text-xs text-ink-secondary">{member.email}</p>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <span className="rounded bg-sidebar px-2 py-0.5 text-xs font-medium text-ink-secondary">
                            Member
                          </span>
                          {isOwner && (
                            <button
                              type="button"
                              disabled={isUpdatingMembers}
                              onClick={() => handleRemoveMember(memberId)}
                              className="text-xs font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </>
        )}
      </div>

      {isEditOpen && project && (
        <ProjectForm
          initialProject={project}
          onSubmit={handleUpdateProject}
          onClose={() => setIsEditOpen(false)}
        />
      )}
    </AppShell>
  );
}
