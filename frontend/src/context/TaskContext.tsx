import React, { createContext, useContext, useState, useEffect } from 'react';
import { Priority, Task } from '../types';
import { tasksApi, notificationsApi } from '../api';
import { isTaskOverdue } from '../utils/date';
import { useToast } from './ToastContext';
import { useAuth } from './AuthContext';

export type TaskBoardFilter = 'all' | Priority | 'overdue';
export type TaskSortBy = 'default' | 'deadline' | 'priority' | 'newest';

interface TaskContextType {
  tasks: Task[];
  filteredTasks: Task[];
  isLoading: boolean;
  activeProjectId: string;
  setActiveProjectId: (id: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  priorityFilter: TaskBoardFilter;
  setPriorityFilter: (filter: TaskBoardFilter) => void;
  sortBy: TaskSortBy;
  setSortBy: (sort: TaskSortBy) => void;
  createTask: (data: Omit<Task, 'id' | 'date_created'>) => Promise<Task>;
  updateTask: (id: string | number, updates: Partial<Task>) => Promise<Task>;
  deleteTask: (id: string | number) => Promise<void>;
  completeTask: (id: string | number) => Promise<void>;
  restoreTask: (id: string | number) => Promise<Task>;
  toggleSubtask: (taskId: string | number, subtaskId: string) => Promise<Task>;
  addSubtask: (taskId: string | number, title: string) => Promise<Task>;
  emptyTrash: () => Promise<void>;
  refreshTasks: () => Promise<void>;
  pickedTaskIds: (string | number)[];
  togglePickTask: (id: string | number) => void;
  clearPickedTasks: () => void;
  moveTasksToStatus: (ids: (string | number)[], targetStatus: Task['status']) => Promise<void>;
  moveTasksToProject: (ids: (string | number)[], projectId: string) => Promise<void>;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

export const TaskProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { showToast } = useToast();
  const { notificationSettings, token } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskBoardFilter>('all');
  const [sortBy, setSortBy] = useState<TaskSortBy>('default');
  const [pickedTaskIds, setPickedTaskIds] = useState<(string | number)[]>([]);

  const refreshTasks = async () => {
    try {
      const list = await tasksApi.getTasks();
      setTasks(list);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setIsLoading(true);
    refreshTasks();
  }, [token]);

  const notifyBoardAction = async (
    toastMessage: string,
    toastType: 'success' | 'info',
    boardTitle: string,
    boardDescription: string
  ) => {
    if (notificationSettings.pushNotifications) {
      showToast(toastMessage, toastType);
    }
    if (notificationSettings.boardChanges) {
      await notificationsApi.addNotification(boardTitle, boardDescription);
    }
  };

  const createTask = async (data: Omit<Task, 'id' | 'date_created'>) => {
    try {
      const created = await tasksApi.createTask(data);
      await refreshTasks();
      await notifyBoardAction('Задача создана', 'success', 'Новая задача', `Создана задача «${data.name}»`);
      return created;
    } catch (err) {
      showToast('Не удалось создать задачу', 'error');
      throw err;
    }
  };

  const updateTask = async (id: string | number, updates: Partial<Task>) => {
    try {
      const updated = await tasksApi.updateTask(id, updates);
      await refreshTasks();
      await notifyBoardAction('Изменения сохранены', 'success', 'Задача обновлена', `Обновлена задача «${updated.name}»`);
      return updated;
    } catch (err) {
      showToast('Не удалось сохранить изменения', 'error');
      throw err;
    }
  };

  const deleteTask = async (id: string | number) => {
    try {
      await tasksApi.deleteTask(id);
      await refreshTasks();
      await notifyBoardAction('Задача перемещена в удалённые', 'info', 'Задача удалена', 'Задача перемещена в колонку «Удалены»');
    } catch (err) {
      showToast('Не удалось удалить задачу', 'error');
      throw err;
    }
  };

  const completeTask = async (id: string | number) => {
    try {
      await tasksApi.completeTask(id);
      await refreshTasks();
      await notifyBoardAction('Задача выполнена', 'success', 'Задача выполнена', 'Задача отмечена как выполненная');
    } catch (err) {
      showToast('Не удалось завершить задачу', 'error');
      throw err;
    }
  };

  const restoreTask = async (id: string | number) => {
    try {
      const restored = await tasksApi.restoreTask(id);
      await refreshTasks();
      await notifyBoardAction('Задача восстановлена', 'success', 'Задача восстановлена', `Восстановлена задача «${restored.name}»`);
      return restored;
    } catch (err) {
      showToast('Не удалось восстановить задачу', 'error');
      throw err;
    }
  };

  const toggleSubtask = async (taskId: string | number, subtaskId: string) => {
    const updated = await tasksApi.toggleSubtask(taskId, subtaskId);
    await refreshTasks();
    return updated;
  };

  const addSubtask = async (taskId: string | number, title: string) => {
    const updated = await tasksApi.addSubtask(taskId, title);
    await refreshTasks();
    return updated;
  };

  const emptyTrash = async () => {
    try {
      await tasksApi.emptyTrash(activeProjectId || undefined);
      await refreshTasks();
      await notifyBoardAction('Корзина очищена', 'info', 'Корзина очищена', 'Удалённые задачи окончательно удалены');
    } catch (err) {
      showToast('Не удалось очистить корзину', 'error');
      throw err;
    }
  };

  const togglePickTask = (id: string | number) => {
    setPickedTaskIds((prev) =>
      prev.some((x) => String(x) === String(id))
        ? prev.filter((x) => String(x) !== String(id))
        : [...prev, id]
    );
  };

  const clearPickedTasks = () => {
    setPickedTaskIds([]);
  };

  const moveTasksToStatus = async (ids: (string | number)[], targetStatus: Task['status']) => {
    for (const id of ids) {
      const task = tasks.find((t) => String(t.id) === String(id));
      if (!task || task.status === targetStatus) continue;
      if (targetStatus === 'completed') {
        await tasksApi.completeTask(task.id);
      } else if (targetStatus === 'deleted') {
        await tasksApi.deleteTask(task.id);
      } else if (targetStatus === 'active') {
        if (task.status === 'deleted') {
          await tasksApi.restoreTask(task.id);
        } else {
          await tasksApi.updateTask(task.id, { status: 'active' });
        }
      }
    }
    await refreshTasks();
    setPickedTaskIds([]);
    if (ids.length > 0) {
      await notifyBoardAction(
        `Перенесено задач: ${ids.length}`,
        'success',
        'Массовое изменение',
        `Перемещено задач: ${ids.length}`
      );
    }
  };

  const moveTasksToProject = async (ids: (string | number)[], projectId: string) => {
    for (const id of ids) {
      const task = tasks.find((t) => String(t.id) === String(id));
      if (!task || task.project_id === projectId) continue;
      await tasksApi.updateTask(task.id, { project_id: projectId });
    }
    await refreshTasks();
    setPickedTaskIds([]);
    if (ids.length > 0) {
      await notifyBoardAction(
        `Перенесено в папку: ${ids.length}`,
        'success',
        'Перенос в проект',
        `В папку перемещено задач: ${ids.length}`
      );
    }
  };

  // Фильтрация по текущему проекту, поисковому запросу и приоритету/просрочке + сортировка
  const PRIORITY_WEIGHT: Record<Priority, number> = { high: 3, medium: 2, low: 1 };
  const filteredTasks = tasks
    .filter((t) => {
      const matchesProject = !activeProjectId || !t.project_id || t.project_id === activeProjectId;
      const matchesSearch =
        !searchQuery.trim() ||
        t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesFilter =
        priorityFilter === 'all'
          ? true
          : priorityFilter === 'overdue'
          ? isTaskOverdue(t.deadline, t.status)
          : t.priority === priorityFilter;
      return matchesProject && matchesSearch && matchesFilter;
    })
    .sort((a, b) => {
      if (sortBy === 'deadline') {
        const da = a.deadline ? new Date(a.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.deadline ? new Date(b.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        return da - db;
      }
      if (sortBy === 'priority') {
        return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
      }
      if (sortBy === 'newest') {
        return new Date(b.date_created || 0).getTime() - new Date(a.date_created || 0).getTime();
      }
      return 0;
    });

  return (
    <TaskContext.Provider
      value={{
        tasks,
        filteredTasks,
        isLoading,
        activeProjectId,
        setActiveProjectId,
        searchQuery,
        setSearchQuery,
        priorityFilter,
        setPriorityFilter,
        sortBy,
        setSortBy,
        createTask,
        updateTask,
        deleteTask,
        completeTask,
        restoreTask,
        toggleSubtask,
        addSubtask,
        emptyTrash,
        refreshTasks,
        pickedTaskIds,
        togglePickTask,
        clearPickedTasks,
        moveTasksToStatus,
        moveTasksToProject,
      }}
    >
      {children}
    </TaskContext.Provider>
  );
};

export const useTasks = () => {
  const context = useContext(TaskContext);
  if (!context) throw new Error('useTasks must be used within a TaskProvider');
  return context;
};
