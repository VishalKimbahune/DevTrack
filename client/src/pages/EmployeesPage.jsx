import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  LayoutGrid,
  Loader2,
  Search,
  Table2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  ErrorState,
  Modal,
  PageHeader,
  TableSkeleton,
} from '../components/ui';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import { inviteEmployee, listEmployees } from '../services/employeeService';
import { listDepartments, listTeams } from '../services/organizationService';

export default function EmployeesPage() {
  const { isManager } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [employees, setEmployees] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [departments, setDepartments] = useState([]);
  const [teams, setTeams] = useState([]);

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [department, setDepartment] = useState('');
  const [team, setTeam] = useState('');
  const [status, setStatus] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [viewMode, setViewMode] = useState('table');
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
      .catch(() => {});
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
        role: roleFilter || undefined,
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
  }, [search, department, team, status, roleFilter, page]);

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
      <div className="max-w-[1440px] mx-auto space-y-5">
        <PageHeader
          title="Employee Directory"
          description="Browse company personnel, organizational assignments, roles, and active status."
          badge={
            <Badge tone="primary" className="tabular-nums">
              {pagination.total} people
            </Badge>
          }
          actions={
            <>
              <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
                <button
                  type="button"
                  aria-label="Table view"
                  aria-pressed={viewMode === 'table'}
                  onClick={() => setViewMode('table')}
                  className={`rounded px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                    viewMode === 'table'
                      ? 'bg-primary-soft text-primary'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Table</span>
                </button>
                <button
                  type="button"
                  aria-label="Cards view"
                  aria-pressed={viewMode === 'cards'}
                  onClick={() => setViewMode('cards')}
                  className={`rounded px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                    viewMode === 'cards'
                      ? 'bg-primary-soft text-primary'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cards</span>
                </button>
              </div>

              {isManager && (
                <Button size="md" onClick={() => setIsInviteOpen(true)}>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Invite Employee</span>
                </Button>
              )}
            </>
          }
        />

        {inviteResult && (
          <div className="bg-teal-soft border border-teal/30 rounded-lg p-4 flex items-start justify-between gap-4 text-sm">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-teal mt-0.5 shrink-0" aria-hidden="true" />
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

        {/* Toolbar */}
        <div className="bg-surface border border-border rounded-lg p-3 shadow-card flex flex-col lg:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
              className="w-full h-9 rounded-md border border-border bg-canvas pl-9 pr-3 text-[13.5px] text-ink placeholder:text-ink-muted focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by department"
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-border bg-surface px-3 text-[13px] text-ink focus:border-primary focus:outline-none"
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
              className="h-9 rounded-md border border-border bg-surface px-3 text-[13px] text-ink focus:border-primary focus:outline-none"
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
              className="h-9 rounded-md border border-border bg-surface px-3 text-[13px] text-ink focus:border-primary focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="on_leave">On Leave</option>
              <option value="inactive">Inactive</option>
            </select>

            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-border bg-surface px-3 text-[13px] text-ink focus:border-primary focus:outline-none"
            >
              <option value="">All roles</option>
              <option value="MANAGER">Manager</option>
              <option value="EMPLOYEE">Employee</option>
            </select>
          </div>
        </div>

        {viewMode === 'table' ? (
          <DataTable
            ariaLabel="Employee directory table"
            isLoading={isLoading}
            errorMessage={errorMessage}
            onRetry={fetchDirectory}
            rows={employees}
            pagination={pagination}
            onPageChange={setPage}
            onRowClick={(emp) => navigate(`/employees/${emp.id}`)}
            emptyIcon={Users}
            emptyTitle="No employees found"
            emptyDescription="Try clearing your search or department filters."
            columns={[
              {
                key: 'name',
                label: 'Employee',
                sortable: true,
                render: (emp) => (
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={emp.name} src={emp.profileImageUrl} size="sm" />
                    <div className="min-w-0">
                      <Link
                        to={`/employees/${emp.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-medium text-ink hover:text-primary block truncate"
                      >
                        {emp.name}
                      </Link>
                      <span className="text-xs text-ink-secondary block truncate">
                        {emp.email}
                      </span>
                    </div>
                  </div>
                ),
              },
              {
                key: 'employeeId',
                label: 'Employee ID',
                sortable: true,
                render: (emp) => (
                  <span className="text-xs font-mono text-ink-secondary">{emp.employeeId}</span>
                ),
              },
              {
                key: 'designation',
                label: 'Designation',
                sortable: true,
                render: (emp) => (
                  <span className="text-xs text-ink-secondary">
                    {emp.designation || 'Team Member'}
                  </span>
                ),
              },
              {
                key: 'role',
                label: 'Role',
                sortable: true,
                render: (emp) => (
                  <Badge tone={emp.role === 'MANAGER' ? 'primary' : 'neutral'}>{emp.role}</Badge>
                ),
              },
              {
                key: 'department',
                label: 'Department / Team',
                sortable: true,
                sortValue: (emp) => emp.department?.name || '',
                render: (emp) => (
                  <div className="text-xs text-ink-secondary">
                    <div className="text-ink font-medium">{emp.department?.name || 'Unassigned'}</div>
                    {emp.team?.name && <div>{emp.team.name}</div>}
                  </div>
                ),
              },
              {
                key: 'employmentStatus',
                label: 'Status',
                sortable: true,
                render: (emp) => (
                  <div className="flex items-center gap-1.5">
                    <Badge
                      tone={
                        emp.employmentStatus === 'active'
                          ? 'success'
                          : emp.employmentStatus === 'on_leave'
                            ? 'warning'
                            : 'neutral'
                      }
                      className="capitalize"
                    >
                      {emp.employmentStatus === 'on_leave' ? 'On Leave' : emp.employmentStatus}
                    </Badge>
                    {emp.accountStatus === 'invited' && (
                      <span className="text-[11px] text-warning font-medium">(Invited)</span>
                    )}
                  </div>
                ),
              },
              {
                key: 'action',
                label: 'Profile',
                align: 'right',
                render: (emp) => (
                  <Link
                    to={`/employees/${emp.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <span>View</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                ),
              },
            ]}
          />
        ) : isLoading ? (
          <TableSkeleton rows={4} columns={4} />
        ) : errorMessage ? (
          <ErrorState message={errorMessage} onRetry={fetchDirectory} />
        ) : employees.length === 0 ? (
          <div className="bg-surface border border-border rounded-lg p-10 text-center shadow-card">
            <Users className="h-6 w-6 text-ink-muted mx-auto" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-ink">No employees found</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Try clearing your search or department filters.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {employees.map((emp) => (
              <Link
                key={emp.id}
                to={`/employees/${emp.id}`}
                className="bg-surface border border-border rounded-lg p-4 shadow-card hover:border-primary/50 hover:bg-hover/30 transition-colors flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={emp.name} src={emp.profileImageUrl} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{emp.name}</p>
                      <p className="text-xs text-ink-secondary truncate">{emp.email}</p>
                      {emp.designation && (
                        <p className="text-[11px] text-ink-muted truncate mt-0.5">
                          {emp.designation}
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge tone={emp.role === 'MANAGER' ? 'primary' : 'neutral'}>{emp.role}</Badge>
                </div>

                <div className="pt-2.5 border-t border-border flex items-center justify-between gap-2 text-xs">
                  <div className="text-ink-secondary truncate">
                    <span className="text-ink font-medium">{emp.department?.name || 'Unassigned'}</span>
                    {emp.team?.name ? ` · ${emp.team.name}` : ''}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-[11px] text-ink-muted">{emp.employeeId}</span>
                    <Badge
                      tone={
                        emp.employmentStatus === 'active'
                          ? 'success'
                          : emp.employmentStatus === 'on_leave'
                            ? 'warning'
                            : 'neutral'
                      }
                      className="capitalize"
                    >
                      {emp.employmentStatus === 'on_leave' ? 'On Leave' : emp.employmentStatus}
                    </Badge>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Invite Employee Modal */}
      {isInviteOpen && (
        <Modal
          isOpen={isInviteOpen}
          onClose={() => setIsInviteOpen(false)}
          title="Invite Employee"
          subtitle="Create a workforce profile and generate a one-time account activation token."
          titleId="invite-employee-title"
        >
          <form onSubmit={handleInviteSubmit} noValidate className="space-y-4">
            {inviteSubmitError && (
              <div
                role="alert"
                className="rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
              >
                {inviteSubmitError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="emp-name" className="block text-xs font-medium text-ink mb-1.5">
                  Full name
                </label>
                <input
                  id="emp-name"
                  type="text"
                  value={inviteForm.name}
                  onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                  className="w-full h-9 rounded-md border border-border px-3 text-sm text-ink focus:border-primary focus:outline-none"
                />
                {inviteErrors.name && (
                  <p className="mt-1 text-xs text-danger">{inviteErrors.name}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-email" className="block text-xs font-medium text-ink mb-1.5">
                  Work email
                </label>
                <input
                  id="emp-email"
                  type="email"
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                  className="w-full h-9 rounded-md border border-border px-3 text-sm text-ink focus:border-primary focus:outline-none"
                />
                {inviteErrors.email && (
                  <p className="mt-1 text-xs text-danger">{inviteErrors.email}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="emp-role" className="block text-xs font-medium text-ink mb-1.5">
                  Role
                </label>
                <select
                  id="emp-role"
                  value={inviteForm.role}
                  onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                  className="w-full h-9 rounded-md border border-border px-3 text-sm text-ink focus:border-primary focus:outline-none"
                >
                  <option value="EMPLOYEE">EMPLOYEE</option>
                  <option value="MANAGER">MANAGER</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="emp-designation"
                  className="block text-xs font-medium text-ink mb-1.5"
                >
                  Designation
                </label>
                <input
                  id="emp-designation"
                  type="text"
                  value={inviteForm.designation}
                  onChange={(e) => setInviteForm({ ...inviteForm, designation: e.target.value })}
                  placeholder="e.g. Backend Engineer"
                  className="w-full h-9 rounded-md border border-border px-3 text-sm text-ink focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="emp-dept" className="block text-xs font-medium text-ink mb-1.5">
                  Department
                </label>
                <select
                  id="emp-dept"
                  value={inviteForm.department}
                  onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })}
                  className="w-full h-9 rounded-md border border-border px-3 text-sm text-ink focus:border-primary focus:outline-none"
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
                <label htmlFor="emp-team" className="block text-xs font-medium text-ink mb-1.5">
                  Team
                </label>
                <select
                  id="emp-team"
                  value={inviteForm.team}
                  onChange={(e) => setInviteForm({ ...inviteForm, team: e.target.value })}
                  className="w-full h-9 rounded-md border border-border px-3 text-sm text-ink focus:border-primary focus:outline-none"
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
              <label htmlFor="emp-skills" className="block text-xs font-medium text-ink mb-1.5">
                Skills (comma-separated)
              </label>
              <input
                id="emp-skills"
                type="text"
                value={inviteForm.skills}
                onChange={(e) => setInviteForm({ ...inviteForm, skills: e.target.value })}
                placeholder="React, Node.js, MongoDB"
                className="w-full h-9 rounded-md border border-border px-3 text-sm text-ink focus:border-primary focus:outline-none"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setIsInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={isInviting}>
                {isInviting && <Loader2 className="h-4 w-4 animate-spin hidden" aria-hidden="true" />}
                <span>{isInviting ? 'Sending...' : 'Send invite'}</span>
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
