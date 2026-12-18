import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Pencil,
  Play,
  Plus,
  Send,
  Square,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { formatProjectDate } from '../components/projects/projectMeta';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import { listEmployees } from '../services/employeeService';
import { listDepartments } from '../services/organizationService';
import { listProjects } from '../services/projectService';
import { listProjectTasks } from '../services/taskService';
import {
  approveTimesheet,
  createTimeEntry,
  deleteTimeEntry,
  getMyTimesheet,
  listManagerTimesheets,
  rejectTimesheet,
  submitTimesheet,
  updateTimeEntry,
} from '../services/timesheetService';

const STATUS_BADGE = {
  draft: 'bg-sidebar text-ink-secondary border-border',
  submitted: 'bg-amber-50 text-amber-800 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
};

function formatDuration(minutes = 0) {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hrs}h ${mins}m`;
}

function formatElapsedSeconds(startIso) {
  if (!startIso) return '00:00:00';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(startIso).getTime()) / 1000));
  const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

function getMondayIso(date = new Date()) {
  const d = new Date(date);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

function shiftWeek(isoDate, deltaDays) {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export default function TimesheetsPage() {
  const { user, isManager } = useAuth();

  const [activeTab, setActiveTab] = useState('my');
  const [weekStart, setWeekStart] = useState(() => getMondayIso());

  const [projects, setProjects] = useState([]);
  const [projectTasks, setProjectTasks] = useState([]);

  const [myData, setMyData] = useState(null);
  const [isLoadingMy, setIsLoadingMy] = useState(true);
  const [myError, setMyError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  // Live timer state
  const [timerForm, setTimerForm] = useState({
    project: '',
    task: '',
    description: '',
    billable: true,
  });
  const [elapsedLabel, setElapsedLabel] = useState('00:00:00');
  const [isTimerBusy, setIsTimerBusy] = useState(false);

  // Manual entry modal
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [entryForm, setEntryForm] = useState({
    project: '',
    task: '',
    description: '',
    date: new Date().toISOString().slice(0, 10),
    durationMinutes: '60',
    billable: true,
  });
  const [entryErrors, setEntryErrors] = useState({});
  const [entrySubmitError, setEntrySubmitError] = useState('');
  const [isSavingEntry, setIsSavingEntry] = useState(false);
  const [isSubmittingSheet, setIsSubmittingSheet] = useState(false);

  // Manager approvals tab
  const [mgrData, setMgrData] = useState(null);
  const [isLoadingMgr, setIsLoadingMgr] = useState(false);
  const [mgrError, setMgrError] = useState('');
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [mgrFilters, setMgrFilters] = useState({
    status: 'submitted',
    employee: '',
    department: '',
    project: '',
    startDate: '',
    endDate: '',
  });
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectComment, setRejectComment] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);

  useEffect(() => {
    listProjects({ limit: 50 })
      .then((res) => {
        const list = res.projects || [];
        setProjects(list);
        if (list.length > 0) {
          setTimerForm((prev) => ({ ...prev, project: prev.project || list[0].id }));
          setEntryForm((prev) => ({ ...prev, project: prev.project || list[0].id }));
        }
      })
      .catch(() => {});

    if (isManager) {
      Promise.all([listEmployees({ limit: 100 }), listDepartments()])
        .then(([empRes, depts]) => {
          setEmployees(empRes.employees || []);
          setDepartments(depts || []);
        })
        .catch(() => {});
    }
  }, [isManager]);

  const activeFormProject = isEntryModalOpen ? entryForm.project : timerForm.project;
  useEffect(() => {
    if (!activeFormProject) {
      setProjectTasks([]);
      return;
    }
    listProjectTasks(activeFormProject, { limit: 100 })
      .then((res) => setProjectTasks(res.tasks || []))
      .catch(() => setProjectTasks([]));
  }, [activeFormProject]);

  const loadMyTimesheet = useCallback(async () => {
    setIsLoadingMy(true);
    setMyError('');
    try {
      const data = await getMyTimesheet({ weekStart });
      setMyData(data);
    } catch (error) {
      setMyError(getApiErrorMessage(error, 'Unable to load your timesheet.'));
    } finally {
      setIsLoadingMy(false);
    }
  }, [weekStart]);

  useEffect(() => {
    loadMyTimesheet();
  }, [loadMyTimesheet]);

  const runningEntry = myData?.runningEntry;
  useEffect(() => {
    if (!runningEntry?.startTime) {
      setElapsedLabel('00:00:00');
      return undefined;
    }
    setElapsedLabel(formatElapsedSeconds(runningEntry.startTime));
    const interval = setInterval(() => {
      setElapsedLabel(formatElapsedSeconds(runningEntry.startTime));
    }, 1000);
    return () => clearInterval(interval);
  }, [runningEntry]);

  const loadManagerApprovals = useCallback(async () => {
    if (!isManager) return;
    setIsLoadingMgr(true);
    setMgrError('');
    try {
      const result = await listManagerTimesheets({
        status: mgrFilters.status || undefined,
        employee: mgrFilters.employee || undefined,
        department: mgrFilters.department || undefined,
        project: mgrFilters.project || undefined,
        startDate: mgrFilters.startDate || undefined,
        endDate: mgrFilters.endDate || undefined,
      });
      setMgrData(result);
    } catch (error) {
      setMgrError(getApiErrorMessage(error, 'Failed to load team timesheets.'));
    } finally {
      setIsLoadingMgr(false);
    }
  }, [isManager, mgrFilters]);

  useEffect(() => {
    if (isManager && activeTab === 'approvals') {
      loadManagerApprovals();
    }
  }, [isManager, activeTab, loadManagerApprovals]);

  async function handleStartTimer(event) {
    event.preventDefault();
    setMyError('');
    setActionMessage('');
    if (!timerForm.project) {
      setMyError('Select a project before starting the timer.');
      return;
    }
    if (timerForm.description.trim().length < 3) {
      setMyError('Enter a work description (at least 3 characters) to start the timer.');
      return;
    }

    setIsTimerBusy(true);
    try {
      await createTimeEntry({
        mode: 'timer',
        project: timerForm.project,
        task: timerForm.task || null,
        description: timerForm.description.trim(),
        billable: timerForm.billable,
      });
      setTimerForm((prev) => ({ ...prev, description: '', task: '' }));
      setActionMessage('Timer started.');
      await loadMyTimesheet();
    } catch (error) {
      setMyError(getApiErrorMessage(error, 'Unable to start timer.'));
    } finally {
      setIsTimerBusy(false);
    }
  }

  async function handleStopTimer() {
    if (!runningEntry) return;
    setIsTimerBusy(true);
    setMyError('');
    try {
      await updateTimeEntry(runningEntry.id, { stopTimer: true });
      setActionMessage('Timer stopped and time entry saved.');
      await loadMyTimesheet();
    } catch (error) {
      setMyError(getApiErrorMessage(error, 'Unable to stop timer.'));
    } finally {
      setIsTimerBusy(false);
    }
  }

  function openCreateEntryModal() {
    setEditingEntry(null);
    setEntryForm({
      project: projects[0]?.id || '',
      task: '',
      description: '',
      date: new Date().toISOString().slice(0, 10),
      durationMinutes: '60',
      billable: true,
    });
    setEntryErrors({});
    setEntrySubmitError('');
    setIsEntryModalOpen(true);
  }

  function openEditEntryModal(entry) {
    setEditingEntry(entry);
    setEntryForm({
      project: entry.project?.id || entry.project?._id || '',
      task: entry.task?.id || entry.task?._id || '',
      description: entry.description || '',
      date: entry.date ? new Date(entry.date).toISOString().slice(0, 10) : '',
      durationMinutes: String(entry.durationMinutes || 60),
      billable: Boolean(entry.billable),
    });
    setEntryErrors({});
    setEntrySubmitError('');
    setIsEntryModalOpen(true);
  }

  async function handleSaveEntry(event) {
    event.preventDefault();
    const errors = {};
    if (!entryForm.project) errors.project = 'Project is required';
    if (entryForm.description.trim().length < 3) {
      errors.description = 'Description must be at least 3 characters';
    }
    const mins = Number(entryForm.durationMinutes);
    if (!Number.isInteger(mins) || mins < 1 || mins > 1440) {
      errors.durationMinutes = 'Enter whole minutes between 1 and 1440';
    }
    if (!entryForm.date) errors.date = 'Date is required';

    setEntryErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSavingEntry(true);
    setEntrySubmitError('');
    try {
      const payload = {
        project: entryForm.project,
        task: entryForm.task || null,
        description: entryForm.description.trim(),
        date: entryForm.date,
        durationMinutes: mins,
        billable: entryForm.billable,
      };
      if (editingEntry) {
        await updateTimeEntry(editingEntry.id, payload);
        setActionMessage('Time entry updated.');
      } else {
        await createTimeEntry({ mode: 'manual', ...payload });
        setActionMessage('Time entry logged.');
      }
      setIsEntryModalOpen(false);
      await loadMyTimesheet();
    } catch (error) {
      setEntrySubmitError(getApiErrorMessage(error, 'Failed to save time entry.'));
    } finally {
      setIsSavingEntry(false);
    }
  }

  async function handleDeleteEntry(entryId) {
    setMyError('');
    try {
      await deleteTimeEntry(entryId);
      setActionMessage('Time entry deleted.');
      await loadMyTimesheet();
    } catch (error) {
      setMyError(getApiErrorMessage(error, 'Unable to delete entry.'));
    }
  }

  async function handleSubmitTimesheet() {
    setIsSubmittingSheet(true);
    setMyError('');
    setActionMessage('');
    try {
      await submitTimesheet(weekStart);
      setActionMessage('Weekly timesheet submitted for manager review.');
      await loadMyTimesheet();
    } catch (error) {
      setMyError(getApiErrorMessage(error, 'Failed to submit timesheet.'));
    } finally {
      setIsSubmittingSheet(false);
    }
  }

  async function handleApproveSheet(sheetId) {
    setIsReviewing(true);
    setMgrError('');
    try {
      await approveTimesheet(sheetId);
      await loadManagerApprovals();
    } catch (error) {
      setMgrError(getApiErrorMessage(error, 'Unable to approve timesheet.'));
    } finally {
      setIsReviewing(false);
    }
  }

  async function handleRejectSubmit(event) {
    event.preventDefault();
    if (!rejectTarget || rejectComment.trim().length < 3) return;
    setIsReviewing(true);
    setMgrError('');
    try {
      await rejectTimesheet(rejectTarget.id, rejectComment.trim());
      setRejectTarget(null);
      setRejectComment('');
      await loadManagerApprovals();
    } catch (error) {
      setMgrError(getApiErrorMessage(error, 'Unable to reject timesheet.'));
    } finally {
      setIsReviewing(false);
    }
  }

  const sheet = myData?.timesheet;
  const entries = sheet?.entries || [];
  const isSheetEditable = !sheet || sheet.status === 'draft' || sheet.status === 'rejected';

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Timesheets &amp; Time Tracking
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Log project work, run live task timers, and manage weekly timesheet approvals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isManager && (
              <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('my')}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeTab === 'my'
                      ? 'bg-primary text-white'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  My Timesheet
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('approvals')}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeTab === 'approvals'
                      ? 'bg-primary text-white'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Team Approvals
                </button>
              </div>
            )}

            {activeTab === 'my' && isSheetEditable && (
              <button
                type="button"
                onClick={openCreateEntryModal}
                disabled={projects.length === 0}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60 transition-colors"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Log Time</span>
              </button>
            )}
          </div>
        </div>

        {activeTab === 'my' ? (
          <>
            {myError && (
              <div
                role="alert"
                className="bg-surface border border-red-200 rounded-lg p-4 text-sm text-red-700 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{myError}</span>
                </div>
                <button
                  type="button"
                  onClick={loadMyTimesheet}
                  className="rounded border border-border bg-surface px-3 py-1 text-xs font-medium text-ink"
                >
                  Retry
                </button>
              </div>
            )}

            {actionMessage && (
              <div className="rounded-md border border-primary/20 bg-primary-soft px-4 py-3 text-sm text-primary flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{actionMessage}</span>
              </div>
            )}

            {/* Timer Bar */}
            <section className="bg-surface border border-border rounded-lg p-4 shadow-card">
              {runningEntry ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Timer Running · {runningEntry.project?.name || 'Project'}
                    </span>
                    <p className="text-sm font-medium text-ink">{runningEntry.description}</p>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="font-mono text-lg font-semibold text-ink tabular-nums">
                      {elapsedLabel}
                    </span>
                    <button
                      type="button"
                      disabled={isTimerBusy}
                      onClick={handleStopTimer}
                      className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      <Square className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Stop Timer</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleStartTimer}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                >
                  <select
                    aria-label="Timer project"
                    value={timerForm.project}
                    onChange={(e) =>
                      setTimerForm({ ...timerForm, project: e.target.value, task: '' })
                    }
                    className="md:col-span-3 rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
                  >
                    <option value="">Select project...</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Timer task"
                    value={timerForm.task}
                    onChange={(e) => setTimerForm({ ...timerForm, task: e.target.value })}
                    className="md:col-span-3 rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
                  >
                    <option value="">Optional task...</option>
                    {projectTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    aria-label="Timer description"
                    value={timerForm.description}
                    onChange={(e) => setTimerForm({ ...timerForm, description: e.target.value })}
                    placeholder="What are you working on?"
                    className="md:col-span-4 rounded-md border border-border bg-canvas px-3 py-2 text-sm text-ink focus:bg-surface focus:border-primary focus:outline-none"
                  />

                  <button
                    type="submit"
                    disabled={isTimerBusy || !isSheetEditable}
                    className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Start Timer</span>
                  </button>
                </form>
              )}
            </section>

            {/* Summary & Week Controls */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-surface border border-border rounded-lg p-4 shadow-card">
                <span className="text-xs text-ink-secondary block">Today Logged</span>
                <span className="mt-1 text-xl font-semibold text-ink block">
                  {formatDuration(myData?.summary?.todayMinutes || 0)}
                </span>
              </div>
              <div className="bg-surface border border-border rounded-lg p-4 shadow-card">
                <span className="text-xs text-ink-secondary block">Weekly Total</span>
                <span className="mt-1 text-xl font-semibold text-ink block">
                  {formatDuration(sheet?.totalMinutes || 0)}
                </span>
              </div>
              <div className="bg-surface border border-border rounded-lg p-4 shadow-card">
                <span className="text-xs text-ink-secondary block">Timesheet Status</span>
                <span
                  className={`mt-1.5 inline-block rounded border px-2 py-0.5 text-xs font-medium capitalize ${
                    STATUS_BADGE[sheet?.status || 'draft']
                  }`}
                >
                  {sheet?.status || 'draft'}
                </span>
                {sheet?.reviewComment && (
                  <p className="mt-1 text-xs text-ink-secondary">{sheet.reviewComment}</p>
                )}
              </div>
              <div className="bg-surface border border-border rounded-lg p-4 shadow-card flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-xs text-ink-secondary">
                  <button
                    type="button"
                    aria-label="Previous week"
                    onClick={() => setWeekStart((w) => shiftWeek(w, -7))}
                    className="rounded border border-border p-1 hover:bg-canvas"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="font-medium text-ink inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    Week of {weekStart}
                  </span>
                  <button
                    type="button"
                    aria-label="Next week"
                    onClick={() => setWeekStart((w) => shiftWeek(w, 7))}
                    className="rounded border border-border p-1 hover:bg-canvas"
                  >
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {isSheetEditable && (
                  <button
                    type="button"
                    disabled={isSubmittingSheet || entries.length === 0 || Boolean(runningEntry)}
                    onClick={handleSubmitTimesheet}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-hover disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isSubmittingSheet ? 'Submitting...' : 'Submit Week'}</span>
                  </button>
                )}
              </div>
            </div>

            {isLoadingMy ? (
              <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
                <div className="flex items-center gap-2 text-sm text-ink-secondary">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                  <span>Loading weekly timesheet...</span>
                </div>
              </div>
            ) : entries.length === 0 ? (
              <div className="bg-surface border border-border rounded-lg p-10 text-center shadow-card">
                <Clock className="h-6 w-6 text-ink-secondary mx-auto" aria-hidden="true" />
                <h2 className="mt-3 text-base font-semibold text-ink">No time entries this week</h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  Start the live timer above or log manual hours against your active projects.
                </p>
              </div>
            ) : (
              <div className="bg-surface border border-border rounded-lg shadow-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-canvas/70 text-xs font-medium uppercase tracking-wider text-ink-secondary">
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Project / Task</th>
                        <th className="px-4 py-3">Description</th>
                        <th className="px-4 py-3">Duration</th>
                        <th className="px-4 py-3">Billable</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-sm">
                      {entries.map((entry) => (
                        <tr key={entry.id} className="hover:bg-canvas/40">
                          <td className="px-4 py-3 text-xs text-ink-secondary whitespace-nowrap">
                            {formatProjectDate(entry.date)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-medium text-ink block">
                              {entry.project?.name || 'Project'}
                            </span>
                            {entry.task?.title && (
                              <span className="text-xs text-ink-secondary">{entry.task.title}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-ink">{entry.description}</td>
                          <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">
                            {entry.status === 'running'
                              ? 'Running'
                              : formatDuration(entry.durationMinutes)}
                          </td>
                          <td className="px-4 py-3 text-xs text-ink-secondary">
                            {entry.billable ? 'Billable' : 'Internal'}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {isSheetEditable && entry.status !== 'running' ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  aria-label={`Edit entry ${entry.description}`}
                                  onClick={() => openEditEntryModal(entry)}
                                  className="text-ink-secondary hover:text-primary p-1"
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete entry ${entry.description}`}
                                  onClick={() => handleDeleteEntry(entry.id)}
                                  className="text-ink-secondary hover:text-red-600 p-1"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-ink-secondary capitalize">
                                {entry.status}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        ) : (
          /* Manager Approvals View */
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-surface border border-border rounded-lg p-4 shadow-card">
                <span className="text-xs text-ink-secondary block">Pending Approvals</span>
                <span className="mt-1 text-xl font-semibold text-ink block">
                  {mgrData?.summary?.pendingApprovalsCount || 0}
                </span>
              </div>
              <div className="bg-surface border border-border rounded-lg p-4 shadow-card">
                <span className="text-xs text-ink-secondary block">Submitted Hours</span>
                <span className="mt-1 text-xl font-semibold text-ink block">
                  {mgrData?.summary?.submittedHours || 0}h
                </span>
              </div>
              <div className="bg-surface border border-border rounded-lg p-4 shadow-card">
                <span className="text-xs text-ink-secondary block">Total Approved Hours</span>
                <span className="mt-1 text-xl font-semibold text-primary block">
                  {mgrData?.summary?.approvedHours || 0}h
                </span>
              </div>
            </div>

            <div className="bg-surface border border-border rounded-lg p-3.5 shadow-card grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                aria-label="Filter timesheets by status"
                value={mgrFilters.status}
                onChange={(e) => setMgrFilters({ ...mgrFilters, status: e.target.value })}
                className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="">All statuses</option>
                <option value="submitted">Submitted</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="draft">Draft</option>
              </select>

              <select
                aria-label="Filter timesheets by employee"
                value={mgrFilters.employee}
                onChange={(e) => setMgrFilters({ ...mgrFilters, employee: e.target.value })}
                className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="">All employees</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter timesheets by department"
                value={mgrFilters.department}
                onChange={(e) => setMgrFilters({ ...mgrFilters, department: e.target.value })}
                className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="">All departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter timesheets by project"
                value={mgrFilters.project}
                onChange={(e) => setMgrFilters({ ...mgrFilters, project: e.target.value })}
                className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="">All projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {mgrError && (
              <div
                role="alert"
                className="bg-surface border border-red-200 rounded-lg p-4 text-sm text-red-700 flex items-center justify-between"
              >
                <span>{mgrError}</span>
                <button
                  type="button"
                  onClick={loadManagerApprovals}
                  className="rounded border border-border px-3 py-1 text-xs font-medium text-ink"
                >
                  Retry
                </button>
              </div>
            )}

            {isLoadingMgr ? (
              <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
                <Loader2 className="h-4 w-4 animate-spin text-primary mr-2" aria-hidden="true" />
                <span className="text-sm text-ink-secondary">Loading team timesheets...</span>
              </div>
            ) : !mgrData?.timesheets?.length ? (
              <div className="bg-surface border border-border rounded-lg p-10 text-center shadow-card text-sm text-ink-secondary">
                No timesheets match the current filters.
              </div>
            ) : (
              <div className="space-y-3">
                {mgrData.timesheets.map((ts) => {
                  const empId = ts.employee?.id || ts.employee?._id;
                  const canReview = ts.status === 'submitted' && empId !== user?.id;
                  return (
                    <div
                      key={ts.id}
                      className="bg-surface border border-border rounded-lg p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink">
                            {ts.employee?.name || 'Employee'}
                          </span>
                          <span className="text-xs text-ink-secondary">
                            Week of {new Date(ts.weekStartDate).toISOString().slice(0, 10)}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 text-xs font-medium capitalize ${
                              STATUS_BADGE[ts.status]
                            }`}
                          >
                            {ts.status}
                          </span>
                        </div>
                        <p className="text-sm text-ink-secondary">
                          {ts.entries?.length || 0} entries ·{' '}
                          <strong className="text-ink">{formatDuration(ts.totalMinutes)}</strong>
                          {ts.reviewComment ? ` · Note: ${ts.reviewComment}` : ''}
                        </p>
                      </div>

                      {canReview && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isReviewing}
                            onClick={() => handleApproveSheet(ts.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-hover disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={isReviewing}
                            onClick={() => {
                              setRejectTarget(ts);
                              setRejectComment('');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Manual Time Entry Modal */}
      {isEntryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="entry-modal-title"
        >
          <div className="w-full max-w-lg bg-surface border border-border rounded-lg shadow-card">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h2 id="entry-modal-title" className="text-base font-semibold text-ink">
                {editingEntry ? 'Edit Time Entry' : 'Log Time Entry'}
              </h2>
              <button
                type="button"
                onClick={() => setIsEntryModalOpen(false)}
                className="text-ink-secondary hover:text-ink"
                aria-label="Close time entry form"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveEntry} noValidate className="p-6 space-y-4">
              {entrySubmitError && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                >
                  {entrySubmitError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="entry-project" className="block text-sm font-medium text-ink mb-1">
                    Project
                  </label>
                  <select
                    id="entry-project"
                    value={entryForm.project}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, project: e.target.value, task: '' })
                    }
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                  >
                    <option value="">Select project...</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  {entryErrors.project && (
                    <p className="mt-1 text-xs text-red-600">{entryErrors.project}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="entry-task" className="block text-sm font-medium text-ink mb-1">
                    Task (optional)
                  </label>
                  <select
                    id="entry-task"
                    value={entryForm.task}
                    onChange={(e) => setEntryForm({ ...entryForm, task: e.target.value })}
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                  >
                    <option value="">None</option>
                    {projectTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="entry-desc" className="block text-sm font-medium text-ink mb-1">
                  Description
                </label>
                <input
                  id="entry-desc"
                  type="text"
                  value={entryForm.description}
                  onChange={(e) => setEntryForm({ ...entryForm, description: e.target.value })}
                  placeholder="Describe work completed"
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                />
                {entryErrors.description && (
                  <p className="mt-1 text-xs text-red-600">{entryErrors.description}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="entry-date" className="block text-sm font-medium text-ink mb-1">
                    Date
                  </label>
                  <input
                    id="entry-date"
                    type="date"
                    value={entryForm.date}
                    onChange={(e) => setEntryForm({ ...entryForm, date: e.target.value })}
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                  />
                  {entryErrors.date && (
                    <p className="mt-1 text-xs text-red-600">{entryErrors.date}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="entry-minutes" className="block text-sm font-medium text-ink mb-1">
                    Duration (minutes)
                  </label>
                  <input
                    id="entry-minutes"
                    type="number"
                    min="1"
                    max="1440"
                    value={entryForm.durationMinutes}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, durationMinutes: e.target.value })
                    }
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                  />
                  {entryErrors.durationMinutes && (
                    <p className="mt-1 text-xs text-red-600">{entryErrors.durationMinutes}</p>
                  )}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={entryForm.billable}
                  onChange={(e) => setEntryForm({ ...entryForm, billable: e.target.checked })}
                />
                <span>Billable hours</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEntryModalOpen(false)}
                  className="rounded-md border border-border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEntry}
                  className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {isSavingEntry ? 'Saving...' : 'Save entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Timesheet Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-surface border border-border rounded-lg shadow-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-ink">Reject Timesheet</h2>
            <form onSubmit={handleRejectSubmit} className="space-y-4">
              <div>
                <label htmlFor="reject-comment" className="block text-sm font-medium text-ink mb-1">
                  Rejection comment
                </label>
                <textarea
                  id="reject-comment"
                  rows={3}
                  required
                  value={rejectComment}
                  onChange={(e) => setRejectComment(e.target.value)}
                  placeholder="Explain what needs correction..."
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="rounded-md border border-border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isReviewing || rejectComment.trim().length < 3}
                  className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
