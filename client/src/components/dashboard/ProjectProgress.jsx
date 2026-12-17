import { FolderKanban } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ProjectStatusBadge } from '../projects/projectMeta';

export default function ProjectProgress({ projects = [] }) {
  return (
    <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-ink">Project Progress</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Completion rate based on completed vs. pending tasks
          </p>
        </div>
        <Link to="/projects" className="text-xs font-medium text-primary hover:underline">
          View all
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="border border-dashed border-border rounded-md p-6 text-center bg-canvas/50">
          <FolderKanban className="h-5 w-5 text-ink-secondary mx-auto" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-ink">No projects to track yet</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Create a project to monitor completion progress here.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {projects.map((project) => (
            <li key={project.id} className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex items-center gap-2">
                  <Link
                    to={`/projects/${project.id}`}
                    className="text-sm font-medium text-ink hover:text-primary truncate"
                  >
                    {project.name}
                  </Link>
                  <ProjectStatusBadge status={project.status} />
                </div>

                <span className="text-xs font-medium text-ink tabular-nums shrink-0">
                  {project.progressPercentage}%
                </span>
              </div>

              <div
                role="progressbar"
                aria-label={`${project.name} progress`}
                aria-valuenow={project.progressPercentage}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 w-full rounded-full bg-sidebar overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${project.progressPercentage}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-ink-secondary">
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
