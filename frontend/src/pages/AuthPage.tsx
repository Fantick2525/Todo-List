import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api';

type AuthMode = 'login' | 'register' | 'forgot_password' | 'reset_password';
type ErrorField = 'login' | 'email' | 'password' | 'confirmPassword' | 'all' | null;

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  onBackHome?: () => void;
  onResetRouteExit?: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const getResetTokenFromUrl = (): string => {
  const params = new URLSearchParams(window.location.search);
  return params.get('token')?.trim() || '';
};

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = 'login',
  onBackHome,
  onResetRouteExit,
}) => {
  const initialToken = getResetTokenFromUrl();
  const isResetPath = window.location.pathname === '/reset-password';

  const [resetToken, setResetToken] = useState(initialToken);
  const [mode, setMode] = useState<AuthMode>(() =>
    isResetPath || initialToken ? 'reset_password' : initialMode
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
  const [showPassword, setShowPassword] = useState(false);

  // Состояния ошибок и загрузки
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<ErrorField>(null);
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const clearErrors = () => {
    setErrorMessage(null);
    setErrorField(null);
    setSuccessMessage(null);
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    clearErrors();
  };

  const getInputClass = (field: Exclude<ErrorField, null | 'all'>, extra = '') => {
    const hasError = errorField === field || errorField === 'all';
    return `w-full px-4 py-3 rounded-xl border text-sm transition-all focus:outline-none disabled:bg-gray-50 disabled:text-gray-500 ${
      hasError
        ? 'border-[#ef4444] bg-red-50/30 focus:ring-1 focus:ring-[#ef4444]'
        : 'border-gray-300 focus:border-[#1d5bd8] focus:ring-1 focus:ring-[#1d5bd8]'
    } ${extra}`.trim();
  };

  const validateEmailField = (value: string): string | null => {
    const clean = value.trim();
    if (!clean) return 'Введите электронную почту';
    if (clean.length > 100) return 'Почта не должна превышать 100 символов';
    if (!EMAIL_REGEX.test(clean)) return 'Введите корректную почту (например, name@mail.ru)';
    return null;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    const cleanLogin = loginInput.trim();
    if (!cleanLogin) {
      setErrorField('login');
      setErrorMessage('Введите логин');
      return;
    }
    if (!password) {
      setErrorField('password');
      setErrorMessage('Введите пароль');
      return;
    }

    setLoading(true);
    try {
      await login(cleanLogin, password);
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
    if (/\s/.test(cleanLogin)) {
      setErrorField('login');
      setErrorMessage('Логин не должен содержать пробелы');
      return;
    }

    const emailError = validateEmailField(email);
    if (emailError) {
      setErrorField('email');
      setErrorMessage(emailError);
      return;
    }

    if (password.length < 8) {
      setErrorField('password');
      setErrorMessage('Пароль должен содержать минимум 8 символов');
      return;
    }

    if (password !== confirmPassword) {
      setErrorField('confirmPassword');
      setErrorMessage('Пароли не совпадают');
      return;
    }

    setLoading(true);
    try {
      await register(cleanLogin, email.trim(), password);
    } catch (err: unknown) {
      const msg = (err as Error).message;
      setErrorField('all');
      setErrorMessage(msg || 'Ошибка регистрации');
    } finally {
      setLoading(false);
    }
  };

  // Шаг 1 восстановления: отправка письма со ссылкой сброса на почту
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    const emailError = validateEmailField(email);
    if (emailError) {
      setErrorField('email');
      setErrorMessage(emailError);
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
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
    switchMode(nextMode);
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
      setErrorField('confirmPassword');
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

  const renderErrorBanner = () =>
    errorMessage ? (
      <div
        role="alert"
        className="flex items-center justify-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs font-semibold text-[#ef4444] animate-in fade-in"
      >
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{errorMessage}</span>
      </div>
    ) : null;

  const renderPasswordToggle = () => (
    <button
      type="button"
      onClick={() => setShowPassword((prev) => !prev)}
      disabled={loading}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-1 focus:outline-none"
      aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
    >
      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
    </button>
  );

  const renderSubmitButton = (idleText: string, loadingText: string) => (
    <button
      type="submit"
      disabled={loading}
      className="w-full mt-2 py-3.5 rounded-xl bg-[#1d5bd8] text-white font-bold text-base shadow-md hover:bg-[#1a50c0] active:scale-[0.99] transition-all focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      <span>{loading ? loadingText : idleText}</span>
    </button>
  );

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-[#edf2f9]">
      <div className="w-full max-w-[420px] bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-gray-100 animate-in fade-in zoom-in-95 duration-200">
        {onBackHome && mode !== 'reset_password' && (
          <button
            type="button"
            onClick={onBackHome}
            className="text-xs font-semibold text-gray-500 hover:text-[#1d5bd8] mb-4 inline-flex items-center gap-1"
          >
            ← На главную
          </button>
        )}

        {/* App Title */}
        <h1 className="text-3xl font-extrabold text-center text-[#173778] mb-8 tracking-tight">
          TaskBoard
        </h1>

        {/* Toggle Pill (Вход / Регистрация) */}
        {mode !== 'forgot_password' && mode !== 'reset_password' && (
          <div className="bg-[#e9ecef] p-1.5 rounded-2xl flex items-center mb-8">
            <button
              type="button"
              disabled={loading}
              onClick={() => switchMode('login')}
              className={`flex-1 py-2.5 text-center text-sm font-bold rounded-xl transition-all duration-200 ${
                mode === 'login'
                  ? 'bg-white text-[#1d5bd8] shadow-sm'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Вход
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => switchMode('register')}
              className={`flex-1 py-2.5 text-center text-sm font-bold rounded-xl transition-all duration-200 ${
                mode === 'register'
                  ? 'bg-white text-[#1d5bd8] shadow-sm'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Регистрация
            </button>
          </div>
        )}

        {/* --- ВХОД --- */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} noValidate className="space-y-5">
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-2">
                Логин
              </label>
              <input
                type="text"
                disabled={loading}
                value={loginInput}
                onChange={(e) => {
                  setLoginInput(e.target.value);
                  clearErrors();
                }}
                placeholder="ivan_ivanov"
                className={getInputClass('login')}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-900 mb-2">
                Пароль
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  disabled={loading}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearErrors();
                  }}
                  placeholder="********"
                  className={getInputClass('password', 'pr-11')}
                />
                {renderPasswordToggle()}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={loading}
                onClick={() => switchMode('forgot_password')}
                className="text-xs font-semibold text-[#1d5bd8] hover:underline disabled:opacity-50"
              >
                Забыли пароль?
              </button>
            </div>

            {renderErrorBanner()}
            {renderSubmitButton('Войти', 'Вход...')}
          </form>
        )}

        {/* --- РЕГИСТРАЦИЯ --- */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} noValidate className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1.5">
                Логин
              </label>
              <input
                type="text"
                disabled={loading}
                value={loginInput}
                onChange={(e) => {
                  setLoginInput(e.target.value);
                  clearErrors();
                }}
                placeholder="ivan_ivanov"
                className={getInputClass('login')}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1.5">
                Почта
              </label>
              <input
                type="email"
                disabled={loading}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearErrors();
                }}
                placeholder="ivan@gmail.com"
                className={getInputClass('email')}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1.5">
                Пароль
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  disabled={loading}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearErrors();
                  }}
                  placeholder="Минимум 8 символов"
                  className={getInputClass('password', 'pr-11')}
                />
                {renderPasswordToggle()}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1.5">
                Повторите пароль
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                disabled={loading}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  clearErrors();
                }}
                placeholder="Минимум 8 символов"
                className={getInputClass('confirmPassword')}
              />
            </div>

            {renderErrorBanner()}
            {renderSubmitButton('Зарегистрироваться', 'Регистрация...')}
          </form>
        )}

        {/* --- ЗАПРОС ВОССТАНОВЛЕНИЯ ПАРОЛЯ (ШАГ 1) --- */}
        {mode === 'forgot_password' && (
          <form onSubmit={handleForgotPassword} noValidate className="space-y-4">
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
                disabled={loading}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearErrors();
                }}
                placeholder="ivan@gmail.com"
                className={getInputClass('email')}
              />
            </div>

            {renderErrorBanner()}

            {successMessage && (
              <div className="rounded-xl bg-green-50 border border-green-200 px-3 py-2.5 text-center text-xs font-semibold text-[#16a34a] animate-in fade-in">
                {successMessage}
              </div>
            )}

            {renderSubmitButton('Отправить письмо', 'Отправка...')}

            <div className="text-center pt-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => switchMode('login')}
                className="text-xs font-semibold text-gray-500 hover:text-gray-800 disabled:opacity-50"
              >
                Вернуться к входу
              </button>
            </div>
          </form>
        )}

        {/* --- УСТАНОВКА НОВОГО ПАРОЛЯ ПО ТОКЕНУ (ШАГ 2) --- */}
        {mode === 'reset_password' && (
          <form onSubmit={handleResetPassword} noValidate className="space-y-4">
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
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      disabled={loading}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearErrors();
                      }}
                      placeholder="Минимум 8 символов"
                      className={getInputClass('password', 'pr-11')}
                    />
                    {renderPasswordToggle()}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-900 mb-1.5">
                    Повторите пароль
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    disabled={loading}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      clearErrors();
                    }}
                    placeholder="Минимум 8 символов"
                    className={getInputClass('confirmPassword')}
                  />
                </div>

                {renderErrorBanner()}

                {successMessage && (
                  <div className="rounded-xl bg-green-50 border border-green-200 px-3 py-2.5 text-center text-xs font-semibold text-[#16a34a] animate-in fade-in">
                    {successMessage}
                  </div>
                )}

                {renderSubmitButton('Сохранить новый пароль', 'Сохранение...')}
              </>
            )}

            <div className="flex items-center justify-center gap-4 pt-2">
              {!resetToken && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => exitResetPasswordMode('forgot_password')}
                  className="text-xs font-semibold text-[#1d5bd8] hover:underline disabled:opacity-50"
                >
                  Запросить письмо заново
                </button>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={() => exitResetPasswordMode('login')}
                className="text-xs font-semibold text-gray-500 hover:text-gray-800 disabled:opacity-50"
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
