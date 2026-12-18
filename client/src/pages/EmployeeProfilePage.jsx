import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  Loader2,
  Mail,
  Phone,
  Shield,
  Users,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { formatProjectDate, ProjectStatusBadge } from '../components/projects/projectMeta';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import {
  getEmployeeProfile,
  updateEmployee,
  updateEmployeeRole,
  updateEmployeeStatus,
} from '../services/employeeService';
import { listDepartments, listTeams } from '../services/organizationService';

export default function EmployeeProfilePage() {
  const { id } = useParams();
  const { user, isManager } = useAuth();

  const [profileData, setProfileData] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [teams, setTeams] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [editForm, setEditForm] = useState({
    designation: '',
    department: '',
    team: '',
    phoneNumber: '',
    skills: '',
  });
  const [isSaving, setIsSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [data, depts, teamList] = await Promise.all([
        getEmployeeProfile(id),
        listDepartments().catch(() => []),
        listTeams().catch(() => []),
      ]);
      setProfileData(data);
      setDepartments(depts);
      setTeams(teamList);

      const emp = data.employee;
      setEditForm({
        designation: emp.designation || '',
        department: emp.department?.id || emp.department?._id || '',
        team: emp.team?.id || emp.team?._id || '',
        phoneNumber: emp.phoneNumber || '',
        skills: Array.isArray(emp.skills) ? emp.skills.join(', ') : '',
      });
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to load employee profile.'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const employee = profileData?.employee;
  const workload = profileData?.workload;
  const assignedProjects = profileData?.assignedProjects || [];
  const isSelf = user?.id === id;
  const canEdit = isManager || isSelf;

  async function handleSaveDetails(event) {
    event.preventDefault();
    setIsSaving(true);
    setActionMessage('');
    setErrorMessage('');

    try {
      const skillsArray = editForm.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = isManager
        ? {
            designation: editForm.designation.trim(),
            department: editForm.department || null,
            team: editForm.team || null,
            phoneNumber: editForm.phoneNumber.trim(),
            skills: skillsArray,
          }
        : {
            phoneNumber: editForm.phoneNumber.trim(),
            skills: skillsArray,
          };

      await updateEmployee(id, payload);
      await loadProfile();
      setActionMessage('Profile updated successfully.');
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to update profile.'));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleStatusChange(nextStatus) {
    setActionMessage('');
    setErrorMessage('');
    try {
      await updateEmployeeStatus(id, nextStatus);
      await loadProfile();
      setActionMessage(`Employment status set to ${nextStatus}.`);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to update status.'));
    }
  }

  async function handleRoleChange(nextRole) {
    setActionMessage('');
    setErrorMessage('');
    try {
      await updateEmployeeRole(id, nextRole);
      await loadProfile();
      setActionMessage(`Role updated to ${nextRole}.`);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to update role.'));
    }
  }

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <Link
            to="/employees"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Directory</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              <span>Loading employee profile...</span>
            </div>
          </div>
        ) : errorMessage && !employee ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-6 shadow-card flex items-start gap-2.5 text-sm text-red-700"
          >
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : employee ? (
          <>
            {errorMessage && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {errorMessage}
              </div>
            )}
            {actionMessage && (
              <div className="rounded-md border border-primary/20 bg-primary-soft px-4 py-3 text-sm text-primary">
                {actionMessage}
              </div>
            )}

            <div className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl font-semibold text-ink">{employee.name}</h1>
                    <span className="rounded bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                      {employee.role}
                    </span>
                    <span className="rounded border border-border bg-canvas px-2 py-0.5 text-xs font-mono text-ink-secondary">
                      {employee.employeeId}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-ink-secondary">
                    {employee.designation || 'Team Member'}
                  </p>
                </div>

                {isManager && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Manage role"
                      value={employee.role}
                      onChange={(e) => handleRoleChange(e.target.value)}
                      className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink"
                    >
                      <option value="EMPLOYEE">EMPLOYEE</option>
                      <option value="MANAGER">MANAGER</option>
                    </select>

                    <select
                      aria-label="Manage employment status"
                      value={employee.employmentStatus}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink"
                    >
                      <option value="active">Active</option>
                      <option value="on_leave">On Leave</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-border text-sm">
                <div>
                  <span className="text-xs text-ink-secondary block">Email</span>
                  <span className="inline-flex items-center gap-1.5 mt-0.5 font-medium text-ink">
                    <Mail className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    {employee.email}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-ink-secondary block">Department</span>
                  <span className="inline-flex items-center gap-1.5 mt-0.5 font-medium text-ink">
                    <Building2 className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    {employee.department?.name || 'Unassigned'}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-ink-secondary block">Team</span>
                  <span className="inline-flex items-center gap-1.5 mt-0.5 font-medium text-ink">
                    <Users className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    {employee.team?.name || 'Unassigned'}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-ink-secondary block">Joined</span>
                  <span className="inline-flex items-center gap-1.5 mt-0.5 font-medium text-ink">
                    <Calendar className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    {formatProjectDate(employee.joiningDate)}
                  </span>
                </div>
              </div>

              {(employee.phoneNumber || employee.skills?.length > 0) && (
                <div className="pt-4 border-t border-border flex flex-wrap items-center gap-6 text-sm">
                  {employee.phoneNumber && (
                    <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{employee.phoneNumber}</span>
                    </span>
                  )}
                  {employee.skills?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {employee.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded bg-sidebar border border-border px-2 py-0.5 text-xs text-ink"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Workload & Assigned Projects */}
              <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-ink">Workload &amp; Projects</h2>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-md border border-border bg-canvas p-3">
                    <p className="text-lg font-semibold text-ink">{workload?.openTasksCount || 0}</p>
                    <p className="text-xs text-ink-secondary">Open Tasks</p>
                  </div>
                  <div className="rounded-md border border-border bg-canvas p-3">
                    <p className="text-lg font-semibold text-ink">
                      {workload?.completedTasksCount || 0}
                    </p>
                    <p className="text-xs text-ink-secondary">Completed</p>
                  </div>
                  <div className="rounded-md border border-border bg-canvas p-3">
                    <p className="text-lg font-semibold text-ink">{workload?.openIssuesCount || 0}</p>
                    <p className="text-xs text-ink-secondary">Open Issues</p>
                  </div>
                </div>

                {assignedProjects.length === 0 ? (
                  <p className="text-sm text-ink-secondary">No assigned projects yet.</p>
                ) : (
                  <ul className="divide-y divide-border border border-border rounded-md">
                    {assignedProjects.map((proj) => (
                      <li key={proj.id} className="px-3.5 py-2.5 flex items-center justify-between">
                        <Link
                          to={`/projects/${proj.id}`}
                          className="text-sm font-medium text-ink hover:text-primary"
                        >
                          {proj.name}
                        </Link>
                        <ProjectStatusBadge status={proj.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Edit Profile Form */}
              {canEdit && (
                <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-ink">
                      {isManager ? 'Manage Employee Details' : 'Update Contact & Skills'}
                    </h2>
                  </div>

                  <form onSubmit={handleSaveDetails} className="space-y-3.5">
                    {isManager && (
                      <>
                        <div>
                          <label
                            htmlFor="profile-designation"
                            className="block text-xs font-medium text-ink-secondary mb-1"
                          >
                            Designation
                          </label>
                          <input
                            id="profile-designation"
                            type="text"
                            value={editForm.designation}
                            onChange={(e) =>
                              setEditForm({ ...editForm, designation: e.target.value })
                            }
                            className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor="profile-dept"
                              className="block text-xs font-medium text-ink-secondary mb-1"
                            >
                              Department
                            </label>
                            <select
                              id="profile-dept"
                              value={editForm.department}
                              onChange={(e) =>
                                setEditForm({ ...editForm, department: e.target.value })
                              }
                              className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                            >
                              <option value="">None</option>
                              {departments.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor="profile-team"
                              className="block text-xs font-medium text-ink-secondary mb-1"
                            >
                              Team
                            </label>
                            <select
                              id="profile-team"
                              value={editForm.team}
                              onChange={(e) => setEditForm({ ...editForm, team: e.target.value })}
                              className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                            >
                              <option value="">None</option>
                              {teams.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </>
                    )}

                    <div>
                      <label
                        htmlFor="profile-phone"
                        className="block text-xs font-medium text-ink-secondary mb-1"
                      >
                        Phone number
                      </label>
                      <input
                        id="profile-phone"
                        type="text"
                        value={editForm.phoneNumber}
                        onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value })}
                        className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="profile-skills"
                        className="block text-xs font-medium text-ink-secondary mb-1"
                      >
                        Skills (comma-separated)
                      </label>
                      <input
                        id="profile-skills"
                        type="text"
                        value={editForm.skills}
                        onChange={(e) => setEditForm({ ...editForm, skills: e.target.value })}
                        className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSaving}
                      className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
                    >
                      {isSaving ? 'Saving...' : 'Save changes'}
                    </button>
                  </form>
                </section>
              )}
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
