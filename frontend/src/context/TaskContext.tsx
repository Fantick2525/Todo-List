import React, { createContext, useContext, useState, useEffect } from 'react';
import { Priority, Task } from '../types';
import { tasksApi } from '../api';
import { isTaskOverdue } from '../utils/date';

export type TaskBoardFilter = 'all' | Priority | 'overdue';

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
  createTask: (data: Omit<Task, 'id' | 'date_created'>) => Promise<Task>;
  updateTask: (id: string | number, updates: Partial<Task>) => Promise<Task>;
  deleteTask: (id: string | number) => Promise<void>;
  completeTask: (id: string | number) => Promise<void>;
  restoreTask: (id: string | number) => Promise<Task>;
  toggleSubtask: (taskId: string | number, subtaskId: string) => Promise<Task>;
  addSubtask: (taskId: string | number, title: string) => Promise<Task>;
  refreshTasks: () => Promise<void>;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

export const TaskProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeProjectId, setActiveProjectId] = useState<string>('study');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskBoardFilter>('all');

  const refreshTasks = async () => {
    try {
      const list = await tasksApi.getTasks();
      setTasks(list);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshTasks();
  }, []);

  const createTask = async (data: Omit<Task, 'id' | 'date_created'>) => {
    const created = await tasksApi.createTask(data);
    await refreshTasks();
    return created;
  };

  const updateTask = async (id: string | number, updates: Partial<Task>) => {
    const updated = await tasksApi.updateTask(id, updates);
    await refreshTasks();
    return updated;
  };

  const deleteTask = async (id: string | number) => {
    await tasksApi.deleteTask(id);
    await refreshTasks();
  };

  const completeTask = async (id: string | number) => {
    await tasksApi.completeTask(id);
    await refreshTasks();
  };

  const restoreTask = async (id: string | number) => {
    const restored = await tasksApi.restoreTask(id);
    await refreshTasks();
    return restored;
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

  // Фильтрация по текущему проекту, поисковому запросу и приоритету/просрочке
  const filteredTasks = tasks.filter((t) => {
    const matchesProject = !t.project_id || t.project_id === activeProjectId;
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
        createTask,
        updateTask,
        deleteTask,
        completeTask,
        restoreTask,
        toggleSubtask,
        addSubtask,
        refreshTasks,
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
