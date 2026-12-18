import { Bug, Lightbulb, Wrench } from 'lucide-react';

export const ISSUE_TYPE_OPTIONS = [
  { value: 'bug', label: 'Bug' },
  { value: 'feature', label: 'Feature' },
  { value: 'improvement', label: 'Improvement' },
];

export const ISSUE_SEVERITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
];

export const ISSUE_STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

const TYPE_META = {
  bug: {
    label: 'Bug',
    icon: Bug,
    classes: 'bg-danger-soft text-danger border-danger/25',
  },
  feature: {
    label: 'Feature',
    icon: Lightbulb,
    classes: 'bg-primary-soft text-primary border-primary/25',
  },
  improvement: {
    label: 'Improvement',
    icon: Wrench,
    classes: 'bg-subtle text-ink-secondary border-border',
  },
};

const SEVERITY_BADGE_MAP = {
  low: 'bg-subtle text-ink-secondary border-border',
  medium: 'bg-primary-soft text-primary border-primary/25',
  high: 'bg-warning-soft text-warning border-warning/25',
  critical: 'bg-danger-soft text-danger border-danger/25',
};

const STATUS_BADGE_MAP = {
  open: 'bg-warning-soft text-warning border-warning/25',
  'in-progress': 'bg-primary-soft text-primary border-primary/25',
  resolved: 'bg-teal-soft text-teal border-teal/25',
  closed: 'bg-subtle text-ink-secondary border-border',
};

const LABEL_MAP = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
  open: 'Open',
  'in-progress': 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

export function IssueTypeBadge({ type }) {
  const meta = TYPE_META[type] || TYPE_META.bug;
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${meta.classes}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export function IssueSeverityBadge({ severity }) {
  const classes = SEVERITY_BADGE_MAP[severity] || SEVERITY_BADGE_MAP.medium;
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${classes}`}
    >
      {LABEL_MAP[severity] || severity}
    </span>
  );
}

export function IssueStatusBadge({ status }) {
  const classes = STATUS_BADGE_MAP[status] || STATUS_BADGE_MAP.open;
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${classes}`}
    >
      {LABEL_MAP[status] || status}
    </span>
  );
}
