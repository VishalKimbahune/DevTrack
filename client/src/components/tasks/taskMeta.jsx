export const TASK_STATUS_COLUMNS = [
  { value: 'todo', label: 'To Do' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'in-review', label: 'In Review' },
  { value: 'done', label: 'Done' },
];

export const TASK_PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

const PRIORITY_BADGE_MAP = {
  low: 'bg-sidebar text-ink-secondary border-border',
  medium: 'bg-primary-soft text-primary border-primary/20',
  high: 'bg-amber-50 text-amber-800 border-amber-200',
  urgent: 'bg-red-50 text-red-700 border-red-200',
};

const PRIORITY_LABEL_MAP = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

const STATUS_LABEL_MAP = {
  todo: 'To Do',
  'in-progress': 'In Progress',
  'in-review': 'In Review',
  done: 'Done',
};

export function getProjectParticipants(project) {
  if (!project) return [];
  const participants = [];
  if (project.owner) {
    participants.push(project.owner);
  }
  if (Array.isArray(project.members)) {
    for (const member of project.members) {
      if (member) participants.push(member);
    }
  }
  return participants;
}

export function TaskPriorityBadge({ priority }) {
  const classes = PRIORITY_BADGE_MAP[priority] || PRIORITY_BADGE_MAP.medium;
  const label = PRIORITY_LABEL_MAP[priority] || priority;

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${classes}`}
    >
      {label}
    </span>
  );
}

export function getStatusLabel(status) {
  return STATUS_LABEL_MAP[status] || status;
}
