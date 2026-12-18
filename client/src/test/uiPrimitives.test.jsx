import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import {
  Avatar,
  Badge,
  Button,
  ChartContainer,
  ConfirmDialog,
  DataTable,
  DatePicker,
  EmptyState,
  ErrorState,
  Input,
  KpiCard,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
  Tabs,
  Tooltip,
} from '../components/ui';

describe('Stage 2 Shared UI Primitives (Keylight Design Tokens)', () => {
  it('renders Button variants, sizes, and loading disabled state cleanly', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <div>
        <Button variant="primary" onClick={onClick}>
          Primary Action
        </Button>
        <Button variant="ink">Dark Action</Button>
        <Button variant="secondary" size="sm">
          Secondary
        </Button>
        <Button variant="danger" isLoading>
          Saving
        </Button>
      </div>
    );

    const primary = screen.getByRole('button', { name: 'Primary Action' });
    const dark = screen.getByRole('button', { name: 'Dark Action' });
    const saving = screen.getByRole('button', { name: 'Saving' });

    expect(primary).toHaveClass('bg-primary', 'rounded-lg');
    expect(dark).toHaveClass('bg-cta', 'text-nav-text', 'rounded-lg');
    expect(saving).toBeDisabled();

    await user.click(primary);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders Input, Select, and DatePicker with accessible labels and error states', () => {
    render(
      <div>
        <Input id="email" label="Work Email" placeholder="name@company.com" error="Invalid email" />
        <Select
          id="role"
          label="Role"
          defaultValue="EMPLOYEE"
          options={[
            { value: 'MANAGER', label: 'Manager' },
            { value: 'EMPLOYEE', label: 'Employee' },
          ]}
        />
        <DatePicker id="due" label="Due Date" defaultValue="2026-12-25" />
      </div>
    );

    const email = screen.getByLabelText('Work Email');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveClass('rounded-lg', 'border-danger');
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid email');

    const role = screen.getByLabelText('Role');
    expect(role).toHaveValue('EMPLOYEE');
    expect(role).toHaveClass('rounded-lg', 'border-border');

    const due = screen.getByLabelText('Due Date');
    expect(due).toHaveValue('2026-12-25');
    expect(due).toHaveClass('rounded-lg');
  });

  it('renders Badge tones, Avatar initials fallback, KpiCard, ProgressBar, and PageHeader', () => {
    render(
      <MemoryRouter>
        <PageHeader title="Operations" description="Workspace overview" badge={<Badge tone="primary">Live</Badge>} />
        <Badge tone="success">Active</Badge>
        <Avatar name="Vishal Kimbahune" />
        <KpiCard label="Open Tasks" value={14} helper="3 due today" tone="blue" to="/tasks" />
        <ProgressBar value={65} label="Completion" showPercent />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Operations' })).toBeInTheDocument();
    expect(screen.getByText('Live')).toHaveClass('bg-primary-soft', 'text-primary-ink', 'rounded-md');
    expect(screen.getByText('Active')).toHaveClass('bg-teal-soft', 'text-teal');
    expect(screen.getByText('VK')).toHaveClass('bg-nav', 'text-nav-text', 'rounded-lg');
    expect(screen.getByRole('link', { name: /Open Tasks/i })).toHaveAttribute('href', '/tasks');
    expect(screen.getByRole('progressbar', { name: 'Completion' })).toHaveAttribute('aria-valuenow', '65');
  });

  it('renders DataTable with sorting and pagination controls', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();

    render(
      <DataTable
        columns={[
          { key: 'name', label: 'Project', sortable: true },
          { key: 'count', label: 'Tasks', align: 'right', sortable: true },
        ]}
        rows={[
          { id: '1', name: 'Beta', count: 5 },
          { id: '2', name: 'Alpha', count: 12 },
        ]}
        pagination={{ page: 1, totalPages: 2, total: 10 }}
        onPageChange={onPageChange}
      />
    );

    const sortBtn = screen.getByRole('button', { name: /Project/i });
    await user.click(sortBtn);

    const cells = screen.getAllByRole('cell');
    expect(cells[0]).toHaveTextContent('Alpha');

    await user.click(screen.getByRole('button', { name: /Next/i }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('renders Tabs, Modal, ConfirmDialog, EmptyState, ErrorState, ChartContainer, and Tooltip', async () => {
    const user = userEvent.setup();
    const onTabChange = vi.fn();
    const onCloseModal = vi.fn();
    const onConfirm = vi.fn();
    const onRetry = vi.fn();

    render(
      <div>
        <Tabs
          tabs={[
            { id: 'overview', label: 'Overview', count: 3 },
            { id: 'tasks', label: 'Tasks' },
          ]}
          activeTab="overview"
          onChange={onTabChange}
        />
        <Modal isOpen title="Inspect Modal" subtitle="Sub details" onClose={onCloseModal}>
          <p>Modal content</p>
        </Modal>
        <ConfirmDialog
          isOpen
          title="Delete record"
          message="This cannot be undone."
          onConfirm={onConfirm}
          onClose={vi.fn()}
        />
        <EmptyState title="No items" description="Nothing found." />
        <ErrorState message="Failed request" onRetry={onRetry} />
        <ChartContainer title="Velocity" isEmpty emptyText="No velocity data." />
        <Tooltip content="Helper tip">
          <span>Hover target</span>
        </Tooltip>
      </div>
    );

    await user.click(screen.getByRole('tab', { name: /Tasks/i }));
    expect(onTabChange).toHaveBeenCalledWith('tasks');

    await user.click(screen.getByRole('button', { name: 'Close Inspect Modal' }));
    expect(onCloseModal).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    expect(screen.getByText('No items')).toBeInTheDocument();
    expect(screen.getByText('No velocity data.')).toBeInTheDocument();
    expect(screen.getByRole('tooltip')).toHaveTextContent('Helper tip');
  });
});
