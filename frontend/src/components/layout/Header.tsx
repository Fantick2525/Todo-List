import React, { useEffect, useMemo, useState } from 'react';
import { Search, Bell, ChevronDown, ChevronUp, X, Menu, Moon, Sun } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTasks } from '../../context/TaskContext';
import { useTheme } from '../../context/ThemeContext';
import { NotificationDropdown } from '../notifications/NotificationDropdown';
import { ProfileDropdown } from '../profile/ProfileDropdown';
import { notificationsApi } from '../../api';
import { NotificationItem } from '../../types';
import { formatShortTaskDate, isTaskOverdue, parseTaskDate } from '../../utils/date';

interface HeaderProps {
  onNavigate: (page: 'home' | 'board' | 'profile' | 'reports') => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onToggleSidebar?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onNavigate, onOpenAuth, onToggleSidebar }) => {
  const { isAuthenticated, user, notificationSettings } = useAuth();
  const { tasks, searchQuery, setSearchQuery } = useTasks();
  const { theme, toggleTheme } = useTheme();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [storedNotifications, setStoredNotifications] = useState<NotificationItem[]>([]);
  const [readDeadlineIds, setReadDeadlineIds] = useState<string[]>([]);

  useEffect(() => {
    notificationsApi.getNotifications().then(setStoredNotifications);
  }, [tasks, isNotifOpen]);

  // Автогенерация уведомлений по дедлайнам активных задач с учетом настройки deadlineReminders
  const deadlineNotifications = useMemo<NotificationItem[]>(() => {
    if (!notificationSettings.deadlineReminders) return [];

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    const items: NotificationItem[] = [];

    for (const task of tasks) {
      if (task.status === 'completed' || task.status === 'deleted') continue;

      if (isTaskOverdue(task.deadline, task.status)) {
        const id = `deadline-overdue-${task.id}`;
        items.push({
          id,
          title: 'Задача просрочена',
          description: `«${task.name}» — срок выполнения (${formatShortTaskDate(task.deadline)}) уже прошёл`,
          unread: !readDeadlineIds.includes(id),
        });
        continue;
      }

      const parsed = parseTaskDate(task.deadline);
      if (!parsed) continue;
      const deadlineStart = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();
      const diff = deadlineStart - todayStart;

      if (diff >= 0 && diff <= threeDaysMs) {
        const id = `deadline-soon-${task.id}`;
        items.push({
          id,
          title: 'Срок задачи близко',
          description: `«${task.name}» нужно выполнить до ${formatShortTaskDate(task.deadline)}`,
          unread: !readDeadlineIds.includes(id),
        });
      }
    }

    return items;
  }, [tasks, notificationSettings.deadlineReminders, readDeadlineIds]);

  const notifications = useMemo(
    () => [...deadlineNotifications, ...storedNotifications],
    [deadlineNotifications, storedNotifications]
  );

  const hasUnread = notifications.some((n) => n.unread);

  const handleMarkAllRead = async () => {
    const updated = await notificationsApi.markAllAsRead();
    setStoredNotifications(updated);
    setReadDeadlineIds((prev) => [
      ...new Set([...prev, ...deadlineNotifications.map((n) => n.id)]),
    ]);
  };

  return (
    <header className="h-18 bg-white border-b border-gray-100 px-6 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-sm">
      {/* Left: Mobile Menu & Brand Logo */}
      <div className="flex items-center gap-3 sm:gap-8">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="md:hidden p-2 rounded-xl text-gray-600 hover:bg-gray-100 transition-colors"
            aria-label="Меню проектов"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <button
          onClick={() => onNavigate('home')}
          className="text-2xl font-extrabold text-[#173778] tracking-tight hover:opacity-90 transition-opacity focus:outline-none"
        >
          TaskBoard
        </button>

        {/* Search Bar */}
        <div className="relative w-64 md:w-80">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-gray-500" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск задач..."
            className="block w-full pl-10 pr-9 py-2 border border-[#bfdbfe]/60 rounded-xl bg-[#eef4ff]/50 text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#1d5bd8]/30 focus:border-[#1d5bd8] transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Очистить поиск"
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Right: Auth buttons or Notifications & User profile */}
      {!isAuthenticated ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenAuth?.('login')}
            className="px-4 py-2 rounded-xl text-sm font-bold text-[#1d5bd8] hover:bg-blue-50 transition-colors"
          >
            Войти
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth?.('register')}
            className="px-4 py-2 rounded-xl bg-[#1d5bd8] text-white text-sm font-bold shadow-sm hover:bg-[#1a50c0] transition-colors"
          >
            Регистрация
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-4 relative">
          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
            aria-label="Переключить тему"
            className="p-2 rounded-full hover:bg-gray-100 text-gray-600 transition-colors focus:outline-none"
          >
            {theme === 'dark' ? (
              <Sun className="w-5 h-5 text-amber-400" />
            ) : (
              <Moon className="w-5 h-5 text-gray-600" />
            )}
          </button>

          {/* Notifications Icon */}
          <div className="relative">
            <button
              onClick={() => {
                setIsNotifOpen(!isNotifOpen);
                setIsProfileOpen(false);
              }}
              className="p-2 rounded-full hover:bg-gray-100 text-gray-600 transition-colors relative focus:outline-none"
              aria-label="Уведомления"
            >
              <Bell className="w-5 h-5 text-gray-600" />
              {hasUnread && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#ef4444] ring-2 ring-white" />
              )}
            </button>

            <NotificationDropdown
              isOpen={isNotifOpen}
              onClose={() => setIsNotifOpen(false)}
              notifications={notifications}
              hasUnread={hasUnread}
              onMarkAllRead={handleMarkAllRead}
            />
          </div>

          {/* User Pill / Profile Button */}
          <div className="relative">
            <button
              onClick={() => {
                setIsProfileOpen(!isProfileOpen);
                setIsNotifOpen(false);
              }}
              className="flex items-center gap-2.5 p-1 rounded-full hover:bg-gray-50 transition-colors focus:outline-none"
            >
              <div className="w-9 h-9 rounded-full bg-[#ef4444] text-white flex items-center justify-center font-bold text-xs shadow-sm overflow-hidden">
                {user.avatar ? (
                  <img src={user.avatar} alt={user.name || user.login} className="w-full h-full object-cover" />
                ) : (
                  (user.initials || 'П').replace(/\.$/, '')
                )}
              </div>
              <span className="font-semibold text-gray-900 text-sm hidden sm:inline">
                {(() => {
                  const displayName = (user.name || user.login || 'Пользователь').trim();
                  const parts = displayName.split(/\s+/);
                  return parts[1] ? `${parts[0]} ${parts[1][0]}.` : parts[0];
                })()}
              </span>
              {isProfileOpen ? (
                <ChevronUp className="w-4 h-4 text-gray-700" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-700" />
              )}
            </button>

            <ProfileDropdown
              isOpen={isProfileOpen}
              onClose={() => setIsProfileOpen(false)}
              onNavigate={onNavigate}
            />
          </div>
        </div>
      )}
    </header>
  );
};
