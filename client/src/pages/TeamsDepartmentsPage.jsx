import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Building2, Loader2, Plus, Users, X } from 'lucide-react';
import AppShell from '../components/AppShell';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import { listEmployees } from '../services/employeeService';
import {
  addTeamMember,
  createDepartment,
  createTeam,
  listDepartments,
  listTeams,
  removeTeamMember,
  updateDepartment,
} from '../services/organizationService';

export default function TeamsDepartmentsPage() {
  const { isManager } = useAuth();

  const [departments, setDepartments] = useState([]);
  const [teams, setTeams] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptForm, setDeptForm] = useState({ name: '', description: '', head: '', status: 'active' });

  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [teamForm, setTeamForm] = useState({ name: '', description: '', department: '', lead: '' });

  const [memberSelections, setMemberSelections] = useState({});
  const [formError, setFormError] = useState('');

  const loadOrganization = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [deptList, teamList, empResult] = await Promise.all([
        listDepartments(),
        listTeams(),
        listEmployees({ limit: 100 }),
      ]);
      setDepartments(deptList || []);
      setTeams(teamList || []);
      setEmployees(empResult.employees || []);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to load organization structure.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrganization();
  }, [loadOrganization]);

  function openCreateDepartment() {
    setEditingDept(null);
    setDeptForm({ name: '', description: '', head: '', status: 'active' });
    setFormError('');
    setIsDeptModalOpen(true);
  }

  function openEditDepartment(dept) {
    setEditingDept(dept);
    setDeptForm({
      name: dept.name,
      description: dept.description || '',
      head: dept.head?.id || dept.head?._id || '',
      status: dept.status || 'active',
    });
    setFormError('');
    setIsDeptModalOpen(true);
  }

  async function handleDepartmentSubmit(event) {
    event.preventDefault();
    setFormError('');
    if (deptForm.name.trim().length < 2) {
      setFormError('Department name must be at least 2 characters');
      return;
    }

    try {
      const payload = {
        name: deptForm.name.trim(),
        description: deptForm.description.trim(),
        head: deptForm.head || null,
        status: deptForm.status,
      };

      if (editingDept) {
        await updateDepartment(editingDept.id, payload);
      } else {
        await createDepartment(payload);
      }
      setIsDeptModalOpen(false);
      await loadOrganization();
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to save department.'));
    }
  }

  async function handleTeamSubmit(event) {
    event.preventDefault();
    setFormError('');
    if (teamForm.name.trim().length < 2 || !teamForm.department) {
      setFormError('Team name and department are required');
      return;
    }

    try {
      await createTeam({
        name: teamForm.name.trim(),
        description: teamForm.description.trim(),
        department: teamForm.department,
        lead: teamForm.lead || null,
      });
      setIsTeamModalOpen(false);
      setTeamForm({ name: '', description: '', department: '', lead: '' });
      await loadOrganization();
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to create team.'));
    }
  }

  async function handleAddMember(teamId) {
    const userId = memberSelections[teamId];
    if (!userId) return;
    setErrorMessage('');
    try {
      await addTeamMember(teamId, userId);
      setMemberSelections((prev) => ({ ...prev, [teamId]: '' }));
      await loadOrganization();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to add team member.'));
    }
  }

  async function handleRemoveMember(teamId, userId) {
    setErrorMessage('');
    try {
      await removeTeamMember(teamId, userId);
      await loadOrganization();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to remove team member.'));
    }
  }

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Teams &amp; Departments
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Organizational structure, department leadership, and squad rosters.
            </p>
          </div>

          {isManager && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openCreateDepartment}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-canvas"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>New Department</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setTeamForm({
                    name: '',
                    description: '',
                    department: departments[0]?.id || '',
                    lead: '',
                  });
                  setIsTeamModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-white hover:bg-primary-hover"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>New Team</span>
              </button>
            </div>
          )}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-4 text-sm text-red-700 flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={loadOrganization}
              className="rounded-md border border-border bg-surface px-3 py-1 text-xs font-medium text-ink hover:bg-canvas shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              <span>Loading organization...</span>
            </div>
          </div>
        ) : (
          <>
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-base font-semibold text-ink">Departments</h2>
              </div>

              {departments.length === 0 ? (
                <div className="bg-surface border border-border rounded-lg p-8 text-center text-sm text-ink-secondary shadow-card">
                  No departments configured yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {departments.map((dept) => (
                    <div
                      key={dept.id}
                      className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-semibold text-ink">{dept.name}</h3>
                          <p className="text-xs text-ink-secondary mt-0.5">
                            Head: {dept.head?.name || 'Unassigned'}
                          </p>
                        </div>
                        {isManager && (
                          <button
                            type="button"
                            onClick={() => openEditDepartment(dept)}
                            className="text-xs font-medium text-primary hover:underline"
                          >
                            Edit
                          </button>
                        )}
                      </div>

                      <p className="text-sm text-ink-secondary line-clamp-2">
                        {dept.description || 'No description provided.'}
                      </p>

                      <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-ink-secondary">
                        <span>{dept.teamCount || 0} teams</span>
                        <span>{dept.employeeCount || 0} employees</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-base font-semibold text-ink">Teams</h2>
              </div>

              {teams.length === 0 ? (
                <div className="bg-surface border border-border rounded-lg p-8 text-center text-sm text-ink-secondary shadow-card">
                  No teams created yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {teams.map((team) => (
                    <div
                      key={team.id}
                      className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-semibold text-ink">{team.name}</h3>
                          <p className="text-xs text-ink-secondary mt-0.5">
                            {team.department?.name || 'Department'} · Lead:{' '}
                            {team.lead?.name || 'Unassigned'}
                          </p>
                        </div>
                        <span className="rounded bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                          {team.members?.length || 0} members
                        </span>
                      </div>

                      {isManager && (
                        <div className="flex gap-2">
                          <select
                            aria-label={`Add member to ${team.name}`}
                            value={memberSelections[team.id] || ''}
                            onChange={(e) =>
                              setMemberSelections((prev) => ({
                                ...prev,
                                [team.id]: e.target.value,
                              }))
                            }
                            className="flex-1 rounded-md border border-border bg-surface px-3 py-1.5 text-xs text-ink"
                          >
                            <option value="">Select employee to add...</option>
                            {employees.map((emp) => (
                              <option key={emp.id} value={emp.id}>
                                {emp.name} ({emp.employeeId})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleAddMember(team.id)}
                            className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-hover"
                          >
                            Add
                          </button>
                        </div>
                      )}

                      <ul className="divide-y divide-border border border-border rounded-md">
                        {(!team.members || team.members.length === 0) ? (
                          <li className="px-3.5 py-3 text-xs text-ink-secondary">
                            No members assigned yet.
                          </li>
                        ) : (
                          team.members.map((member) => {
                            const memberId = member.id || member._id;
                            return (
                              <li
                                key={memberId}
                                className="px-3.5 py-2 flex items-center justify-between text-xs"
                              >
                                <div>
                                  <span className="font-medium text-ink">{member.name}</span>
                                  <span className="ml-2 text-ink-secondary">
                                    {member.designation || member.email}
                                  </span>
                                </div>
                                {isManager && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveMember(team.id, memberId)}
                                    className="text-red-600 hover:underline font-medium"
                                  >
                                    Remove
                                  </button>
                                )}
                              </li>
                            );
                          })
                        )}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Department Modal */}
      {isDeptModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-surface border border-border rounded-lg shadow-card">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h2 className="text-base font-semibold text-ink">
                {editingDept ? 'Edit Department' : 'Create Department'}
              </h2>
              <button
                type="button"
                onClick={() => setIsDeptModalOpen(false)}
                className="text-ink-secondary hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleDepartmentSubmit} className="p-6 space-y-4">
              {formError && <p className="text-xs text-red-600">{formError}</p>}
              <div>
                <label htmlFor="dept-name" className="block text-sm font-medium text-ink mb-1">
                  Name
                </label>
                <input
                  id="dept-name"
                  type="text"
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="dept-desc" className="block text-sm font-medium text-ink mb-1">
                  Description
                </label>
                <textarea
                  id="dept-desc"
                  rows={2}
                  value={deptForm.description}
                  onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="dept-head" className="block text-sm font-medium text-ink mb-1">
                  Department Head
                </label>
                <select
                  id="dept-head"
                  value={deptForm.head}
                  onChange={(e) => setDeptForm({ ...deptForm, head: e.target.value })}
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                >
                  <option value="">Unassigned</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDeptModalOpen(false)}
                  className="rounded-md border border-border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Team Modal */}
      {isTeamModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-surface border border-border rounded-lg shadow-card">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h2 className="text-base font-semibold text-ink">Create Team</h2>
              <button
                type="button"
                onClick={() => setIsTeamModalOpen(false)}
                className="text-ink-secondary hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleTeamSubmit} className="p-6 space-y-4">
              {formError && <p className="text-xs text-red-600">{formError}</p>}
              <div>
                <label htmlFor="team-name" className="block text-sm font-medium text-ink mb-1">
                  Team Name
                </label>
                <input
                  id="team-name"
                  type="text"
                  value={teamForm.name}
                  onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })}
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="team-dept" className="block text-sm font-medium text-ink mb-1">
                  Department
                </label>
                <select
                  id="team-dept"
                  value={teamForm.department}
                  onChange={(e) => setTeamForm({ ...teamForm, department: e.target.value })}
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                >
                  <option value="">Select department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="team-lead" className="block text-sm font-medium text-ink mb-1">
                  Team Lead
                </label>
                <select
                  id="team-lead"
                  value={teamForm.lead}
                  onChange={(e) => setTeamForm({ ...teamForm, lead: e.target.value })}
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                >
                  <option value="">Unassigned</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTeamModalOpen(false)}
                  className="rounded-md border border-border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white"
                >
                  Create team
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
