import { FolderKanban } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ProjectStatusBadge } from '../projects/projectMeta';
import { ProgressBar } from '../ui';

export default function ProjectProgress({ projects = [] }) {
  return (
    <section className="bg-surface border border-border rounded-xl p-5 shadow-card space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
            Project Progress
          </h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Completion rate based on completed vs. pending tasks
          </p>
        </div>
        <Link to="/projects" className="text-xs font-medium text-primary-ink hover:underline">
          View all
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-6 text-center bg-subtle/40">
          <FolderKanban className="h-5 w-5 text-ink-muted mx-auto" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-ink">No projects to track yet</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Create a project to monitor completion progress here.
          </p>
        </div>
      ) : (
        <ul className="space-y-4 max-h-[320px] overflow-y-auto pr-1">
          {projects.map((project) => (
            <li key={project.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex items-center gap-2">
                  <Link
                    to={`/projects/${project.id}`}
                    className="text-[13.5px] font-medium text-ink hover:text-primary-ink truncate transition-colors duration-150"
                  >
                    {project.name}
                  </Link>
                  <ProjectStatusBadge status={project.status} />
                </div>

                <span className="text-xs font-semibold text-ink tabular-nums shrink-0">
                  {project.progressPercentage}%
                </span>
              </div>

              <ProgressBar
                value={project.progressPercentage}
                label={`${project.name} progress`}
                tone={project.progressPercentage === 100 ? 'teal' : 'primary'}
                size="sm"
              />

              <div className="flex items-center justify-between text-[11.5px] text-ink-secondary">
                <span>
                  {project.completedTasks} completed / {project.pendingTasks} pending
                </span>
                <span>{project.totalTasks} total tasks</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
