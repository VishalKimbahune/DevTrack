import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, ShieldAlert } from 'lucide-react';
import AppShell from '../components/AppShell';
import { formatProjectDate } from '../components/projects/projectMeta';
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

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Activity &amp; Audit Logs
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Company-wide governance trail across projects, tasks, issues, and workforce changes.
            </p>
          </div>

          <select
            aria-label="Filter audit logs by entity"
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink self-start sm:self-auto"
          >
            <option value="">All entities</option>
            <option value="project">Projects</option>
            <option value="task">Tasks</option>
            <option value="issue">Issues</option>
            <option value="employee">Employees</option>
            <option value="department">Departments</option>
            <option value="team">Teams</option>
          </select>
        </div>

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <div className="flex items-center gap-2 text-sm text-ink-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              <span>Loading audit logs...</span>
            </div>
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-5 text-sm text-red-700 flex items-center gap-2"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="bg-surface border border-border rounded-lg p-10 text-center shadow-card">
            <ShieldAlert className="h-6 w-6 text-ink-secondary mx-auto" aria-hidden="true" />
            <p className="mt-3 text-sm text-ink-secondary">No audit entries recorded yet.</p>
          </div>
        ) : (
          <div className="bg-surface border border-border rounded-lg shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-canvas/70 text-xs font-medium uppercase tracking-wider text-ink-secondary">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-canvas/50">
                      <td className="px-4 py-3 text-xs text-ink-secondary whitespace-nowrap">
                        {formatProjectDate(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-medium text-ink block">{log.user?.name || 'System'}</span>
                        <span className="text-ink-secondary">{log.user?.role}</span>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-primary">{log.action}</td>
                      <td className="px-4 py-3 text-xs capitalize text-ink-secondary">
                        {log.entityType}
                      </td>
                      <td className="px-4 py-3 text-sm text-ink">{log.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
                <span className="text-ink-secondary">
                  Page <strong className="text-ink">{pagination.page}</strong> of{' '}
                  <strong className="text-ink">{pagination.totalPages}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage(pagination.page - 1)}
                    className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1 text-xs disabled:opacity-50"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage(pagination.page + 1)}
                    className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1 text-xs disabled:opacity-50"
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
    </AppShell>
  );
}
