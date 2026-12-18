import { Calendar, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar } from '../ui';
import { formatProjectDate, ProjectStatusBadge } from './projectMeta';

export default function ProjectCard({ project, currentUserId }) {
  const isOwner = project.owner?.id === currentUserId || project.owner?._id === currentUserId;
  const members = Array.isArray(project.members) ? project.members : [];
  const memberCount = members.length + 1;
  const avatarPeople = [project.owner, ...members].filter(Boolean).slice(0, 4);

  return (
    <Link
      to={`/projects/${project.id}`}
      className="flex flex-col justify-between bg-surface border border-border rounded-lg p-4 shadow-card hover:border-primary/50 hover:bg-hover/30 transition-colors"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-ink truncate">{project.name}</h3>
            <p className="mt-0.5 text-xs text-ink-secondary">
              {isOwner ? 'Owned by you' : `Lead: ${project.owner?.name || 'Owner'}`}
            </p>
          </div>
          <ProjectStatusBadge status={project.status} />
        </div>

        <p className="mt-3 text-[13px] text-ink-secondary line-clamp-2 min-h-[2.4rem]">
          {project.description || 'No description provided.'}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-border flex items-center justify-between gap-2 text-xs text-ink-secondary">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex -space-x-1.5 shrink-0">
            {avatarPeople.map((person, idx) => (
              <Avatar
                key={person.id || person._id || idx}
                name={person.name}
                src={person.profileImageUrl}
                size="xs"
                className="ring-2 ring-surface"
              />
            ))}
          </div>
          <span className="inline-flex items-center gap-1 truncate">
            <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>
              {memberCount} {memberCount === 1 ? 'member' : 'members'}
            </span>
          </span>
        </div>

        <span className="inline-flex items-center gap-1 shrink-0">
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {project.dueDate ? `Due ${formatProjectDate(project.dueDate)}` : 'No due date'}
          </span>
        </span>
      </div>
    </Link>
  );
}
