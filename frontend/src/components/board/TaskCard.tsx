import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Check } from 'lucide-react';
import { Priority, Task } from '../../types';
import { Badge } from '../ui/Badge';
import { ProgressBar } from '../ui/ProgressBar';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { useTasks } from '../../context/TaskContext';
import { useProjects } from '../../context/ProjectContext';
import {
  formatFullTaskDate,
  formatShortTaskDate,
  isTaskOverdue,
  toDateInputValue,
} from '../../utils/date';

interface TaskCardProps {
  task: Task;
}

export const TaskCard: React.FC<TaskCardProps> = ({ task }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isAddingSubtask, setIsAddingSubtask] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(task.name);
  const [editDesc, setEditDesc] = useState(task.description);
  const [editPriority, setEditPriority] = useState<Priority>(task.priority);
  const [editDeadline, setEditDeadline] = useState(() => toDateInputValue(task.deadline));
  const [editProjectId, setEditProjectId] = useState(task.project_id || '');
  const [showDeadlineInput, setShowDeadlineInput] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const { deleteTask, completeTask, restoreTask, toggleSubtask, addSubtask, updateTask, pickedTaskIds, togglePickTask } =
    useTasks();
  const { projects } = useProjects();
  const isPicked = pickedTaskIds.some((id) => String(id) === String(task.id));

  // Синхронизируем поля редактора при обновлении задачи с сервера
  useEffect(() => {
    setEditName(task.name);
    setEditDesc(task.description);
    setEditPriority(task.priority);
    setEditDeadline(toDateInputValue(task.deadline));
    setEditProjectId(task.project_id || '');
  }, [task.name, task.description, task.priority, task.deadline, task.project_id]);

  const isCompleted = task.status === 'completed';
  const isDeleted = task.status === 'deleted';
  const isOverdue = isTaskOverdue(task.deadline, task.status);

  // Расчет прогресса по подзадачам
  const subtasks = task.subtasks || [];
  const completedCount = subtasks.filter((s) => s.completed).length;
  const totalSubtasks = subtasks.length;
  const calculatedProgress =
    isCompleted
      ? 100
      : totalSubtasks > 0
      ? (completedCount / totalSubtasks) * 100
      : 0;

  // Цвет левой полосы
  const getBorderColor = () => {
    if (isCompleted) return 'border-l-[#22c55e]';
    if (isDeleted) return 'border-l-[#94a3b8]';
    if (task.priority === 'high') return 'border-l-[#ef4444]';
    if (task.priority === 'medium') return 'border-l-[#f97316]';
    return 'border-l-[#3b82f6]';
  };

  const currentProjectName = projects.find((p) => p.id === task.project_id)?.name || 'Без папки';

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtaskTitle.trim()) return;
    await addSubtask(task.id, newSubtaskTitle.trim());
    setNewSubtaskTitle('');
    setIsAddingSubtask(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateTask(task.id, {
      name: editName.trim() || task.name,
      description: editDesc.trim(),
      priority: editPriority,
      deadline: editDeadline,
      project_id: editProjectId,
      status: task.status,
    });
    setIsEditing(false);
    setShowDeadlineInput(false);
  };

  const handleCancelEdit = () => {
    setEditName(task.name);
    setEditDesc(task.description);
    setEditPriority(task.priority);
    setEditDeadline(toDateInputValue(task.deadline));
    setEditProjectId(task.project_id || '');
    setIsEditing(false);
  };

  return (
    <div
      draggable={!isEditing}
      onClick={(e) => {
        if (isEditing) return;
        const target = e.target as HTMLElement;
        if (target.closest('button, input, textarea, select, a, label')) return;
        e.stopPropagation();
        togglePickTask(task.id);
      }}
      onDragStart={(e) => {
        if (isEditing) return;
        e.dataTransfer.setData('text/plain', String(task.id));
        if (isPicked && pickedTaskIds.length > 1) {
          e.dataTransfer.setData('application/x-task-ids', JSON.stringify(pickedTaskIds));
        }
        e.dataTransfer.effectAllowed = 'move';
      }}
      className={`rounded-2xl shadow-sm border border-l-[5px] ${getBorderColor()} ${
        isOverdue
          ? 'bg-red-50/70 border-red-300'
          : 'bg-white border-gray-200/90'
      } ${isPicked ? 'ring-2 ring-[#1d5bd8] shadow-md' : ''} ${
        !isEditing ? 'cursor-grab active:cursor-grabbing' : ''
      } p-4 transition-all duration-200 hover:shadow-md relative overflow-hidden`}
    >
      {/* Top Header: Badge & Overdue Tag */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <Badge
          type={
            isCompleted ? 'Готово' : isDeleted ? 'Удалена' : task.priority
          }
        />
        {isOverdue && (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#fee2e2] text-[#dc2626]">
            Просрочена
          </span>
        )}
      </div>

      {/* Editing Mode */}
      {isEditing ? (
        <form onSubmit={handleSaveEdit} className="space-y-3 mb-3">
          <input
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="w-full px-2 py-1 border border-gray-300 rounded-lg text-sm font-bold"
          />
          <textarea
            rows={2}
            value={editDesc}
            onChange={(e) => setEditDesc(e.target.value)}
            className="w-full px-2 py-1 border border-gray-300 rounded-lg text-xs"
          />
          <div>
            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
              Приоритет
            </label>
            <select
              value={editPriority}
              onChange={(e) => setEditPriority(e.target.value as Priority)}
              className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-xs bg-white cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#1d5bd8]"
            >
              <option value="high">🔴 Высокий</option>
              <option value="medium">🟠 Средний</option>
              <option value="low">🔵 Низкий</option>
            </select>
          </div>
          {projects.length > 0 && (
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                Папка (проект)
              </label>
              <select
                value={editProjectId}
                onChange={(e) => setEditProjectId(e.target.value)}
                className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-xs bg-white cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#1d5bd8]"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-3 py-1 bg-[#1d5bd8] text-white text-xs font-semibold rounded-lg hover:bg-[#1a50c0]"
            >
              Сохранить
            </button>
            <button
              type="button"
              onClick={handleCancelEdit}
              className="px-3 py-1 border border-gray-300 text-xs rounded-lg hover:bg-gray-50"
            >
              Отмена
            </button>
          </div>
        </form>
      ) : (
        <>
          {/* Title */}
          <h4
            className={`font-bold text-gray-900 text-sm mb-1.5 leading-snug ${
              isCompleted || isDeleted ? 'line-through text-gray-500' : ''
            }`}
          >
            {task.name}
          </h4>

          {/* Description */}
          {task.description && (
            <p className="text-xs text-gray-500 mb-3 leading-relaxed">
              {task.description}
            </p>
          )}
        </>
      )}

      {/* Progress Bar (not shown in deleted) */}
      {!isDeleted && (
        <div className="mb-3">
          <ProgressBar progress={calculatedProgress} />
        </div>
      )}

      {/* Footer / Action */}
      {isDeleted ? (
        <div className="pt-2">
          <button
            type="button"
            onClick={() => restoreTask(task.id)}
            className="px-3 py-1.5 -ml-2 rounded-lg text-xs font-bold text-[#1d5bd8] hover:bg-blue-50 transition-all"
          >
            Восстановить
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full flex items-center justify-between py-2 px-2 -mx-2 rounded-xl hover:bg-gray-50 transition-colors text-left"
          aria-label={isExpanded ? 'Свернуть' : 'Раскрыть'}
        >
          <span
            className={`text-xs font-medium ${
              isOverdue ? 'text-[#dc2626] font-semibold' : 'text-gray-600'
            }`}
          >
            {formatShortTaskDate(task.deadline)}
          </span>

          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-gray-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-500" />
          )}
        </button>
      )}

      {/* Expanded Details Section */}
      {isExpanded && !isDeleted && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-2 pt-3 border-t border-gray-100 text-xs text-gray-600 space-y-3 animate-in fade-in duration-150 cursor-default"
        >
          {/* Metadata */}
          <div className="space-y-0.5 text-[11px] text-gray-500">
            <div>Создана: {formatFullTaskDate(task.date_created)}</div>
            <div>Доска: {currentProjectName}</div>
          </div>

          {/* Subtasks */}
          <div className="pt-1">
            <div className="flex items-center justify-between font-semibold text-gray-800 text-xs mb-2">
              <span>Подзадачи</span>
              <span className="text-gray-500">
                {completedCount}/{totalSubtasks}
              </span>
            </div>

            <div className="space-y-1">
              {subtasks.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => toggleSubtask(task.id, sub.id)}
                  className="w-full flex items-center gap-2.5 py-1.5 px-2 -mx-2 rounded-xl hover:bg-gray-50 cursor-pointer group select-none text-left transition-colors"
                >
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                      sub.completed
                        ? 'bg-[#1d5bd8] text-white'
                        : 'border border-gray-300 group-hover:border-gray-400 bg-white'
                    }`}
                  >
                    {sub.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                  <span
                    className={`text-xs transition-colors flex-1 ${
                      sub.completed
                        ? 'line-through text-gray-400'
                        : 'text-gray-800 group-hover:text-gray-900'
                    }`}
                  >
                    {sub.title}
                  </span>
                </button>
              ))}
            </div>

            {/* Add Subtask Link / Form */}
            {isAddingSubtask ? (
              <form onSubmit={handleAddSubtask} className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  placeholder="Новая подзадача..."
                  className="flex-1 px-3 py-1.5 text-xs border border-gray-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#1d5bd8]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-[#1d5bd8] text-white text-xs font-semibold rounded-xl"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddingSubtask(false)}
                  className="px-3 py-1.5 text-xs text-gray-500 rounded-xl hover:bg-gray-100"
                >
                  ✕
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setIsAddingSubtask(true)}
                className="mt-1.5 py-1.5 px-2.5 -ml-2.5 rounded-xl text-xs font-semibold text-[#1d5bd8] hover:bg-blue-50 transition-colors"
              >
                + Добавить подзадачу...
              </button>
            )}
          </div>

          {/* Выбор новой даты дедлайна через календарь */}
          {showDeadlineInput && (
            <div className="pt-2 flex gap-2 items-center">
              <input
                type="date"
                value={editDeadline}
                onChange={(e) => setEditDeadline(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-xl text-xs flex-1 bg-white cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#1d5bd8]"
              />
              <button
                type="button"
                onClick={async () => {
                  // Передаем основные поля задачи, чтобы PUT на Go-бэкенде их не затер
                  await updateTask(task.id, {
                    name: task.name,
                    description: task.description,
                    priority: task.priority,
                    deadline: editDeadline,
                  });
                  setShowDeadlineInput(false);
                }}
                className="px-3.5 py-1.5 bg-[#1d5bd8] text-white rounded-xl text-xs font-semibold hover:bg-[#1a50c0]"
              >
                ОК
              </button>
            </div>
          )}

          {/* Bottom Action Buttons */}
          <div className="pt-2.5 flex flex-wrap items-center gap-2 border-t border-gray-100">
            {!isCompleted && (
              <button
                type="button"
                onClick={() => completeTask(task.id)}
                className="px-3.5 py-2 rounded-xl border border-green-200 bg-[#dcfce7] text-[#16a34a] text-xs font-semibold hover:bg-green-100 transition-colors"
              >
                Выполнить
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="px-3.5 py-2 rounded-xl border border-gray-200 text-gray-700 text-xs font-medium hover:bg-gray-50 transition-colors"
            >
              Редактировать
            </button>
            <button
              type="button"
              onClick={() => {
                setEditDeadline(toDateInputValue(task.deadline));
                setShowDeadlineInput(!showDeadlineInput);
              }}
              className="px-3.5 py-2 rounded-xl border border-gray-200 text-gray-700 text-xs font-medium hover:bg-gray-50 transition-colors"
            >
              Изменить срок
            </button>
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              className="px-3.5 py-2 rounded-xl border border-gray-200 text-[#ef4444] text-xs font-medium hover:bg-red-50 hover:border-red-200 transition-colors"
            >
              Удалить
            </button>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        taskName={task.name}
        onConfirm={() => deleteTask(task.id)}
        onClose={() => setIsDeleteModalOpen(false)}
      />
    </div>
  );
};
