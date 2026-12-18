import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Loader2,
  Pencil,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import MilestoneForm from '../components/milestones/MilestoneForm';
import { formatProjectDate } from '../components/projects/projectMeta';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import {
  deleteMilestone,
  getMilestoneById,
  updateMilestone,
  updateMilestoneTasks,
} from '../services/milestoneService';
import { getProjectById } from '../services/projectService';
import { listProjectTasks } from '../services/taskService';

export default function MilestoneDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isManager } = useAuth();

  const [milestone, setMilestone] = useState(null);
  const [project, setProject] = useState(null);
  const [projectTasks, setProjectTasks] = useState([]);
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSavingTasks, setIsSavingTasks] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadDetails = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const ms = await getMilestoneById(id);
      setMilestone(ms);
      setSelectedTaskIds((ms.linkedTasks || []).map((t) => t.id || t._id));

      const projId = ms.project?.id || ms.project?._id || ms.project;
      if (projId) {
        const [projData, tasksRes] = await Promise.all([
          getProjectById(projId),
          listProjectTasks(projId, { limit: 100 }),
        ]);
        setProject(projData);
        setProjectTasks(tasksRes.tasks || []);
      }
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to load milestone details.'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  async function handleUpdateMilestone(_projectId, payload) {
    const updated = await updateMilestone(id, payload);
    setMilestone(updated);
    setIsEditOpen(false);
  }

  async function handleSaveLinkedTasks() {
    setIsSavingTasks(true);
    setErrorMessage('');
    try {
      const updated = await updateMilestoneTasks(id, selectedTaskIds);
      setMilestone(updated);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to update linked tasks.'));
    } finally {
      setIsSavingTasks(false);
    }
  }

  async function handleDelete() {
    setIsDeleting(true);
    try {
      await deleteMilestone(id);
      navigate('/milestones', { replace: true });
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to delete milestone.'));
      setIsDeleting(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <Link
            to="/milestones"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Milestones</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <Loader2 className="h-4 w-4 animate-spin text-primary mr-2" aria-hidden="true" />
            <span className="text-sm text-ink-secondary">Loading milestone...</span>
          </div>
        ) : errorMessage && !milestone ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-6 text-sm text-red-700 flex items-center gap-2"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : milestone ? (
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
                  <span className="text-xs font-medium text-primary">
                    {milestone.project?.name || 'Project'} ·{' '}
                    <span className="capitalize">{milestone.status}</span>
                  </span>
                  <h1 className="mt-1 text-2xl font-semibold text-ink">{milestone.name}</h1>
                </div>

                {isManager && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsEditOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={handleDelete}
                      className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-surface px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>

              {milestone.description && (
                <p className="text-sm text-ink whitespace-pre-line">{milestone.description}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-border text-sm">
                <div>
                  <span className="text-xs text-ink-secondary block">Due Date</span>
                  <span className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-ink">
                    <Calendar className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    {formatProjectDate(milestone.dueDate)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-ink-secondary block">Owner</span>
                  <span className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-ink">
                    <UserIcon className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    {milestone.owner?.name || 'Unassigned'}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-ink-secondary block">Completion</span>
                  <span className="mt-0.5 font-semibold text-primary block">
                    {milestone.progressPercentage || 0}% ({milestone.completedTasksCount || 0}/
                    {milestone.totalTasksCount || 0} tasks)
                  </span>
                </div>
              </div>
            </div>

            <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-ink">Linked Tasks</h2>
                {isManager && (
                  <button
                    type="button"
                    disabled={isSavingTasks}
                    onClick={handleSaveLinkedTasks}
                    className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-hover disabled:opacity-60"
                  >
                    {isSavingTasks ? 'Saving...' : 'Save Linked Tasks'}
                  </button>
                )}
              </div>

              {isManager ? (
                projectTasks.length === 0 ? (
                  <p className="text-sm text-ink-secondary">No tasks available in this project.</p>
                ) : (
                  <div className="divide-y divide-border border border-border rounded-md">
                    {projectTasks.map((t) => (
                      <label
                        key={t.id}
                        className="px-3.5 py-2.5 flex items-center justify-between text-sm hover:bg-canvas/50"
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={selectedTaskIds.includes(t.id)}
                            onChange={() =>
                              setSelectedTaskIds((prev) =>
                                prev.includes(t.id)
                                  ? prev.filter((item) => item !== t.id)
                                  : [...prev, t.id]
                              )
                            }
                          />
                          <span className="font-medium text-ink">{t.title}</span>
                        </div>
                        <span className="text-xs capitalize text-ink-secondary">{t.status}</span>
                      </label>
                    ))}
                  </div>
                )
              ) : !milestone.linkedTasks?.length ? (
                <p className="text-sm text-ink-secondary">No tasks linked to this milestone.</p>
              ) : (
                <ul className="divide-y divide-border border border-border rounded-md">
                  {milestone.linkedTasks.map((t) => (
                    <li
                      key={t.id || t._id}
                      className="px-3.5 py-2.5 flex items-center justify-between text-sm"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-ink">
                        <CheckCircle2
                          className={`h-4 w-4 ${
                            t.status === 'done' ? 'text-primary' : 'text-ink-secondary'
                          }`}
                          aria-hidden="true"
                        />
                        {t.title}
                      </span>
                      <span className="text-xs capitalize text-ink-secondary">{t.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </div>

      {isEditOpen && milestone && (
        <MilestoneForm
          projects={project ? [project] : []}
          initialMilestone={milestone}
          onSubmit={handleUpdateMilestone}
          onClose={() => setIsEditOpen(false)}
        />
      )}
    </AppShell>
  );
}
