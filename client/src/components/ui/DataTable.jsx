import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import { TableSkeleton } from './Skeleton';

function getSortValue(row, col) {
  if (typeof col.sortValue === 'function') return col.sortValue(row);
  if (col.sortKey) return row[col.sortKey];
  return row[col.key];
}

export default function DataTable({
  columns = [],
  rows = [],
  getRowKey = (row, idx) => row.id || row._id || idx,
  isLoading = false,
  errorMessage = '',
  onRetry,
  emptyTitle = 'No matching records',
  emptyDescription = '',
  emptyIcon,
  emptyAction = null,
  pagination = null,
  onPageChange,
  onRowClick,
  ariaLabel = 'Data table',
}) {
  const [sortState, setSortState] = useState({ key: null, direction: 'asc' });

  function handleSort(col) {
    if (!col.sortable) return;
    setSortState((prev) => {
      if (prev.key !== col.key) return { key: col.key, direction: 'asc' };
      if (prev.direction === 'asc') return { key: col.key, direction: 'desc' };
      return { key: null, direction: 'asc' };
    });
  }

  const sortedRows = useMemo(() => {
    if (!sortState.key) return rows;
    const col = columns.find((c) => c.key === sortState.key);
    if (!col) return rows;

    const factor = sortState.direction === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const valA = getSortValue(a, col);
      const valB = getSortValue(b, col);

      if (valA === valB) return 0;
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;

      if (typeof valA === 'number' && typeof valB === 'number') {
        return (valA - valB) * factor;
      }

      return String(valA).localeCompare(String(valB), undefined, { numeric: true }) * factor;
    });
  }, [rows, columns, sortState]);

  if (isLoading) {
    return <TableSkeleton rows={5} columns={Math.max(4, columns.length)} />;
  }

  if (errorMessage) {
    return <ErrorState message={errorMessage} onRetry={onRetry} />;
  }

  if (!rows || rows.length === 0) {
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className="bg-surface border border-border rounded-lg shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table aria-label={ariaLabel} className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-subtle/70 text-[11.5px] font-semibold uppercase tracking-wider text-ink-secondary">
              {columns.map((col) => {
                const alignClass =
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                      ? 'text-center'
                      : 'text-left';
                const isSorted = sortState.key === col.key;

                return (
                  <th key={col.key} className={`px-4 py-2.5 whitespace-nowrap ${alignClass}`}>
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col)}
                        className={`inline-flex items-center gap-1 font-semibold uppercase tracking-wider hover:text-ink transition-colors duration-150 ${
                          col.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{col.label}</span>
                        {isSorted ? (
                          sortState.direction === 'asc' ? (
                            <ArrowUp className="h-3 w-3 text-primary-ink" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-primary-ink" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-50" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-border text-[13.5px]">
            {sortedRows.map((row, idx) => (
              <tr
                key={getRowKey(row, idx)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition-colors duration-150 hover:bg-hover/80 ${
                  onRowClick ? 'cursor-pointer' : ''
                }`}
              >
                {columns.map((col) => {
                  const alignClass =
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left';
                  return (
                    <td
                      key={col.key}
                      className={`px-4 py-2.5 ${alignClass} ${col.cellClassName || ''}`}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && pagination.totalPages > 1 && onPageChange && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 border-t border-border text-xs text-ink-secondary bg-surface">
          <span>
            Page <strong className="text-ink">{pagination.page}</strong> of{' '}
            <strong className="text-ink">{pagination.totalPages}</strong>
            {typeof pagination.total === 'number' ? ` · ${pagination.total} total` : ''}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink shadow-xs hover:bg-hover transition-colors duration-150 disabled:opacity-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange(pagination.page + 1)}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink shadow-xs hover:bg-hover transition-colors duration-150 disabled:opacity-50"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
