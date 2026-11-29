import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, NotificationSettings } from '../types';
import { authApi, userApi } from '../api';
import { INITIAL_USER, INITIAL_NOTIFICATION_SETTINGS } from '../mocks/initialData';

interface AuthContextType {
  isAuthenticated: boolean;
  isAuthChecking: boolean;
  user: UserProfile;
  token: string | null;
  login: (loginValue: string, password: string) => Promise<void>;
  register: (loginValue: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (data: Partial<UserProfile>) => Promise<void>;
  notificationSettings: NotificationSettings;
  updateNotificationSettings: (data: Partial<NotificationSettings>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const buildInitials = (value: string): string => {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  if (parts.length === 1) {
    return parts[0][0].toUpperCase();
  }
  return 'П';
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => {
    const savedToken = localStorage.getItem('token');
    // Чистим устаревший demo_token, чтобы не было авто-входа без авторизации
    if (savedToken === 'demo_token') {
      localStorage.removeItem('token');
      return null;
    }
    return savedToken;
  });
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => {
    const savedToken = localStorage.getItem('token');
    return !!savedToken && savedToken !== 'demo_token';
  });
  const [user, setUser] = useState<UserProfile>(INITIAL_USER);
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(INITIAL_NOTIFICATION_SETTINGS);

  useEffect(() => {
    let isMounted = true;

    // Валидируем сохраненный токен при старте приложения
    const verifyToken = async () => {
      if (!token) {
        if (isMounted) {
          setUser(INITIAL_USER);
          setNotificationSettings(INITIAL_NOTIFICATION_SETTINGS);
          setIsAuthChecking(false);
        }
        return;
      }

      const isValid = await authApi.checkAuth();
      if (!isMounted) return;

      if (!isValid) {
        authApi.logout();
        setToken(null);
        setUser(INITIAL_USER);
        setIsAuthChecking(false);
        return;
      }

      // Загрузка профиля и настроек только для авторизованного пользователя
      userApi.getProfile().then((data) => {
        if (isMounted) setUser(data);
      });
      userApi.getNotificationSettings().then((data) => {
        if (isMounted) setNotificationSettings(data);
      });
      setIsAuthChecking(false);
    };

    verifyToken();

    return () => {
      isMounted = false;
    };
  }, [token]);

  const login = async (loginValue: string, password: string) => {
    const cleanLogin = loginValue.trim();
    const res = await authApi.login(cleanLogin, password);
    const existing = await userApi.getProfile();
    const nextName = existing.name || cleanLogin;
    const savedProfile = await userApi.updateProfile({
      login: cleanLogin,
      name: nextName,
      initials: existing.initials && existing.initials !== 'П' && existing.initials !== 'П.'
        ? existing.initials.replace(/\.$/, '')
        : buildInitials(nextName),
    });
    setUser(savedProfile);
    setToken(res.token);
  };

  const register = async (loginValue: string, email: string, password: string) => {
    const cleanLogin = loginValue.trim();
    const cleanEmail = email.trim();
    await authApi.register(cleanLogin, cleanEmail, password);
    // Вход на бэкенде идет по login, поэтому сразу авторизуемся и сохраняем профиль нового пользователя
    const res = await authApi.login(cleanLogin, password);
    const savedProfile = await userApi.updateProfile({
      login: cleanLogin,
      name: cleanLogin,
      email: cleanEmail,
      phone: '',
      initials: buildInitials(cleanLogin),
      avatar: undefined,
    });
    setUser(savedProfile);
    setToken(res.token);
  };

  const logout = () => {
    authApi.logout();
    setToken(null);
  };

  const updateUser = async (data: Partial<UserProfile>) => {
    const updated = await userApi.updateProfile(data);
    setUser(updated);
  };

  const updateNotificationSettings = async (data: Partial<NotificationSettings>) => {
    const updated = await userApi.updateNotificationSettings(data);
    setNotificationSettings(updated);
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: !!token,
        isAuthChecking,
        user,
        token,
        login,
        register,
        logout,
        updateUser,
        notificationSettings,
        updateNotificationSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
