import { useState } from 'react';
import TaskCard from './TaskCard';

export default function TaskColumn({
  status,
  label,
  tasks,
  onSelectTask,
  onMoveTask,
  updatingTaskId,
}) {
  const [isDragOver, setIsDragOver] = useState(false);

  function handleDragOver(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (!isDragOver) setIsDragOver(true);
  }

  function handleDragLeave() {
    setIsDragOver(false);
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragOver(false);
    const taskId = event.dataTransfer.getData('text/plain');
    if (taskId) {
      onMoveTask(taskId, status);
    }
  }

  return (
    <section
      aria-label={`${label} column`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`rounded-lg border p-3.5 flex flex-col min-h-[24rem] transition-colors ${
        isDragOver ? 'bg-primary-soft/60 border-primary/50' : 'bg-sidebar/70 border-border'
      }`}
    >
      <div className="flex items-center justify-between mb-3 px-1">
        <h2 className="text-sm font-semibold text-ink">{label}</h2>
        <span className="rounded bg-surface border border-border px-2 py-0.5 text-xs font-medium text-ink-secondary">
          {tasks.length}
        </span>
      </div>

      <div className="space-y-2.5 flex-1">
        {tasks.length === 0 ? (
          <div className="rounded-md border border-dashed border-border bg-surface/50 px-3 py-6 text-center text-xs text-ink-secondary">
            No tasks in {label}
          </div>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onSelect={onSelectTask}
              onStatusChange={onMoveTask}
              isUpdating={updatingTaskId === task.id}
            />
          ))
        )}
      </div>
    </section>
  );
}
