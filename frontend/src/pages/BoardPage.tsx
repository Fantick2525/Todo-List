import React, { useState } from 'react';
import { FolderPlus, ArrowUpDown } from 'lucide-react';
import { TaskBoardFilter, TaskSortBy, useTasks } from '../context/TaskContext';
import { useProjects } from '../context/ProjectContext';
import { KanbanColumn } from '../components/board/KanbanColumn';
import { NewTaskModal } from '../components/board/NewTaskModal';
import { NewProjectModal } from '../components/board/NewProjectModal';

const BOARD_FILTERS: { id: TaskBoardFilter; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'high', label: '🔴 Высокий' },
  { id: 'medium', label: '🟠 Средний' },
  { id: 'low', label: '🔵 Низкий' },
  { id: 'overdue', label: 'Просроченные' },
];

interface BoardPageProps {
  isNewProjectModalOpen: boolean;
  setIsNewProjectModalOpen: (open: boolean) => void;
}

export const BoardPage: React.FC<BoardPageProps> = ({
  isNewProjectModalOpen,
  setIsNewProjectModalOpen,
}) => {
  const { filteredTasks, isLoading, priorityFilter, setPriorityFilter, sortBy, setSortBy } = useTasks();
  const { projects, activeProject } = useProjects();
  const [isNewTaskModalOpen, setIsNewTaskModalOpen] = useState(false);

  // Группировка задач по статусам
  const activeTasks = filteredTasks.filter((t) => t.status === 'active' || !t.status);
  const completedTasks = filteredTasks.filter((t) => t.status === 'completed');
  const deletedTasks = filteredTasks.filter((t) => t.status === 'deleted');

  const projectName = activeProject ? activeProject.name : 'Без папки';
  const displayTitle = activeProject ? activeProject.name : 'Мои задачи';

  if (projects.length === 0) {
    return (
      <div className="flex-1 p-6 md:p-8 flex items-center justify-center">
        <div className="bg-white rounded-3xl border border-dashed border-gray-300 p-10 max-w-md w-full text-center shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 text-[#1d5bd8] flex items-center justify-center mx-auto mb-5">
            <FolderPlus className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-gray-900 mb-2">
            Папок пока нет
          </h2>
          <p className="text-sm text-gray-500 mb-6">
            Создайте первый проект, чтобы добавлять задачи и работать с доской.
          </p>
          <button
            type="button"
            onClick={() => setIsNewProjectModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#1d5bd8] text-white text-sm font-bold shadow-md hover:bg-[#1a50c0] transition-all"
          >
            + Создать проект
          </button>
        </div>

        <NewProjectModal
          isOpen={isNewProjectModalOpen}
          onClose={() => setIsNewProjectModalOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 md:p-8 overflow-y-auto">
      {/* Breadcrumb */}
      <div className="text-xs text-gray-500 font-medium mb-4">
        Мои проекты / {projectName}
      </div>

      {/* Title & Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
          {displayTitle}
        </h1>

        <button
          onClick={() => setIsNewTaskModalOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 rounded-full bg-[#1d5bd8] text-white text-sm font-bold shadow-md hover:bg-[#1a50c0] hover:shadow-lg transition-all focus:outline-none shrink-0"
        >
          + Новая задача
        </button>
      </div>

      {/* Быстрая фильтрация по приоритету/просрочке и сортировка */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex flex-wrap items-center gap-2">
          {BOARD_FILTERS.map((filter) => {
            const isActive = priorityFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setPriorityFilter(filter.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                  isActive
                    ? 'bg-[#1d5bd8] text-white border-[#1d5bd8] shadow-sm'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-full px-3 py-1.5 text-xs font-semibold text-gray-600 shadow-sm">
          <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as TaskSortBy)}
            aria-label="Сортировка задач"
            className="bg-transparent text-xs font-semibold text-gray-700 focus:outline-none cursor-pointer"
          >
            <option value="default">По умолчанию</option>
            <option value="deadline">По ближайшему дедлайну</option>
            <option value="priority">По приоритету (сначала важные)</option>
            <option value="newest">Сначала новые</option>
          </select>
        </div>
      </div>

      {/* 3 Kanban Columns */}
      <div className="flex flex-col lg:flex-row gap-6 items-start pb-12">
        <KanbanColumn
          status="active"
          title="Активные"
          tasks={activeTasks}
          dotColor="bg-[#2563eb]"
          isLoading={isLoading}
        />

        <KanbanColumn
          status="completed"
          title="Выполнены"
          tasks={completedTasks}
          dotColor="bg-[#22c55e]"
          isLoading={isLoading}
        />

        <KanbanColumn
          status="deleted"
          title="Удалены"
          tasks={deletedTasks}
          dotColor="bg-[#9ca3af]"
          isLoading={isLoading}
        />
      </div>

      {/* Modals */}
      <NewTaskModal
        isOpen={isNewTaskModalOpen}
        onClose={() => setIsNewTaskModalOpen(false)}
      />

      <NewProjectModal
        isOpen={isNewProjectModalOpen}
        onClose={() => setIsNewProjectModalOpen(false)}
      />
    </div>
  );
};
