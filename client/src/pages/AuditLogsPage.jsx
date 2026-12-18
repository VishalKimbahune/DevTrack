import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import AppShell from '../components/AppShell';
import { formatProjectDate } from '../components/projects/projectMeta';
import { Badge, DataTable, PageHeader } from '../components/ui';
import { listAuditLogs } from '../services/auditService';
import { getApiErrorMessage } from '../services/authService';

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const result = await listAuditLogs({
        entityType: entityType || undefined,
        page,
        limit: 25,
      });
      setLogs(result.logs || []);
      setPagination(result.pagination);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to load audit logs.'));
    } finally {
      setIsLoading(false);
    }
  }, [entityType, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const columns = [
    {
      key: 'createdAt',
      label: 'Date',
      sortable: true,
      render: (log) => (
        <span className="text-xs text-ink-secondary whitespace-nowrap">
          {formatProjectDate(log.createdAt)}
        </span>
      ),
    },
    {
      key: 'user',
      label: 'Actor',
      sortable: true,
      sortValue: (log) => log.user?.name || 'System',
      render: (log) => (
        <div className="text-xs">
          <span className="font-medium text-ink block">{log.user?.name || 'System'}</span>
          <span className="text-ink-secondary">{log.user?.role}</span>
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      sortable: true,
      render: (log) => (
        <span className="text-xs font-mono text-primary">{log.action}</span>
      ),
    },
    {
      key: 'entityType',
      label: 'Entity',
      sortable: true,
      render: (log) => (
        <Badge tone="neutral" className="capitalize">
          {log.entityType}
        </Badge>
      ),
    },
    {
      key: 'description',
      label: 'Description',
      sortable: true,
      render: (log) => <span className="text-sm text-ink">{log.description}</span>,
    },
  ];

  return (
    <AppShell>
      <div className="max-w-[1440px] mx-auto space-y-5">
        <PageHeader
          title="Activity & Audit Logs"
          description="Company-wide governance trail across projects, tasks, issues, timesheets, and workforce changes."
          actions={
            <select
              aria-label="Filter audit logs by entity"
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-border bg-surface px-3 text-[13px] text-ink focus:border-primary focus:outline-none"
            >
              <option value="">All entities</option>
              <option value="project">Projects</option>
              <option value="task">Tasks</option>
              <option value="issue">Issues</option>
              <option value="milestone">Milestones</option>
              <option value="risk">Risks</option>
              <option value="document">Documents</option>
              <option value="timesheet">Timesheets</option>
              <option value="employee">Employees</option>
              <option value="department">Departments</option>
              <option value="team">Teams</option>
            </select>
          }
        />

        <DataTable
          ariaLabel="Audit logs table"
          columns={columns}
          rows={logs}
          isLoading={isLoading}
          errorMessage={errorMessage}
          onRetry={loadLogs}
          emptyIcon={ShieldAlert}
          emptyTitle="No audit entries recorded yet."
          emptyDescription="Manager and employee actions across DevTrack will appear in this log."
          pagination={pagination}
          onPageChange={setPage}
        />
      </div>
    </AppShell>
  );
}
