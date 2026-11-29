import axios, { AxiosError } from 'axios';
import { Task, UserProfile, NotificationSettings, Project, ReportData } from '../types';
import {
  INITIAL_USER,
  INITIAL_NOTIFICATION_SETTINGS,
} from '../mocks/initialData';

// Базовый клиент Axios, использующий настроенный Vite Proxy на http://localhost:8080
export const apiClient = axios.create({
  baseURL: '', // Относительный путь для работы через Vite Proxy
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 4000,
});

// Интерцептор для добавления JWT токена авторизации
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Вспомогательное хранилище для локального состояния (Mock / Offline-режим)
const STORAGE_KEYS = {
  TASKS: 'taskboard_tasks',
  PROJECTS: 'taskboard_projects',
  USER: 'taskboard_user',
  SETTINGS: 'taskboard_notification_settings',
  NOTIFICATIONS: 'taskboard_notifications',
};

function getCurrentUserKey(): string {
  const token = localStorage.getItem('token');
  if (token && token.includes('.')) {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const id = payload.user_id ?? payload.sub ?? payload.login ?? payload.id;
      if (id !== undefined && id !== null && String(id).trim() !== '') {
        return String(id);
      }
    } catch {
      // ignore invalid JWT
    }
  }
  return localStorage.getItem('current_user_login') || 'guest';
}

function getUserKey(baseKey: string): string {
  return `${baseKey}_${getCurrentUserKey()}`;
}

function getLocal<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem(getUserKey(key));
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

function setLocal<T>(key: string, data: T): void {
  try {
    localStorage.setItem(getUserKey(key), JSON.stringify(data));
  } catch (err) {
    console.error('LocalStorage error:', err);
  }
}

// Общая обработка сетевых и HTTP-ошибок авторизации
function throwAuthRequestError(
  error: unknown,
  statusMessages: Record<number, string>,
  unavailableMessage: string,
  fallbackMessage: string
): never {
  const axiosErr = error as AxiosError;
  const status = axiosErr.response?.status;

  if (status && statusMessages[status]) {
    throw new Error(statusMessages[status]);
  }
  if (!axiosErr.response || (status !== undefined && status >= 500)) {
    const serverText = typeof axiosErr.response?.data === 'string' ? axiosErr.response.data : '';
    if (serverText.includes('SMTP')) {
      throw new Error('Не удалось отправить письмо. Проверьте настройки SMTP на сервере');
    }
    throw new Error(unavailableMessage);
  }

  throw error instanceof Error ? error : new Error(fallbackMessage);
}

