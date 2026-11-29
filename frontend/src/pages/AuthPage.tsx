import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api';

type AuthMode = 'login' | 'register' | 'forgot_password' | 'reset_password';

interface AuthPageProps {
  onResetRouteExit?: () => void;
}

const getResetTokenFromUrl = (): string => {
  const params = new URLSearchParams(window.location.search);
  return params.get('token')?.trim() || '';
};

export const AuthPage: React.FC<AuthPageProps> = ({ onResetRouteExit }) => {
  const initialToken = getResetTokenFromUrl();
  const isResetPath = window.location.pathname === '/reset-password';

  const [resetToken, setResetToken] = useState(initialToken);
  const [mode, setMode] = useState<AuthMode>(() =>
    isResetPath || initialToken ? 'reset_password' : 'login'
  );
  const { login, register, logout } = useAuth();
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // Состояния полей формы
  const [loginInput, setLoginInput] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Состояния ошибок и загрузки
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<'login' | 'email' | 'password' | 'all' | null>(null);
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const clearErrors = () => {
    setErrorMessage(null);
    setErrorField(null);
    setSuccessMessage(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    if (!loginInput.trim() || !password) {
      setErrorField('all');
      setErrorMessage('Введите логин и пароль');
      return;
    }

    setLoading(true);
    try {
      await login(loginInput.trim(), password);
    } catch (err: unknown) {
      setErrorField('all');
      setErrorMessage((err as Error).message || 'Неверный логин или пароль');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    const cleanLogin = loginInput.trim();
    if (cleanLogin.length < 3 || cleanLogin.length > 50) {
      setErrorField('login');
      setErrorMessage('Логин должен содержать от 3 до 50 символов');
      return;
    }

    if (password.length < 8) {
      setErrorField('password');
      setErrorMessage('Пароль должен содержать минимум 8 символов');
      return;
    }

    if (password !== confirmPassword) {
      setErrorField('password');
      setErrorMessage('Пароли не совпадают');
      return;
    }

    setLoading(true);
    try {
      await register(cleanLogin, email.trim(), password);
    } catch (err: unknown) {
      const msg = (err as Error).message;
      if (msg.includes('существует') || msg.includes('уже есть') || msg.includes('заняты')) {
        setErrorField('all');
        setErrorMessage(msg);
      } else {
        setErrorField('all');
        setErrorMessage(msg || 'Ошибка регистрации');
      }
    } finally {
      setLoading(false);
    }
  };

  // Шаг 1 восстановления: отправка письма со ссылкой сброса на почту
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorField('email');
      setErrorMessage('Введите корректную почту');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.forgotPassword(cleanEmail);
      setSuccessMessage(
        res?.message || 'Если указанная почта зарегистрирована, письмо с инструкцией отправлено'
      );
    } catch (err: unknown) {
      setErrorField('email');
      setErrorMessage((err as Error).message || 'Не удалось отправить запрос на восстановление');
    } finally {
      setLoading(false);
    }
  };

  // Выход из режима сброса пароля с очисткой токена из URL
  const exitResetPasswordMode = (nextMode: 'login' | 'forgot_password' = 'login') => {
    if (redirectTimerRef.current !== null) {
      window.clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    if (window.location.pathname === '/reset-password' || window.location.search.includes('token=')) {
      window.history.replaceState({}, '', '/');
    }
    setResetToken('');
    setPassword('');
    setConfirmPassword('');
    setMode(nextMode);
    clearErrors();
    logout();
    onResetRouteExit?.();
  };

  // Шаг 2 восстановления: установка нового пароля по токену из ссылки
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    if (!resetToken) {
      setErrorField('all');
      setErrorMessage('В ссылке отсутствует токен для сброса пароля');
      return;
    }

    if (password.length < 8) {
      setErrorField('password');
      setErrorMessage('Пароль должен содержать минимум 8 символов');
      return;
    }

    if (password !== confirmPassword) {
      setErrorField('password');
      setErrorMessage('Пароли не совпадают');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.resetPassword(resetToken, password);
      setPassword('');
      setConfirmPassword('');
      setSuccessMessage(`${res?.message || 'Пароль успешно изменен'}. Перенаправление на вход...`);
      redirectTimerRef.current = window.setTimeout(() => {
        exitResetPasswordMode();
      }, 1500);
    } catch (err: unknown) {
      setErrorField('all');
      setErrorMessage((err as Error).message || 'Ошибка при смене пароля');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-[#edf2f9]">
      <div className="w-full max-w-[420px] bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-gray-100 animate-in fade-in zoom-in-95 duration-200">
        {/* App Title */}
        <h1 className="text-3xl font-extrabold text-center text-[#173778] mb-8 tracking-tight">
          TaskBoard
        </h1>

        {/* Toggle Pill (Вход / Регистрация) */}
        {mode !== 'forgot_password' && mode !== 'reset_password' && (
          <div className="bg-[#e9ecef] p-1.5 rounded-2xl flex items-center mb-8">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                clearErrors();
              }}
              className={`flex-1 py-2.5 text-center text-sm font-bold rounded-xl transition-all duration-200 ${
                mode === 'login'
                  ? 'bg-white text-[#1d5bd8] shadow-xs'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Вход
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                clearErrors();
              }}
              className={`flex-1 py-2.5 text-center text-sm font-bold rounded-xl transition-all duration-200 ${
                mode === 'register'
                  ? 'bg-white text-[#1d5bd8] shadow-xs'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Регистрация
            </button>
          </div>
        )}

        {/* --- ВХОД --- */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-2">
                Логин
              </label>
              <input
                type="text"
                required
                value={loginInput}
                onChange={(e) => {
                  setLoginInput(e.target.value);
                  clearErrors();
                }}
                placeholder="mr_sasha"
                className={`w-full px-4 py-3 rounded-xl border text-sm transition-all focus:outline-none ${
                  errorField === 'login' || errorField === 'all'
                    ? 'border-[#ef4444] focus:ring-1 focus:ring-[#ef4444]'
                    : 'border-gray-300 focus:border-[#1d5bd8] focus:ring-1 focus:ring-[#1d5bd8]'
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-900 mb-2">
                Пароль
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearErrors();
                }}
                placeholder="********"
                className={`w-full px-4 py-3 rounded-xl border text-sm transition-all focus:outline-none ${
                  errorField === 'password' || errorField === 'all'
                    ? 'border-[#ef4444] focus:ring-1 focus:ring-[#ef4444]'
                    : 'border-gray-300 focus:border-[#1d5bd8] focus:ring-1 focus:ring-[#1d5bd8]'
                }`}
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setMode('forgot_password');
                  clearErrors();
                }}
                className="text-xs font-semibold text-[#1d5bd8] hover:underline"
              >
                Забыли пароль?
              </button>
            </div>

            {errorMessage && (
              <div className="text-center text-xs font-bold text-[#ef4444] animate-in fade-in">
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-[#1d5bd8] text-white font-bold text-base shadow-md hover:bg-[#1a50c0] active:scale-[0.99] transition-all focus:outline-none disabled:opacity-50"
            >
              {loading ? 'Вход...' : 'Войти'}
            </button>
          </form>
        )}

        {/* --- РЕГИСТРАЦИЯ --- */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1.5">
                Логин
              </label>
              <input
                type="text"
                required
                value={loginInput}
                onChange={(e) => {
                  setLoginInput(e.target.value);
                  clearErrors();
                }}
                placeholder="mr_sasha"
                className={`w-full px-4 py-3 rounded-xl border text-sm transition-all focus:outline-none ${
                  errorField === 'login' || errorField === 'all'
                    ? 'border-[#ef4444] focus:ring-1 focus:ring-[#ef4444]'
                    : 'border-gray-300 focus:border-[#1d5bd8] focus:ring-1 focus:ring-[#1d5bd8]'
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1.5">
                Почта
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearErrors();
                }}
                placeholder="You@student.ru"
                className={`w-full px-4 py-3 rounded-xl border text-sm transition-all focus:outline-none ${
                  errorField === 'email' || errorField === 'all'
                    ? 'border-[#ef4444] focus:ring-1 focus:ring-[#ef4444]'
                    : 'border-gray-300 focus:border-[#1d5bd8] focus:ring-1 focus:ring-[#1d5bd8]'
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1.5">
                Пароль
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearErrors();
                }}
                placeholder="Минимум 8 символов"
                className={`w-full px-4 py-3 rounded-xl border text-sm transition-all focus:outline-none ${
                  errorField === 'password' || errorField === 'all'
                    ? 'border-[#ef4444] focus:ring-1 focus:ring-[#ef4444]'
                    : 'border-gray-300 focus:border-[#1d5bd8] focus:ring-1 focus:ring-[#1d5bd8]'
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1.5">
                Повторите пароль
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  clearErrors();
                }}
                placeholder="Минимум 8 символов"
                className={`w-full px-4 py-3 rounded-xl border text-sm transition-all focus:outline-none ${
                  errorField === 'password' || errorField === 'all'
                    ? 'border-[#ef4444] focus:ring-1 focus:ring-[#ef4444]'
                    : 'border-gray-300 focus:border-[#1d5bd8] focus:ring-1 focus:ring-[#1d5bd8]'
                }`}
              />
            </div>

            {errorMessage && (
              <div className="text-center text-xs font-bold text-[#ef4444] animate-in fade-in pt-1">
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 rounded-xl bg-[#1d5bd8] text-white font-bold text-base shadow-md hover:bg-[#1a50c0] active:scale-[0.99] transition-all focus:outline-none disabled:opacity-50"
            >
              {loading ? 'Регистрация...' : 'Зарегистрироваться'}
            </button>
          </form>
        )}

        {/* --- ЗАПРОС ВОССТАНОВЛЕНИЯ ПАРОЛЯ (ШАГ 1) --- */}
        {mode === 'forgot_password' && (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div className="text-center mb-2">
              <h2 className="text-lg font-bold text-gray-900">Восстановление пароля</h2>
              <p className="text-xs text-gray-500 mt-1">
                Укажите почту, и мы отправим ссылку для установки нового пароля
              </p>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1.5">
                Почта
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearErrors();
                }}
                placeholder="you@student.ru"
                className={`w-full px-4 py-3 rounded-xl border text-sm transition-all focus:outline-none ${
                  errorField === 'email' || errorField === 'all'
                    ? 'border-[#ef4444] focus:ring-1 focus:ring-[#ef4444]'
                    : 'border-gray-300 focus:border-[#1d5bd8] focus:ring-1 focus:ring-[#1d5bd8]'
                }`}
              />
            </div>

            {errorMessage && (
              <div className="text-center text-xs font-bold text-[#ef4444] animate-in fade-in pt-1">
                {errorMessage}
              </div>
            )}

            {successMessage && (
              <div className="rounded-xl bg-green-50 border border-green-200 px-3 py-2.5 text-center text-xs font-semibold text-[#16a34a] animate-in fade-in">
                {successMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 rounded-xl bg-[#1d5bd8] text-white font-bold text-base shadow-md hover:bg-[#1a50c0] active:scale-[0.99] transition-all focus:outline-none disabled:opacity-50"
            >
              {loading ? 'Отправка...' : 'Отправить письмо'}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  clearErrors();
                }}
                className="text-xs font-semibold text-gray-500 hover:text-gray-800"
              >
                Вернуться к входу
              </button>
            </div>
          </form>
        )}

        {/* --- УСТАНОВКА НОВОГО ПАРОЛЯ ПО ТОКЕНУ (ШАГ 2) --- */}
        {mode === 'reset_password' && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="text-center mb-2">
              <h2 className="text-lg font-bold text-gray-900">Новый пароль</h2>
              <p className="text-xs text-gray-500 mt-1">
                Придумайте новый пароль для входа в аккаунт
              </p>
            </div>

            {!resetToken ? (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-3 text-center text-xs font-semibold text-[#ef4444]">
                Ссылка недействительна или не содержит токен сброса. Запросите восстановление повторно.
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-sm font-bold text-gray-900 mb-1.5">
                    Новый пароль
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearErrors();
                    }}
                    placeholder="Минимум 8 символов"
                    className={`w-full px-4 py-3 rounded-xl border text-sm transition-all focus:outline-none ${
                      errorField === 'password' || errorField === 'all'
                        ? 'border-[#ef4444] focus:ring-1 focus:ring-[#ef4444]'
                        : 'border-gray-300 focus:border-[#1d5bd8] focus:ring-1 focus:ring-[#1d5bd8]'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-900 mb-1.5">
                    Повторите пароль
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      clearErrors();
                    }}
                    placeholder="Минимум 8 символов"
                    className={`w-full px-4 py-3 rounded-xl border text-sm transition-all focus:outline-none ${
                      errorField === 'password' || errorField === 'all'
                        ? 'border-[#ef4444] focus:ring-1 focus:ring-[#ef4444]'
                        : 'border-gray-300 focus:border-[#1d5bd8] focus:ring-1 focus:ring-[#1d5bd8]'
                    }`}
                  />
                </div>

                {errorMessage && (
                  <div className="text-center text-xs font-bold text-[#ef4444] animate-in fade-in pt-1">
                    {errorMessage}
                  </div>
                )}

                {successMessage && (
                  <div className="rounded-xl bg-green-50 border border-green-200 px-3 py-2.5 text-center text-xs font-semibold text-[#16a34a] animate-in fade-in">
                    {successMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-3.5 rounded-xl bg-[#1d5bd8] text-white font-bold text-base shadow-md hover:bg-[#1a50c0] active:scale-[0.99] transition-all focus:outline-none disabled:opacity-50"
                >
                  {loading ? 'Сохранение...' : 'Сохранить новый пароль'}
                </button>
              </>
            )}

            <div className="flex items-center justify-center gap-4 pt-2">
              {!resetToken && (
                <button
                  type="button"
                  onClick={() => exitResetPasswordMode('forgot_password')}
                  className="text-xs font-semibold text-[#1d5bd8] hover:underline"
                >
                  Запросить письмо заново
                </button>
              )}
              <button
                type="button"
                onClick={() => exitResetPasswordMode('login')}
                className="text-xs font-semibold text-gray-500 hover:text-gray-800"
              >
                Вернуться к входу
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
