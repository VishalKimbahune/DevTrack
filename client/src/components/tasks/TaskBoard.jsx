import TaskColumn from './TaskColumn';
import { TASK_STATUS_COLUMNS } from './taskMeta';

export default function TaskBoard({
  tasks,
  onSelectTask,
  onMoveTask,
  updatingTaskId,
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {TASK_STATUS_COLUMNS.map((column) => {
        const columnTasks = tasks.filter((task) => task.status === column.value);
        return (
          <TaskColumn
            key={column.value}
            status={column.value}
            label={column.label}
            tasks={columnTasks}
            onSelectTask={onSelectTask}
            onMoveTask={onMoveTask}
            updatingTaskId={updatingTaskId}
          />
        );
      })}
    </div>
  );
}