// ----------------------------------------------------
// AUTH API (Интеграция с Go Backend: /register, /login, /api/profile)
// ----------------------------------------------------
export const authApi = {
  // Реальный бэкенд: POST /login { login, password }
  login: async (login: string, password: string): Promise<{ token: string; user?: UserProfile }> => {
    try {
      const response = await apiClient.post<{ token: string }>('/login', {
        login: login.trim(),
        password,
      });

      if (!response.data?.token) {
        throw new Error('Сервер не вернул токен авторизации');
      }

      localStorage.setItem('token', response.data.token);
      localStorage.setItem('current_user_login', login.trim());
      return { token: response.data.token };
    } catch (error) {
      throwAuthRequestError(
        error,
        {
          400: 'Неверный формат данных для входа',
          401: 'Неверный логин или пароль',
        },
        'Сервер авторизации недоступен. Проверьте, запущен ли бэкенд',
        'Ошибка при попытке входа'
      );
    }
  },

  // Реальный бэкенд: POST /register { login, email, password }
  register: async (login: string, email: string, password: string): Promise<{ message: string }> => {
    try {
      const response = await apiClient.post<{ message: string }>('/register', {
        login: login.trim(),
        email: email.trim(),
        password,
      });
      return response.data;
    } catch (error) {
      throwAuthRequestError(
        error,
        {
          400: 'Неверный формат данных при регистрации',
          409: 'Пользователь с таким логином или почтой уже существует',
        },
        'Сервер регистрации недоступен. Проверьте, запущен ли бэкенд',
        'Ошибка регистрации'
      );
    }
  },

  // Реальный бэкенд: GET /api/profile
  checkAuth: async (): Promise<boolean> => {
    const token = localStorage.getItem('token');
    if (!token || token === 'demo_token') {
      if (token === 'demo_token') {
        localStorage.removeItem('token');
      }
      return false;
    }

    try {
      const res = await apiClient.get('/api/profile');
      return res.status === 200;
    } catch (error) {
      const axiosErr = error as AxiosError;
      // Если сервер отклонил токен (401/403), сбрасываем локальную сессию
      if (
        axiosErr.response &&
        (axiosErr.response.status === 401 || axiosErr.response.status === 403)
      ) {
        localStorage.removeItem('token');
        return false;
      }

      // При недоступном бэкенде пускаем только в офлайн демо-сессию
      return token.startsWith('mock_jwt_token_');
    }
  },

  // Запрос письма для восстановления пароля: POST /forgot-password { email }
  forgotPassword: async (email: string): Promise<{ message: string }> => {
    try {
      const response = await apiClient.post<{ message: string }>('/forgot-password', {
        email: email.trim(),
      });
      return response.data;
    } catch (error) {
      throwAuthRequestError(
        error,
        {
          400: 'Укажите корректный email',
          404: 'Аккаунт с такой электронной почтой не найден',
        },
        'Сервер недоступен. Проверьте, запущен ли бэкенд',
        'Не удалось отправить запрос на сброс пароля'
      );
    }
  },

  // Сброс пароля по временному токену: POST /reset-password { token, new_password }
  resetPassword: async (token: string, newPassword: string): Promise<{ message: string }> => {
    try {
      const response = await apiClient.post<{ message: string }>('/reset-password', {
        token: token.trim(),
        new_password: newPassword,
      });
      return response.data;
    } catch (error) {
      throwAuthRequestError(
        error,
        { 400: 'Неверный или просроченный токен восстановления' },
        'Сервер недоступен. Проверьте, запущен ли бэкенд',
        'Ошибка при смене пароля'
      );
    }
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('current_user_login');
  },
};

// Приводим дату дедлайна (YYYY-MM-DD, DD.MM.YYYY или ISO) к формату RFC3339 для Go-бэкенда
function formatDeadlineToISO(value?: string): string | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;

  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (isoDateMatch) {
    const [, y, m, d] = isoDateMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), 23, 59, 59).toISOString();
  }

  const ruDateMatch = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(raw);
  if (ruDateMatch) {
    const [, d, m, y] = ruDateMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), 23, 59, 59).toISOString();
  }

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

