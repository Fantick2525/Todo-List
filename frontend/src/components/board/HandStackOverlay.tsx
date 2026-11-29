import React, { useEffect, useState } from 'react';
import { useTasks } from '../../context/TaskContext';
import { Badge } from '../ui/Badge';
import { ProgressBar } from '../ui/ProgressBar';
import { Task } from '../../types';

const getCardBorderColor = (task: Task) => {
  if (task.status === 'completed') return 'border-l-[#22c55e]';
  if (task.status === 'deleted') return 'border-l-[#94a3b8]';
  if (task.priority === 'high') return 'border-l-[#ef4444]';
  if (task.priority === 'medium') return 'border-l-[#f97316]';
  return 'border-l-[#3b82f6]';
};

export const HandStackOverlay: React.FC = () => {
  const { tasks, pickedTaskIds, clearPickedTasks } = useTasks();
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (pickedTaskIds.length === 0) {
      document.body.classList.remove('hand-grabbing');
      setPos(null);
      return;
    }

    document.body.classList.add('hand-grabbing');

    const handleMouseMove = (e: MouseEvent) => {
      setPos({ x: e.clientX, y: e.clientY });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearPickedTasks();
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('hand-grabbing');
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [pickedTaskIds.length, clearPickedTasks]);

  if (pickedTaskIds.length === 0 || !pos) return null;

  const pickedTasks = tasks.filter((t) =>
    pickedTaskIds.some((id) => String(id) === String(t.id))
  );

  // Отображаем до 3 карточек веером, последняя взятая — сверху
  const visibleStack = pickedTasks.slice(-3);

  return (
    <div
      className="fixed pointer-events-none z-50 select-none"
      style={{
        left: `${pos.x + 14}px`,
        top: `${pos.y + 14}px`,
      }}
    >
      <div className="relative w-64">
        {visibleStack.map((task, idx) => {
          const depth = visibleStack.length - 1 - idx;
          const subtasks = task.subtasks || [];
          const done = subtasks.filter((s) => s.completed).length;
          const progress =
            task.status === 'completed'
              ? 100
              : subtasks.length > 0
              ? (done / subtasks.length) * 100
              : 0;

          return (
            <div
              key={task.id}
              style={{
                transform: `translate(${depth * 8}px, ${depth * 7}px) rotate(${
                  depth === 0 ? -2 : depth * 2.5
                }deg)`,
                zIndex: idx + 1,
              }}
              className={`${
                depth === 0 ? 'relative' : 'absolute inset-0'
              } rounded-2xl bg-white border border-gray-200/90 border-l-[5px] ${getCardBorderColor(
                task
              )} p-3.5 shadow-2xl transition-transform duration-150`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <Badge
                  type={
                    task.status === 'completed'
                      ? 'Готово'
                      : task.status === 'deleted'
                      ? 'Удалена'
                      : task.priority
                  }
                />
                {depth === 0 && pickedTasks.length > 1 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#1d5bd8] text-white text-[10px] font-extrabold shadow-sm">
                    {pickedTasks.length}
                  </span>
                )}
              </div>
              <div className="font-bold text-gray-900 text-xs truncate mb-2">
                {task.name}
              </div>
              {task.status !== 'deleted' && (
                <ProgressBar progress={progress} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
