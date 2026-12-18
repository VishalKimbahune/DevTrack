import {
  Activity as ActivityIcon,
  Bug,
  CheckSquare,
  Clock,
  FileText,
  Flag,
  FolderKanban,
  TriangleAlert,
} from 'lucide-react';
import { formatProjectDate } from '../projects/projectMeta';

const ENTITY_ICONS = {
  project: FolderKanban,
  task: CheckSquare,
  issue: Bug,
  timesheet: Clock,
  milestone: Flag,
  risk: TriangleAlert,
  document: FileText,
};

export default function RecentActivity({ activities = [] }) {
  return (
    <section className="bg-surface border border-border rounded-xl p-5 shadow-card space-y-4">
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Recent Activity</h2>
        <p className="text-xs text-ink-secondary mt-0.5">
          Latest updates across your accessible projects
        </p>
      </div>

      {activities.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-6 text-center bg-subtle/40">
          <ActivityIcon className="h-5 w-5 text-ink-muted mx-auto" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-ink">No recent activity</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Project, task, and issue updates will appear here automatically.
          </p>
        </div>
      ) : (
        <ul className="space-y-3 max-h-[340px] overflow-y-auto pr-2">
          {activities.map((activity) => {
            const Icon = ENTITY_ICONS[activity.entityType] || ActivityIcon;
            return (
              <li
                key={activity.id}
                className="flex items-start gap-3 pb-3 border-b border-border/80 last:border-b-0 last:pb-0"
              >
                <div className="h-7 w-7 rounded-lg bg-primary-soft border border-primary/15 text-primary-ink flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-ink leading-snug">{activity.description}</p>
                  <p className="mt-0.5 text-[11.5px] text-ink-secondary">
                    {activity.user?.name || 'User'} · {activity.project?.name || 'Project'} ·{' '}
                    {formatProjectDate(activity.createdAt)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