// ----------------------------------------------------
// TASKS API (Интеграция с Go Backend: POST /api/tasks, DELETE /api/tasks/{id})
// ----------------------------------------------------
export const tasksApi = {
  // Реальный бэкенд: GET /api/tasks
  getTasks: async (): Promise<Task[]> => {
    if (!localStorage.getItem('token')) {
      return getLocal<Task[]>(STORAGE_KEYS.TASKS, []);
    }
    try {
      const res = await apiClient.get<Task[] | null>('/api/tasks');
      // Go-бэкенд может вернуть null или [] при пустом списке — не подменяем моками
      const serverTasks = Array.isArray(res.data) ? res.data : [];
      setLocal(STORAGE_KEYS.TASKS, serverTasks);
      return serverTasks;
    } catch {
      return getLocal<Task[]>(STORAGE_KEYS.TASKS, []);
    }
  },

  // Реальный бэкенд: POST /api/tasks
  createTask: async (taskData: Omit<Task, 'id' | 'date_created'>): Promise<Task> => {
    let createdTask: Task;
    const deadlineISO = formatDeadlineToISO(taskData.deadline);
    if (localStorage.getItem('token')) {
      try {
        const res = await apiClient.post<Task>('/api/tasks', {
          name: taskData.name,
          description: taskData.description,
          ...(deadlineISO ? { deadline: deadlineISO } : {}),
          priority: taskData.priority,
          status: taskData.status || 'active',
          project_id: taskData.project_id || '',
          subtasks: taskData.subtasks || [],
        });
        createdTask = {
          ...res.data,
          project_id: res.data.project_id ?? taskData.project_id ?? '',
          subtasks: Array.isArray(res.data.subtasks) ? res.data.subtasks : taskData.subtasks || [],
        };
      } catch (err) {
        console.warn('Сервер недоступен, создание задачи локально:', err);
        createdTask = {
          ...taskData,
          id: 'task_' + Date.now(),
          date_created: new Date().toISOString().split('T')[0],
        };
      }
    } else {
      createdTask = {
        ...taskData,
        id: 'task_' + Date.now(),
        date_created: new Date().toISOString().split('T')[0],
      };
    }

    // Сохраняем в локальное состояние
    const current = getLocal<Task[]>(STORAGE_KEYS.TASKS, []);
    const updated = [createdTask, ...current];
    setLocal(STORAGE_KEYS.TASKS, updated);
    return createdTask;
  },

  // Реальный бэкенд: DELETE /api/tasks/{id} (ставит status='deleted')
  deleteTask: async (taskId: string | number): Promise<void> => {
    if (localStorage.getItem('token')) {
      try {
        await apiClient.delete(`/api/tasks/${taskId}`);
      } catch (err) {
        console.warn('Сервер недоступен, удаление задачи локально:', err);
      }
    }

    const current = getLocal<Task[]>(STORAGE_KEYS.TASKS, []);
    const updated = current.map((t) => (t.id === taskId ? { ...t, status: 'deleted' as const } : t));
    setLocal(STORAGE_KEYS.TASKS, updated);
  },

  // Реальный бэкенд: PUT /api/tasks/{id}
  updateTask: async (taskId: string | number, updates: Partial<Task>): Promise<Task> => {
    if (localStorage.getItem('token')) {
      try {
        const payload: Partial<Task> = { ...updates };
        if (updates.deadline !== undefined) {
          const deadlineISO = formatDeadlineToISO(updates.deadline);
          if (deadlineISO) {
            payload.deadline = deadlineISO;
          } else {
            delete payload.deadline;
          }
        }
        await apiClient.put(`/api/tasks/${taskId}`, payload);
      } catch (err) {
        console.warn('Сервер недоступен, обновление задачи локально:', err);
      }
    }

    const current = getLocal<Task[]>(STORAGE_KEYS.TASKS, []);
    const updated = current.map((t) => (t.id === taskId ? { ...t, ...updates } : t));
    setLocal(STORAGE_KEYS.TASKS, updated);
    const result = updated.find((t) => t.id === taskId);
    if (!result) throw new Error('Task not found');
    return result;
  },

  // Отметка задачи как выполненной: PATCH /api/tasks/{id}/complete + завершение всех подзадач
  completeTask: async (taskId: string | number): Promise<void> => {
    const current = getLocal<Task[]>(STORAGE_KEYS.TASKS, []);
    const target = current.find((t) => t.id === taskId);
    const completedSubtasks = (target?.subtasks || []).map((sub) => ({
      ...sub,
      completed: true,
    }));

    if (localStorage.getItem('token')) {
      try {
        await apiClient.patch(`/api/tasks/${taskId}/complete`);
        if (target && completedSubtasks.length > 0) {
          const deadlineISO = formatDeadlineToISO(target.deadline);
          await apiClient.put(`/api/tasks/${taskId}`, {
            ...target,
            ...(deadlineISO ? { deadline: deadlineISO } : {}),
            status: 'completed',
            subtasks: completedSubtasks,
          });
        }
      } catch (err) {
        console.warn('Сервер недоступен, завершение задачи локально:', err);
      }
    }

    const updated = current.map((t) =>
      t.id === taskId
        ? { ...t, status: 'completed' as const, subtasks: completedSubtasks }
        : t
    );
    setLocal(STORAGE_KEYS.TASKS, updated);
  },

  // Восстановление удаленной задачи (перевод из 'deleted' в 'active'): PATCH /api/tasks/{id}/restore
  restoreTask: async (taskId: string | number): Promise<Task> => {
    if (localStorage.getItem('token')) {
      try {
        await apiClient.patch(`/api/tasks/${taskId}/restore`);
      } catch (err) {
        console.warn('Сервер недоступен, восстановление задачи локально:', err);
      }
    }

    const current = getLocal<Task[]>(STORAGE_KEYS.TASKS, []);
    const updated = current.map((t) =>
      t.id === taskId ? { ...t, status: 'active' as const } : t
    );
    setLocal(STORAGE_KEYS.TASKS, updated);
    const result = updated.find((t) => t.id === taskId);
    if (!result) throw new Error('Task not found');
    return result;
  },

  // Добавление подзадачи
  addSubtask: async (taskId: string | number, title: string): Promise<Task> => {
    const current = getLocal<Task[]>(STORAGE_KEYS.TASKS, []);
    const task = current.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found');

    const newSubtask = {
      id: 'sub_' + Date.now(),
      title,
      completed: false,
    };
    const updatedSubtasks = [...(task.subtasks || []), newSubtask];
    const nextStatus = task.status === 'completed' ? 'active' : task.status;
    return tasksApi.updateTask(taskId, {
      ...task,
      subtasks: updatedSubtasks,
      status: nextStatus,
    });
  },

  // Переключение состояния подзадачи с автопереводом между 'active' и 'completed' при 100%
  toggleSubtask: async (taskId: string | number, subtaskId: string): Promise<Task> => {
    const current = getLocal<Task[]>(STORAGE_KEYS.TASKS, []);
    const task = current.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found');

    const updatedSubtasks = (task.subtasks || []).map((sub) =>
      sub.id === subtaskId ? { ...sub, completed: !sub.completed } : sub
    );
    const allDone = updatedSubtasks.length > 0 && updatedSubtasks.every((sub) => sub.completed);
    let nextStatus = task.status;
    if (task.status !== 'deleted') {
      if (allDone) {
        nextStatus = 'completed';
      } else if (task.status === 'completed') {
        nextStatus = 'active';
      }
    }
    return tasksApi.updateTask(taskId, {
      ...task,
      subtasks: updatedSubtasks,
      status: nextStatus,
    });
  },

  // Полная очистка корзины: DELETE /api/tasks/trash
  emptyTrash: async (projectId?: string): Promise<void> => {
    if (localStorage.getItem('token')) {
      try {
        await apiClient.delete('/api/tasks/trash', {
          params: projectId ? { project_id: projectId } : undefined,
        });
      } catch (err) {
        console.warn('Сервер недоступен, очистка корзины локально:', err);
      }
    }

    const current = getLocal<Task[]>(STORAGE_KEYS.TASKS, []);
    const updated = current.filter((t) => {
      if (t.status !== 'deleted') return true;
      if (projectId && t.project_id && t.project_id !== projectId) return true;
      return false;
    });
    setLocal(STORAGE_KEYS.TASKS, updated);
  },
};

