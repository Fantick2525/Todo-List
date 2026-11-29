import React, { useState } from 'react';
import { Task, TaskStatus } from '../../types';
import { TaskCard } from './TaskCard';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { useTasks } from '../../context/TaskContext';

interface KanbanColumnProps {
  status: TaskStatus;
  title: string;
  tasks: Task[];
  dotColor: string;
  isLoading?: boolean;
}

export const KanbanColumn: React.FC<KanbanColumnProps> = ({
  status,
  title,
  tasks,
  dotColor,
  isLoading = false,
}) => {
  const { tasks: allTasks, completeTask, deleteTask, restoreTask, updateTask, emptyTrash, createTask, activeProjectId, pickedTaskIds, moveTasksToStatus } = useTasks();
  const [isDragOver, setIsDragOver] = useState(false);
  const [isQuickAdding, setIsQuickAdding] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickLoading, setQuickLoading] = useState(false);
  const [pendingDeleteTask, setPendingDeleteTask] = useState<Task | null>(null);
  const [pendingDeleteBatchIds, setPendingDeleteBatchIds] = useState<(string | number)[] | null>(null);
  const [isConfirmEmptyTrashOpen, setIsConfirmEmptyTrashOpen] = useState(false);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title || quickLoading) return;
    setQuickLoading(true);
    try {
      await createTask({
        name: title,
        description: '',
        deadline: '',
        priority: 'medium',
        status: 'active',
        project_id: activeProjectId || '',
        subtasks: [],
      });
      setQuickTitle('');
      setIsQuickAdding(false);
    } finally {
      setQuickLoading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);

    const batchJson = e.dataTransfer.getData('application/x-task-ids');
    if (batchJson) {
      try {
        const ids = JSON.parse(batchJson) as (string | number)[];
        if (Array.isArray(ids) && ids.length > 0) {
          if (status === 'deleted') {
            setPendingDeleteBatchIds(ids);
          } else {
            await moveTasksToStatus(ids, status);
          }
          return;
        }
      } catch {
        // fallback to single id
      }
    }

    const draggedId = e.dataTransfer.getData('text/plain');
    if (!draggedId) return;

    const draggedTask = allTasks.find((t) => String(t.id) === draggedId);
    if (!draggedTask || draggedTask.status === status) return;

    if (status === 'completed') {
      await completeTask(draggedTask.id);
    } else if (status === 'deleted') {
      setPendingDeleteTask(draggedTask);
    } else if (status === 'active') {
      if (draggedTask.status === 'deleted') {
        await restoreTask(draggedTask.id);
      } else {
        await updateTask(draggedTask.id, { status: 'active' });
      }
    }
  };

  const handleColumnClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (pickedTaskIds.length === 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, textarea, select, a, label')) return;

    if (status === 'deleted') {
      setPendingDeleteBatchIds(pickedTaskIds);
    } else {
      await moveTasksToStatus(pickedTaskIds, status);
    }
  };

  return (
    <div
      onClick={handleColumnClick}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex-1 min-w-[280px] max-w-[380px] flex flex-col gap-3 rounded-2xl p-2 -m-2 transition-colors ${
        isDragOver
          ? 'bg-blue-50/70 ring-2 ring-[#1d5bd8]/40'
          : pickedTaskIds.length > 0
          ? 'hover:bg-blue-50/50 hover:ring-2 hover:ring-[#1d5bd8]/30'
          : ''
      }`}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between gap-2 mb-1 px-1">
        <div className="flex items-center gap-2">
          <span className={`w-3 h-3 rounded-full ${dotColor} shrink-0`} />
          <h3 className="font-bold text-gray-900 text-base">{title}</h3>
          <span className="bg-[#cbd5e1]/80 text-gray-700 text-xs font-semibold px-2 py-0.5 rounded-full ml-0.5">
            {tasks.length}
          </span>
        </div>

        {status === 'deleted' && tasks.length > 0 && (
          <button
            type="button"
            onClick={() => setIsConfirmEmptyTrashOpen(true)}
            className="text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 px-2.5 py-1 rounded-lg transition-colors"
          >
            Очистить корзину
          </button>
        )}
      </div>

      {/* Task List */}
      <div className="flex flex-col gap-3 min-h-[300px]">
        {(() => {
          const visibleTasks = tasks.filter(
            (t) => !pickedTaskIds.some((id) => String(id) === String(t.id))
          );
          if (isLoading && visibleTasks.length === 0) {
            return (
              <div className="rounded-2xl border border-gray-200/80 bg-white/70 p-6 text-center text-xs font-medium text-gray-400 animate-pulse">
                Загрузка задач...
              </div>
            );
          }
          if (visibleTasks.length === 0) {
            return (
              <div className="rounded-2xl border border-dashed border-gray-300 bg-white/40 p-6 text-center text-xs font-medium text-gray-400">
                Задач пока нет
              </div>
            );
          }
          return visibleTasks.map((task) => <TaskCard key={task.id} task={task} />);
        })()}

        {status === 'active' && pickedTaskIds.length === 0 && (
          isQuickAdding ? (
            <form onSubmit={handleQuickAdd} className="bg-white rounded-2xl border border-[#1d5bd8]/40 p-3 shadow-sm space-y-2">
              <input
                type="text"
                autoFocus
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setIsQuickAdding(false);
                    setQuickTitle('');
                  }
                }}
                placeholder="Название быстрой задачи..."
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#1d5bd8]/30 focus:border-[#1d5bd8]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={quickLoading || !quickTitle.trim()}
                  className="px-3 py-1.5 rounded-lg bg-[#1d5bd8] text-white text-xs font-semibold hover:bg-[#1a50c0] disabled:opacity-50"
                >
                  Добавить
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsQuickAdding(false);
                    setQuickTitle('');
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:bg-gray-100"
                >
                  Отмена
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsQuickAdding(true)}
              className="w-full py-2 rounded-xl border border-dashed border-gray-300 text-xs font-semibold text-gray-500 hover:text-[#1d5bd8] hover:border-[#1d5bd8] hover:bg-white/70 transition-all"
            >
              + Быстрая задача
            </button>
          )
        )}
      </div>

      {/* Подтверждение переноса в корзину (Drag & Drop) */}
      <ConfirmDeleteModal
        isOpen={!!pendingDeleteTask}
        taskName={pendingDeleteTask?.name || ''}
        onConfirm={async () => {
          if (pendingDeleteTask) {
            await deleteTask(pendingDeleteTask.id);
          }
        }}
        onClose={() => setPendingDeleteTask(null)}
      />

      {/* Подтверждение переноса группы задач в корзину */}
      <ConfirmDeleteModal
        isOpen={!!pendingDeleteBatchIds && pendingDeleteBatchIds.length > 0}
        title={`Удалить выбранные задачи (${pendingDeleteBatchIds?.length || 0} шт.)?`}
        description={`Выбранные задачи (${pendingDeleteBatchIds?.length || 0} шт.) будут перемещены в колонку «Удалены». Вы сможете восстановить их позже.`}
        onConfirm={async () => {
          if (pendingDeleteBatchIds) {
            await moveTasksToStatus(pendingDeleteBatchIds, 'deleted');
          }
        }}
        onClose={() => setPendingDeleteBatchIds(null)}
      />

      {/* Подтверждение очистки корзины */}
      <ConfirmDeleteModal
        isOpen={isConfirmEmptyTrashOpen}
        title="Очистить корзину?"
        description={`Все удалённые задачи (${tasks.length} шт.) будут удалены безвозвратно. Вы уверены?`}
        confirmLabel="Очистить"
        onConfirm={async () => {
          await emptyTrash();
        }}
        onClose={() => setIsConfirmEmptyTrashOpen(false)}
      />
    </div>
  );
};
