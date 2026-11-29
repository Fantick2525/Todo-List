import React, { useEffect, useRef, useState } from 'react';
import { User, Bell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../api';
import { Switch } from '../components/ui/Switch';
import { NotificationSettings } from '../types';

interface ProfilePageProps {
  onBack: () => void;
}

const getInitialsFromName = (fullName: string): string => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}.`.toUpperCase();
  }
  if (parts.length === 1) {
    return `${parts[0].slice(0, 2)}.`.toUpperCase();
  }
  return 'П.';
};

export const ProfilePage: React.FC<ProfilePageProps> = ({ onBack }) => {
  const { user, token, updateUser, notificationSettings, updateNotificationSettings } = useAuth();
  const { showToast } = useToast();

  // Profile form state
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone);
  const [avatarPreview, setAvatarPreview] = useState(user.avatar || '');
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState('***********************');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Notification settings state
  const [settings, setSettings] = useState(notificationSettings);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    setName(user.name);
    setEmail(user.email);
    setPhone(user.phone);
    setAvatarPreview(user.avatar || '');
  }, [user]);

  useEffect(() => {
    setSettings(notificationSettings);
  }, [notificationSettings]);

  const handleToggleSetting = async (key: keyof NotificationSettings, checked: boolean) => {
    const next = { ...settings, [key]: checked };
    setSettings(next);
    await updateNotificationSettings({ [key]: checked });
    if (key === 'pushNotifications' && checked && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    showToast('Настройка уведомлений обновлена', 'info');
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAvatarError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setAvatarError('Выберите файл изображения (PNG, JPG, WebP)');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setAvatarError('Размер фото не должен превышать 2 МБ');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setAvatarPreview(dataUrl);
      await updateUser({ avatar: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarRemove = async () => {
    setAvatarError(null);
    setAvatarPreview('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    await updateUser({ avatar: undefined });
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setProfileError(null);

    const cleanEmail = email.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setProfileError('Введите корректный адрес электронной почты');
      return;
    }

    const cleanPhone = phone.trim();
    if (cleanPhone) {
      const digitsOnly = cleanPhone.replace(/[^\d]/g, '');
      if (digitsOnly.length < 10 || digitsOnly.length > 15) {
        setProfileError('Телефон должен содержать от 10 до 15 цифр');
        return;
      }
    }

    if (isChangingPassword) {
      if (newPassword.length < 8) {
        setPasswordError('Новый пароль должен содержать минимум 8 символов');
        return;
      }
      if (newPassword !== confirmNewPassword) {
        setPasswordError('Пароли не совпадают');
        return;
      }
      try {
        await authApi.resetPassword(token || '', newPassword);
        setIsChangingPassword(false);
        setNewPassword('');
        setConfirmNewPassword('');
      } catch (err: unknown) {
        setPasswordError((err as Error).message || 'Не удалось изменить пароль');
        return;
      }
    }

    const cleanName = name.trim() || user.name;
    await updateUser({
      name: cleanName,
      email,
      phone,
      initials: getInitialsFromName(cleanName),
      avatar: avatarPreview || undefined,
    });
    await updateNotificationSettings(settings);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="flex-1 p-6 md:p-10 overflow-y-auto max-w-4xl">
      {/* Back link */}
      <button
        onClick={onBack}
        className="text-[#1d5bd8] text-sm font-bold flex items-center gap-1.5 mb-6 hover:underline focus:outline-none"
      >
        <span>←</span>
        <span>Назад</span>
      </button>

      <form onSubmit={handleSaveAll} className="space-y-10">
        {/* Section: Личные данные */}
        <div>
          <div className="flex items-center gap-2 mb-6">
            <User className="w-6 h-6 text-gray-900" />
            <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
              Личные данные
            </h1>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            {/* Avatar Column */}
            <div className="md:col-span-4 flex flex-col items-center">
              <div className="w-28 h-28 rounded-full bg-[#1d5bd8] text-white flex items-center justify-center font-bold text-3xl shadow-md mb-5 select-none overflow-hidden">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="Аватар профиля"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getInitialsFromName(name).replace('.', '')
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-1.5 rounded-full border border-gray-400 text-xs font-semibold text-gray-800 hover:bg-gray-50 transition-colors"
                >
                  Загрузить
                </button>
                <button
                  type="button"
                  disabled={!avatarPreview}
                  onClick={handleAvatarRemove}
                  className="px-4 py-1.5 rounded-full bg-[#ef4444] text-xs font-semibold text-white hover:bg-red-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Удалить
                </button>
              </div>

              {avatarError && (
                <p className="mt-2 text-xs font-semibold text-[#ef4444] text-center">
                  {avatarError}
                </p>
              )}
            </div>

            {/* Inputs Column */}
            <div className="md:col-span-8 space-y-4">
              <div>
                <label className="block text-sm font-bold text-gray-900 mb-1.5">
                  Имя профиля
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1d5bd8]/30 focus:border-[#1d5bd8] transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-900 mb-1.5">
                  Почта
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1d5bd8]/30 focus:border-[#1d5bd8] transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-900 mb-1.5">
                  Номер телефона
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1d5bd8]/30 focus:border-[#1d5bd8] transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-900 mb-1.5">
                  {isChangingPassword ? 'Новый пароль' : 'Пароль'}
                </label>
                <input
                  type="password"
                  value={isChangingPassword ? newPassword : password}
                  onChange={(e) => {
                    if (isChangingPassword) {
                      setNewPassword(e.target.value);
                      setPasswordError(null);
                    } else {
                      setPassword(e.target.value);
                    }
                  }}
                  readOnly={!isChangingPassword}
                  placeholder={isChangingPassword ? 'Минимум 8 символов' : ''}
                  className={`w-full px-4 py-2.5 rounded-2xl border text-sm focus:outline-none focus:ring-2 transition-all ${
                    passwordError
                      ? 'border-[#ef4444] focus:ring-[#ef4444]/30'
                      : 'border-gray-300 focus:ring-[#1d5bd8]/30 focus:border-[#1d5bd8]'
                  }`}
                />

                {isChangingPassword && (
                  <div className="mt-3">
                    <label className="block text-sm font-bold text-gray-900 mb-1.5">
                      Повторите новый пароль
                    </label>
                    <input
                      type="password"
                      value={confirmNewPassword}
                      onChange={(e) => {
                        setConfirmNewPassword(e.target.value);
                        setPasswordError(null);
                      }}
                      placeholder="Минимум 8 символов"
                      className={`w-full px-4 py-2.5 rounded-2xl border text-sm focus:outline-none focus:ring-2 transition-all ${
                        passwordError
                          ? 'border-[#ef4444] focus:ring-[#ef4444]/30'
                          : 'border-gray-300 focus:ring-[#1d5bd8]/30 focus:border-[#1d5bd8]'
                      }`}
                    />
                  </div>
                )}

                {passwordError && (
                  <p className="mt-2 text-xs font-semibold text-[#ef4444]">
                    {passwordError}
                  </p>
                )}

                <div className="flex justify-end mt-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (isChangingPassword) {
                        setNewPassword('');
                        setConfirmNewPassword('');
                        setPasswordError(null);
                      }
                      setIsChangingPassword(!isChangingPassword);
                    }}
                    className="px-6 py-2 rounded-xl bg-[#1d5bd8] text-white text-xs font-bold hover:bg-[#1a50c0] transition-colors focus:outline-none"
                  >
                    {isChangingPassword ? 'Отменить смену' : 'Изменить пароль'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section: Уведомления */}
        <div className="pt-4">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="w-5 h-5 text-gray-900" />
            <h2 className="text-xl font-bold text-gray-900">Уведомления</h2>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200/90 shadow-sm divide-y divide-gray-100 overflow-hidden">
            {/* Email */}
            <div className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-gray-900">Email - уведомления</div>
                <div className="text-xs text-gray-500">
                  Письма с напоминаниями на привязанную почту
                </div>
              </div>
              <Switch
                checked={settings.emailNotifications}
                onChange={(checked) => handleToggleSetting('emailNotifications', checked)}
              />
            </div>

            {/* Push */}
            <div className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-gray-900">Push - уведомления</div>
                <div className="text-xs text-gray-500">
                  Всплывающие уведомления в браузере и на мобильном устройстве
                </div>
              </div>
              <Switch
                checked={settings.pushNotifications}
                onChange={(checked) => handleToggleSetting('pushNotifications', checked)}
              />
            </div>

            {/* Deadline Reminders */}
            <div className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-gray-900">Напоминание о дедлайнах</div>
                <div className="text-xs text-gray-500">
                  Уведомлять заранее до истечения срока задач
                </div>
              </div>
              <Switch
                checked={settings.deadlineReminders}
                onChange={(checked) => handleToggleSetting('deadlineReminders', checked)}
              />
            </div>

            {/* Board Changes */}
            <div className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-gray-900">Изменение на досках</div>
                <div className="text-xs text-gray-500">
                  Оповещения, когда вы или участники перемещают и меняют задачи
                </div>
              </div>
              <Switch
                checked={settings.boardChanges}
                onChange={(checked) => handleToggleSetting('boardChanges', checked)}
              />
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-4 pt-4">
          {profileError && (
            <span className="text-sm font-semibold text-[#ef4444]">
              {profileError}
            </span>
          )}
          {savedSuccess && (
            <span className="text-sm font-semibold text-[#16a34a] animate-in fade-in">
              Изменения успешно сохранены!
            </span>
          )}
          <button
            type="button"
            onClick={onBack}
            className="px-8 py-2.5 rounded-full border border-gray-800 text-gray-800 text-sm font-semibold hover:bg-gray-50 transition-colors focus:outline-none"
          >
            Отменить
          </button>
          <button
            type="submit"
            className="px-8 py-2.5 rounded-full bg-[#1d5bd8] text-white text-sm font-semibold hover:bg-[#1a50c0] transition-colors focus:outline-none"
          >
            Сохранить изменения
          </button>
        </div>
      </form>
    </div>
  );
};
