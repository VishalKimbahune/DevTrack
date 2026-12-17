import { Calendar, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatProjectDate, ProjectStatusBadge } from './projectMeta';

export default function ProjectCard({ project, currentUserId }) {
  const isOwner = project.owner?.id === currentUserId || project.owner?._id === currentUserId;
  const memberCount = Array.isArray(project.members) ? project.members.length + 1 : 1;

  return (
    <Link
      to={`/projects/${project.id}`}
      className="block bg-surface border border-border rounded-lg p-5 shadow-card hover:border-primary/40 transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-ink truncate">{project.name}</h3>
          <p className="mt-1 text-xs text-ink-secondary">
            {isOwner ? 'Owner' : `Shared by ${project.owner?.name || 'Owner'}`}
          </p>
        </div>
        <ProjectStatusBadge status={project.status} />
      </div>

      <p className="mt-3 text-sm text-ink-secondary line-clamp-2 min-h-[2.5rem]">
        {project.description || 'No description provided.'}
      </p>

      <div className="mt-4 pt-3.5 border-t border-border flex items-center justify-between text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {memberCount} {memberCount === 1 ? 'member' : 'members'}
          </span>
        </span>

        <span className="inline-flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {project.dueDate ? `Due ${formatProjectDate(project.dueDate)}` : 'No due date'}
          </span>
        </span>
      </div>
    </Link>
  );
}
