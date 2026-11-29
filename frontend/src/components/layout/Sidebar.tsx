import React from 'react';
import { Folder, FolderPlus, BarChart2, Trash2 } from 'lucide-react';
import { useProjects } from '../../context/ProjectContext';
import { useTasks } from '../../context/TaskContext';

interface SidebarProps {
  currentPage: 'home' | 'board' | 'profile' | 'reports';
  onNavigate: (page: 'home' | 'board' | 'profile' | 'reports') => void;
  onOpenNewProjectModal: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onNavigate,
  onOpenNewProjectModal,
}) => {
  const { projects, deleteProject } = useProjects();
  const { activeProjectId, setActiveProjectId } = useTasks();

  return (
    <aside className="w-64 bg-white border-r border-gray-100 min-h-[calc(100vh-4.5rem)] p-5 flex flex-col gap-6 shrink-0">
      {/* Section: Мои проекты */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 mb-3 px-2">
          Мои проекты
        </h2>

        <div className="flex flex-col gap-1.5">
          {projects.length === 0 ? (
            <button
              type="button"
              onClick={onOpenNewProjectModal}
              className="w-full flex flex-col items-center justify-center gap-2 px-4 py-5 rounded-xl border border-dashed border-gray-300 bg-gray-50/70 text-center hover:border-[#1d5bd8] hover:bg-blue-50/40 transition-all"
            >
              <FolderPlus className="w-7 h-7 text-[#1d5bd8]" />
              <span className="text-xs font-semibold text-gray-700">Папок пока нет</span>
              <span className="text-[11px] text-gray-500">Хотите создать первую папку?</span>
            </button>
          ) : (
            projects.map((project) => {
              const isActive = currentPage === 'board' && activeProjectId === project.id;
              return (
                <div
                  key={project.id}
                  className={`group w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#cfe0fc] text-[#1d4ed8]'
                      : 'text-gray-700 hover:bg-gray-100/70'
                  }`}
                >
                  <button
                    onClick={() => {
                      setActiveProjectId(project.id);
                      onNavigate('board');
                    }}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left"
                  >
                    <Folder className="w-4 h-4 fill-[#f59e0b] text-[#f59e0b] shrink-0" />
                    <span className="truncate">{project.name}</span>
                  </button>
                  <button
                    type="button"
                    title="Удалить папку"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteProject(project.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-all shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}

          {/* "+ Новый проект" Button with dashed border */}
          <button
            onClick={onOpenNewProjectModal}
            className="w-full mt-2 flex items-center justify-center gap-2 px-3 py-2 border border-dashed border-gray-400/80 rounded-xl text-xs font-semibold text-gray-600 hover:border-gray-500 hover:bg-gray-50 transition-all"
          >
            + Новый проект
          </button>
        </div>
      </div>

      {/* Section: Общее */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 mb-3 px-2">
          Общее
        </h2>

        <button
          onClick={() => onNavigate('reports')}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors text-left ${
            currentPage === 'reports'
              ? 'bg-[#cfe0fc] text-[#1d4ed8]'
              : 'text-gray-700 hover:bg-gray-100/70'
          }`}
        >
          <BarChart2 className="w-4 h-4 text-gray-600 shrink-0" />
          <span>Отчёты</span>
        </button>
      </div>
    </aside>
  );
};