// ----------------------------------------------------
// PROJECTS API (Интеграция с Go Backend: /api/projects)
// ----------------------------------------------------
export const projectsApi = {
  getProjects: async (): Promise<Project[]> => {
    if (!localStorage.getItem('token')) {
      return getLocal<Project[]>(STORAGE_KEYS.PROJECTS, []);
    }
    try {
      const res = await apiClient.get<Project[] | null>('/api/projects');
      const serverProjects = Array.isArray(res.data) ? res.data : [];
      setLocal(STORAGE_KEYS.PROJECTS, serverProjects);
      return serverProjects;
    } catch {
      return getLocal<Project[]>(STORAGE_KEYS.PROJECTS, []);
    }
  },

  createProject: async (name: string): Promise<Project> => {
    const cleanName = name.trim();
    let created: Project;
    if (localStorage.getItem('token')) {
      try {
        const res = await apiClient.post<Project>('/api/projects', { name: cleanName });
        created = res.data;
      } catch {
        created = { id: 'proj_' + Date.now(), name: cleanName };
      }
    } else {
      created = { id: 'proj_' + Date.now(), name: cleanName };
    }

    const current = getLocal<Project[]>(STORAGE_KEYS.PROJECTS, []);
    setLocal(STORAGE_KEYS.PROJECTS, [...current, created]);
    return created;
  },

  renameProject: async (id: string, name: string): Promise<Project | undefined> => {
    const current = getLocal<Project[]>(STORAGE_KEYS.PROJECTS, []);
    const clean = name.trim();
    if (!clean) return current.find((p) => p.id === id);

    if (localStorage.getItem('token')) {
      try {
        await apiClient.put(`/api/projects/${id}`, { name: clean });
      } catch (err) {
        console.warn('Сервер недоступен, переименование папки локально:', err);
      }
    }

    const updated = current.map((p) => (p.id === id ? { ...p, name: clean } : p));
    setLocal(STORAGE_KEYS.PROJECTS, updated);
    return updated.find((p) => p.id === id);
  },

  deleteProject: async (id: string): Promise<void> => {
    if (localStorage.getItem('token')) {
      try {
        await apiClient.delete(`/api/projects/${id}`);
      } catch (err) {
        console.warn('Сервер недоступен, удаление папки локально:', err);
      }
    }

    const current = getLocal<Project[]>(STORAGE_KEYS.PROJECTS, []);
    const updated = current.filter((p) => p.id !== id);
    setLocal(STORAGE_KEYS.PROJECTS, updated);
  },
};

