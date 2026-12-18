import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import { inviteEmployee, listEmployees } from '../services/employeeService';
import { listDepartments, listTeams } from '../services/organizationService';

const STATUS_BADGE = {
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  on_leave: 'bg-amber-50 text-amber-800 border-amber-200',
  inactive: 'bg-sidebar text-ink-secondary border-border',
};

export default function EmployeesPage() {
  const { isManager } = useAuth();
  const [searchParams] = useSearchParams();

  const [employees, setEmployees] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [departments, setDepartments] = useState([]);
  const [teams, setTeams] = useState([]);

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [department, setDepartment] = useState('');
  const [team, setTeam] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteResult, setInviteResult] = useState(null);
  const [inviteForm, setInviteForm] = useState({
    name: '',
    email: '',
    role: 'EMPLOYEE',
    designation: '',
    department: '',
    team: '',
    skills: '',
    phoneNumber: '',
  });
  const [inviteErrors, setInviteErrors] = useState({});
  const [inviteSubmitError, setInviteSubmitError] = useState('');
  const [isInviting, setIsInviting] = useState(false);

  useEffect(() => {
    const querySearch = searchParams.get('search');
    if (querySearch !== null) {
      setSearch(querySearch);
      setPage(1);
    }
  }, [searchParams]);

  useEffect(() => {
    Promise.all([listDepartments(), listTeams()])
      .then(([deptList, teamList]) => {
        setDepartments(deptList || []);
        setTeams(teamList || []);
      })
      .catch(() => {
        // Filter metadata failure should not block directory rendering
      });
  }, []);

  const fetchDirectory = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const result = await listEmployees({
        search: search.trim() || undefined,
        department: department || undefined,
        team: team || undefined,
        status: status || undefined,
        page,
        limit: 12,
      });
      setEmployees(result.employees);
      setPagination(result.pagination);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to load employee directory.'));
    } finally {
      setIsLoading(false);
    }
  }, [search, department, team, status, page]);

  useEffect(() => {
    fetchDirectory();
  }, [fetchDirectory]);

  async function handleInviteSubmit(event) {
    event.preventDefault();
    setInviteSubmitError('');
    const errors = {};
    if (inviteForm.name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteForm.email.trim())) {
      errors.email = 'Please enter a valid email address';
    }
    setInviteErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsInviting(true);
    try {
      const payload = {
        name: inviteForm.name.trim(),
        email: inviteForm.email.trim(),
        role: inviteForm.role,
        designation: inviteForm.designation.trim(),
        department: inviteForm.department || null,
        team: inviteForm.team || null,
        skills: inviteForm.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        phoneNumber: inviteForm.phoneNumber.trim(),
      };
      const result = await inviteEmployee(payload);
      setInviteResult(result);
      setIsInviteOpen(false);
      setInviteForm({
        name: '',
        email: '',
        role: 'EMPLOYEE',
        designation: '',
        department: '',
        team: '',
        skills: '',
        phoneNumber: '',
      });
      await fetchDirectory();
    } catch (error) {
      setInviteSubmitError(getApiErrorMessage(error, 'Failed to invite employee.'));
    } finally {
      setIsInviting(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Employee Directory</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Browse company personnel, departments, teams, and role assignments.
            </p>
          </div>

          {isManager && (
            <button
              type="button"
              onClick={() => setIsInviteOpen(true)}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors self-start sm:self-auto"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Invite Employee</span>
            </button>
          )}
        </div>

        {inviteResult && (
          <div className="bg-primary-soft border border-primary/20 rounded-lg p-4 flex items-start justify-between gap-4 text-sm">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium text-ink">
                  Invitation created for {inviteResult.employee?.name} ({inviteResult.employee?.email})
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  Share this one-time activation link:{' '}
                  <code className="rounded bg-surface px-1.5 py-0.5 border border-border text-ink">
                    /activate?token={inviteResult.invitation?.activationToken}
                  </code>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setInviteResult(null)}
              aria-label="Dismiss invitation banner"
              className="text-ink-secondary hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Search & Filters */}
        <div className="bg-surface border border-border rounded-lg p-3.5 shadow-card flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search employees"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by employee name, email, or ID..."
              className="w-full rounded-md border border-border bg-canvas pl-9 pr-3 py-2 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by department"
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by team"
              value={team}
              onChange={(e) => {
                setTeam(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
            >
              <option value="">All teams</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by employment status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="on_leave">On Leave</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              <span>Loading employees...</span>
            </div>
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-6 shadow-card flex items-center justify-between gap-4"
          >
            <div className="flex items-start gap-2.5 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={fetchDirectory}
              className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink"
            >
              Retry
            </button>
          </div>
        ) : employees.length === 0 ? (
          <div className="bg-surface border border-border rounded-lg p-10 text-center shadow-card">
            <Users className="h-6 w-6 text-ink-secondary mx-auto" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-ink">No employees found</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Try clearing your search or department filters.
            </p>
          </div>
        ) : (
          <div className="bg-surface border border-border rounded-lg shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-canvas/70 text-xs font-medium uppercase tracking-wider text-ink-secondary">
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Department / Team</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  {employees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-canvas/50 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          to={`/employees/${emp.id}`}
                          className="font-medium text-ink hover:text-primary block"
                        >
                          {emp.name}
                        </Link>
                        <span className="text-xs text-ink-secondary">
                          {emp.designation || emp.email}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-ink-secondary">
                        {emp.employeeId}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                            emp.role === 'MANAGER'
                              ? 'bg-primary-soft text-primary'
                              : 'bg-sidebar text-ink-secondary'
                          }`}
                        >
                          {emp.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-secondary">
                        <div>{emp.department?.name || 'Unassigned'}</div>
                        {emp.team?.name && <div>{emp.team.name}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-xs font-medium capitalize ${
                            STATUS_BADGE[emp.employmentStatus] || STATUS_BADGE.active
                          }`}
                        >
                          {emp.employmentStatus === 'on_leave' ? 'On Leave' : emp.employmentStatus}
                        </span>
                        {emp.accountStatus === 'invited' && (
                          <span className="ml-1.5 text-[11px] text-amber-700 font-medium">
                            (Invited)
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
                <span className="text-ink-secondary">
                  Page <strong className="text-ink">{pagination.page}</strong> of{' '}
                  <strong className="text-ink">{pagination.totalPages}</strong> ({pagination.total}{' '}
                  employees)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage(pagination.page - 1)}
                    className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage(pagination.page + 1)}
                    className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Invite Employee Modal (Manager Only) */}
      {isInviteOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-employee-title"
        >
          <div className="w-full max-w-lg bg-surface border border-border rounded-lg shadow-card max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h2 id="invite-employee-title" className="text-base font-semibold text-ink">
                Invite Employee
              </h2>
              <button
                type="button"
                onClick={() => setIsInviteOpen(false)}
                aria-label="Close invite modal"
                className="rounded p-1 text-ink-secondary hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleInviteSubmit} noValidate className="p-6 space-y-4">
              {inviteSubmitError && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                >
                  {inviteSubmitError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="emp-name" className="block text-sm font-medium text-ink mb-1">
                    Full name
                  </label>
                  <input
                    id="emp-name"
                    type="text"
                    value={inviteForm.name}
                    onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                  />
                  {inviteErrors.name && (
                    <p className="mt-1 text-xs text-red-600">{inviteErrors.name}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="emp-email" className="block text-sm font-medium text-ink mb-1">
                    Work email
                  </label>
                  <input
                    id="emp-email"
                    type="email"
                    value={inviteForm.email}
                    onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                  />
                  {inviteErrors.email && (
                    <p className="mt-1 text-xs text-red-600">{inviteErrors.email}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="emp-role" className="block text-sm font-medium text-ink mb-1">
                    Role
                  </label>
                  <select
                    id="emp-role"
                    value={inviteForm.role}
                    onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                  >
                    <option value="EMPLOYEE">EMPLOYEE</option>
                    <option value="MANAGER">MANAGER</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="emp-designation"
                    className="block text-sm font-medium text-ink mb-1"
                  >
                    Designation
                  </label>
                  <input
                    id="emp-designation"
                    type="text"
                    value={inviteForm.designation}
                    onChange={(e) => setInviteForm({ ...inviteForm, designation: e.target.value })}
                    placeholder="e.g. Backend Engineer"
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="emp-dept" className="block text-sm font-medium text-ink mb-1">
                    Department
                  </label>
                  <select
                    id="emp-dept"
                    value={inviteForm.department}
                    onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })}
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
                  <label htmlFor="emp-team" className="block text-sm font-medium text-ink mb-1">
                    Team
                  </label>
                  <select
                    id="emp-team"
                    value={inviteForm.team}
                    onChange={(e) => setInviteForm({ ...inviteForm, team: e.target.value })}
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

              <div>
                <label htmlFor="emp-skills" className="block text-sm font-medium text-ink mb-1">
                  Skills (comma-separated)
                </label>
                <input
                  id="emp-skills"
                  type="text"
                  value={inviteForm.skills}
                  onChange={(e) => setInviteForm({ ...inviteForm, skills: e.target.value })}
                  placeholder="React, Node.js, MongoDB"
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsInviteOpen(false)}
                  className="rounded-md border border-border px-4 py-2 text-sm font-medium text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isInviting}
                  className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {isInviting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>{isInviting ? 'Sending...' : 'Send invite'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
