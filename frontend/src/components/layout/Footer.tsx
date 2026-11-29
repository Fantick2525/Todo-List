import React, { useEffect, useState } from 'react';
import { X, Mail, ShieldCheck, BookOpen, CheckSquare } from 'lucide-react';

type FooterModalType = 'privacy' | 'terms' | 'contacts' | 'about' | null;

export const Footer: React.FC = () => {
  const [activeModal, setActiveModal] = useState<FooterModalType>(null);

  useEffect(() => {
    if (!activeModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal]);

  return (
    <>
      <footer className="bg-gradient-to-r from-[#172863] via-[#1e2f78] to-[#28358a] text-white/85 pt-10 pb-6 px-6 sm:px-10 shrink-0 border-t border-white/10">
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-8 pb-8 border-b border-white/15">
          {/* О сервисе */}
          <div>
            <div className="flex items-center gap-2 text-white font-extrabold text-lg mb-2.5">
              <CheckSquare className="w-5 h-5 text-blue-300" />
              <span>TaskBoard</span>
            </div>
            <p className="text-xs text-blue-100/80 leading-relaxed">
              Лёгкий и удобный таск-трекер для студентов и команд: канбан-доски, контроль дедлайнов, подзадачи и наглядная аналитика прогресса.
            </p>
          </div>

          {/* Возможности */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-blue-200 mb-3">
              Возможности
            </h4>
            <ul className="space-y-2 text-xs text-blue-100/85">
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal('about')}
                  className="hover:text-white hover:underline transition-colors text-left"
                >
                  О системе TaskBoard
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal('terms')}
                  className="hover:text-white hover:underline transition-colors text-left"
                >
                  Условия использования
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal('privacy')}
                  className="hover:text-white hover:underline transition-colors text-left"
                >
                  Политика конфиденциальности
                </button>
              </li>
            </ul>
          </div>

          {/* Поддержка и контакты */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-blue-200 mb-3">
              Обратная связь
            </h4>
            <ul className="space-y-2 text-xs text-blue-100/85">
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal('contacts')}
                  className="hover:text-white hover:underline transition-colors text-left"
                >
                  Контакты и команда
                </button>
              </li>
              <li className="text-blue-200/75">
                Поддержка: support@taskboard.local
              </li>
              <li>
                <a
                  href="https://github.com/Fantick2525/Todo-List"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white hover:underline transition-colors"
                >
                  Репозиторий GitHub
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="max-w-5xl mx-auto pt-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-blue-100/70">
          <span>© 2026 TaskBoard — Система управления учебными и личными задачами</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveModal('privacy')}
              className="hover:text-white transition-colors"
            >
              Политика конфиденциальности
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('contacts')}
              className="hover:text-white transition-colors"
            >
              Контакты
            </button>
          </div>
        </div>
      </footer>

      {/* Информационное модальное окно */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl text-gray-800 relative animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute top-5 right-5 p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              aria-label="Закрыть"
            >
              <X className="w-5 h-5" />
            </button>

            {activeModal === 'privacy' && (
              <>
                <div className="flex items-center gap-2.5 text-[#173778] mb-3">
                  <ShieldCheck className="w-6 h-6 text-[#1d5bd8]" />
                  <h3 className="text-xl font-extrabold">Политика конфиденциальности</h3>
                </div>
                <div className="space-y-3 text-sm text-gray-600 leading-relaxed">
                  <p>
                    TaskBoard хранит только данные, необходимые для работы вашего аккаунта: логин, электронную почту, список проектов и задач.
                  </p>
                  <p>
                    Пароли пользователей шифруются с использованием алгоритма <code className="px-1.5 py-0.5 bg-gray-100 rounded text-xs">bcrypt</code>, а авторизация защищена JWT-токенами.
                  </p>
                  <p>
                    Мы не передаём персональные данные третьим лицам. Настройки уведомлений и отображение профиля вы можете изменить в разделе «Профиль».
                  </p>
                </div>
              </>
            )}

            {activeModal === 'terms' && (
              <>
                <div className="flex items-center gap-2.5 text-[#173778] mb-3">
                  <BookOpen className="w-6 h-6 text-[#1d5bd8]" />
                  <h3 className="text-xl font-extrabold">Условия использования</h3>
                </div>
                <div className="space-y-3 text-sm text-gray-600 leading-relaxed">
                  <p>
                    Сервис TaskBoard предназначен для планирования учебных, дипломных и личных задач в формате канбан-доски.
                  </p>
                  <p>
                    Вы можете создавать проекты (папки), отслеживать прогресс по подзадачам, устанавливать приоритеты и сроки выполнения, а также выгружать отчёты в форматах PDF и CSV.
                  </p>
                </div>
              </>
            )}

            {activeModal === 'about' && (
              <>
                <div className="flex items-center gap-2.5 text-[#173778] mb-3">
                  <CheckSquare className="w-6 h-6 text-[#1d5bd8]" />
                  <h3 className="text-xl font-extrabold">О системе TaskBoard</h3>
                </div>
                <div className="space-y-3 text-sm text-gray-600 leading-relaxed">
                  <p>
                    TaskBoard — учебно-практический веб-сервис (Lean Todo List), объединяющий интерфейс на React + TypeScript и серверную часть на Go + PostgreSQL.
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-gray-600">
                    <li>Канбан-доска с перетаскиванием карточек между статусами;</li>
                    <li>Чек-лист подзадач с автоматическим расчётом прогресса;</li>
                    <li>Умные напоминания о приближающихся дедлайнах (за 3 дня);</li>
                    <li>Интерактивные графики отчётов и экспорт в PDF / CSV.</li>
                  </ul>
                </div>
              </>
            )}

            {activeModal === 'contacts' && (
              <>
                <div className="flex items-center gap-2.5 text-[#173778] mb-3">
                  <Mail className="w-6 h-6 text-[#1d5bd8]" />
                  <h3 className="text-xl font-extrabold">Контакты и команда</h3>
                </div>
                <div className="space-y-3 text-sm text-gray-600 leading-relaxed">
                  <p>
                    По вопросам работы сервиса, предложениям и сообщениям об ошибках пишите на почту: <strong className="text-gray-900">support@taskboard.local</strong>
                  </p>
                  <div className="bg-gray-50 rounded-2xl p-4 border border-gray-200/80 text-xs space-y-1.5">
                    <div><strong>Немцев Арсений</strong> — Team Lead / Backend</div>
                    <div><strong>Малахов Александр</strong> — Frontend Lead / Fullstack Integration</div>
                    <div><strong>Кириченко Дмитрий</strong> — Frontend Developer</div>
                    <div><strong>Сендир-Оол Сергек</strong> — Backend Developer / QA</div>
                  </div>
                </div>
              </>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-6 py-2 rounded-full bg-[#1d5bd8] text-white text-xs font-bold hover:bg-[#1a50c0] transition-colors"
              >
                Понятно
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