// ----------------------------------------------------
// USER PROFILE & SETTINGS API
// TODO: подключить к API бэкенда (GET /api/user, PUT /api/user, PUT /api/settings)
// ----------------------------------------------------
const buildUserInitials = (value: string): string => {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}.`.toUpperCase();
  }
  if (parts.length === 1) {
    return `${parts[0].slice(0, 2)}.`.toUpperCase();
  }
  return 'П.';
};

export const userApi = {
  getProfile: async (): Promise<UserProfile> => {
    if (localStorage.getItem('token')) {
      try {
        const res = await apiClient.get<{
          id: number;
          login: string;
          name: string;
          email: string;
          phone: string;
          avatar?: string;
          notification_settings?: NotificationSettings;
        }>('/api/profile');
        const p = res.data;
        const displayName = p.name || p.login || '';
        const profile: UserProfile = {
          id: p.id,
          login: p.login,
          name: displayName,
          email: p.email || '',
          phone: p.phone || '',
          initials: buildUserInitials(displayName),
          avatar: p.avatar || undefined,
        };
        setLocal(STORAGE_KEYS.USER, profile);
        if (p.notification_settings) {
          setLocal(STORAGE_KEYS.SETTINGS, p.notification_settings);
        }
        return profile;
      } catch {
        // fallback to localStorage
      }
    }

    const saved = getLocal<UserProfile | null>(STORAGE_KEYS.USER, null);
    if (saved && (saved.name || saved.login)) {
      return saved;
    }

    const currentLogin = localStorage.getItem('current_user_login') || '';
    if (currentLogin) {
      return {
        ...INITIAL_USER,
        login: currentLogin,
        name: currentLogin,
        initials: buildUserInitials(currentLogin),
      };
    }

    return INITIAL_USER;
  },

  updateProfile: async (profile: Partial<UserProfile>): Promise<UserProfile> => {
    const current = getLocal<UserProfile>(STORAGE_KEYS.USER, INITIAL_USER);
    const merged: UserProfile = {
      ...current,
      ...profile,
      initials: profile.initials || buildUserInitials(profile.name || current.name || current.login || ''),
    };

    if (localStorage.getItem('token')) {
      try {
        await apiClient.put('/api/profile', {
          ...(profile.name !== undefined ? { name: profile.name } : {}),
          ...(profile.email !== undefined ? { email: profile.email } : {}),
          ...(profile.phone !== undefined ? { phone: profile.phone } : {}),
          ...(Object.prototype.hasOwnProperty.call(profile, 'avatar')
            ? { avatar: profile.avatar || '' }
            : {}),
        });
      } catch (err) {
        console.warn('Сервер недоступен, сохранение профиля локально:', err);
      }
    }

    setLocal(STORAGE_KEYS.USER, merged);
    return merged;
  },

  getNotificationSettings: async (): Promise<NotificationSettings> => {
    if (localStorage.getItem('token')) {
      try {
        const res = await apiClient.get<{ notification_settings?: NotificationSettings }>('/api/profile');
        if (res.data?.notification_settings) {
          setLocal(STORAGE_KEYS.SETTINGS, res.data.notification_settings);
          return res.data.notification_settings;
        }
      } catch {
        // fallback to localStorage
      }
    }
    return getLocal<NotificationSettings>(STORAGE_KEYS.SETTINGS, INITIAL_NOTIFICATION_SETTINGS);
  },

  updateNotificationSettings: async (settings: Partial<NotificationSettings>): Promise<NotificationSettings> => {
    const current = getLocal<NotificationSettings>(STORAGE_KEYS.SETTINGS, INITIAL_NOTIFICATION_SETTINGS);
    const updated = { ...current, ...settings };

    if (localStorage.getItem('token')) {
      try {
        await apiClient.put('/api/profile', { notification_settings: updated });
      } catch (err) {
        console.warn('Сервер недоступен, сохранение настроек локально:', err);
      }
    }

    setLocal(STORAGE_KEYS.SETTINGS, updated);
    return updated;
  },
};

// ----------------------------------------------------
// NOTIFICATIONS API
// TODO: подключить к API бэкенда (GET /api/notifications, PATCH /api/notifications/{id}/read)
// ----------------------------------------------------
export const notificationsApi = {
  getNotifications: async () => {
    return getLocal<Array<{ id: string; title: string; description: string; unread: boolean; date?: string }>>(
      STORAGE_KEYS.NOTIFICATIONS,
      []
    );
  },

  addNotification: async (title: string, description: string) => {
    const current = getLocal<Array<{ id: string; title: string; description: string; unread: boolean; date?: string }>>(
      STORAGE_KEYS.NOTIFICATIONS,
      []
    );
    const newItem = {
      id: 'notif_' + Date.now(),
      title,
      description,
      unread: true,
      date: 'Сегодня',
    };
    const updated = [newItem, ...current].slice(0, 20);
    setLocal(STORAGE_KEYS.NOTIFICATIONS, updated);
    return updated;
  },

  markAllAsRead: async () => {
    const current = getLocal<Array<{ id: string; title: string; description: string; unread: boolean; date?: string }>>(
      STORAGE_KEYS.NOTIFICATIONS,
      []
    );
    const updated = current.map((n) => ({ ...n, unread: false }));
    setLocal(STORAGE_KEYS.NOTIFICATIONS, updated);
    return updated;
  },
};

interface BackendReportResponse {
  total_tasks: number;
  completed_tasks: number;
  active_tasks: number;
  overdue_tasks: number;
  high_priority: number;
}

const formatDisplayPeriodDate = (isoDate?: string): string => {
  if (!isoDate) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  return `${match[3]}.${match[2]}.${match[1]}`;
};

const toLocalDateStr = (value?: string): string => {
  const raw = value?.trim();
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '';
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const buildDailyStats = (tasks: Task[], start?: string, end?: string) => {
  const byDay = new Map<string, { total: number; completed: number }>();

  for (const task of tasks) {
    if (task.status === 'deleted') continue;
    const rawDate = toLocalDateStr(task.deadline) || toLocalDateStr(task.date_created);
    if (!rawDate) continue;
    if (start && rawDate < start) continue;
    if (end && rawDate > end) continue;

    const entry = byDay.get(rawDate) || { total: 0, completed: 0 };
    entry.total += 1;
    if (task.status === 'completed') entry.completed += 1;
    byDay.set(rawDate, entry);
  }

  return Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, counts]) => ({
      date: `${date.slice(8, 10)}.${date.slice(5, 7)}`,
      percentage: counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0,
    }));
};

// ----------------------------------------------------
// REPORTS API (Интеграция с Go Backend: GET /api/reports)
// ----------------------------------------------------
export const reportsApi = {
  getReports: async (start?: string, end?: string): Promise<ReportData> => {
    const freshTasks = await tasksApi.getTasks();

    try {
      const res = await apiClient.get<BackendReportResponse>('/api/reports', {
        params: {
          ...(start ? { start } : {}),
          ...(end ? { end } : {}),
        },
      });
      const data = res.data;
      const totalTasks = data.total_tasks ?? 0;
      const completedTasks = data.completed_tasks ?? 0;

      return {
        periodStart: formatDisplayPeriodDate(start) || 'Весь период',
        periodEnd: formatDisplayPeriodDate(end) || 'Сегодня',
        totalTasks,
        completedTasks,
        activeTasks: data.active_tasks ?? 0,
        overdueTasks: data.overdue_tasks ?? 0,
        highPriority: data.high_priority ?? 0,
        progressPercent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        dailyStats: buildDailyStats(freshTasks, start, end),
      };
    } catch {
      // Офлайн-расчет по локальным задачам при недоступном бэкенде
      const visible = freshTasks.filter((t) => t.status !== 'deleted');
      const totalTasks = visible.length;
      const completedTasks = visible.filter((t) => t.status === 'completed').length;
      const activeTasks = visible.filter((t) => t.status === 'active' || !t.status).length;
      const highPriority = visible.filter((t) => t.priority === 'high').length;

      return {
        periodStart: formatDisplayPeriodDate(start) || 'Весь период',
        periodEnd: formatDisplayPeriodDate(end) || 'Сегодня',
        totalTasks,
        completedTasks,
        activeTasks,
        highPriority,
        progressPercent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        dailyStats: buildDailyStats(visible, start, end),
      };
    }
  },

  // Скачивание PDF-отчета с сервера через Blob: GET /api/reports/pdf
  downloadReportPdf: async (start?: string, end?: string): Promise<void> => {
    try {
      const res = await apiClient.get<Blob>('/api/reports/pdf', {
        params: {
          ...(start ? { start } : {}),
          ...(end ? { end } : {}),
        },
        responseType: 'blob',
      });

      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `report_${start || 'all'}_${end || 'now'}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      throw new Error('Экспорт в PDF недоступен на сервере. Используйте выгрузку в CSV');
    }
  },

  // Экспорт отчета в CSV с аналитической сводкой (UTF-8 с BOM для корректного открытия в Excel)
  downloadReportCsv: (report: ReportData): void => {
    const overdue = report.overdueTasks ?? 0;
    const highPriority = report.highPriority ?? 0;
    const conclusion =
      report.totalTasks === 0
        ? 'За выбранный период задач нет'
        : overdue > 0
        ? `Есть просроченные задачи (${overdue} шт.) — рекомендуется выполнить их в первую очередь`
        : report.progressPercent === 100
        ? 'Отличный результат: все задачи за период выполнены в срок'
        : `Выполнено ${report.progressPercent}% задач. В работе с высоким приоритетом: ${highPriority} шт.`;

    const rows = [
      ['Показатель', 'Значение'],
      ['Период', `${report.periodStart} - ${report.periodEnd}`],
      ['Всего задач', String(report.totalTasks)],
      ['Выполнено', String(report.completedTasks)],
      ['Активные', String(report.activeTasks ?? 0)],
      ['Просроченные', String(overdue)],
      ['Высокий приоритет', String(highPriority)],
      ['Прогресс (%)', String(report.progressPercent)],
      ['Аналитический вывод', conclusion],
      [],
      ['Дата', 'Выполнение (%)'],
      ...report.dailyStats.map((item) => [item.date, String(item.percentage)]),
    ];

    const csvContent = '\uFEFF' + rows.map((r) => r.join(';')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'report.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
