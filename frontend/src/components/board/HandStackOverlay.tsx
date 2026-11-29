import React, { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { useTasks } from '../../context/TaskContext';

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

  return (
    <div
      className="fixed pointer-events-none z-50 select-none"
      style={{
        left: `${pos.x + 16}px`,
        top: `${pos.y + 16}px`,
      }}
    >
      <div className="bg-[#173778] text-white rounded-2xl px-3.5 py-2.5 shadow-2xl border border-white/20 max-w-[230px]">
        <div className="flex items-center gap-2 text-xs font-extrabold mb-1">
          <Layers className="w-4 h-4 text-blue-200 shrink-0" />
          <span>В руке: {pickedTaskIds.length} шт.</span>
        </div>
        <div className="space-y-0.5 text-[11px] text-blue-100">
          {pickedTasks.slice(0, 2).map((t) => (
            <div key={t.id} className="truncate">
              • {t.name}
            </div>
          ))}
          {pickedTasks.length > 2 && (
            <div className="text-[10px] text-blue-200">
              и ещё {pickedTasks.length - 2}...
            </div>
          )}
        </div>
        <div className="mt-1.5 pt-1 border-t border-white/15 text-[10px] text-blue-200">
          Клик по колонке/папке — перенести • Esc — отмена
        </div>
      </div>
    </div>
  );
};
