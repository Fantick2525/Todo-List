import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, BarChart3, Bell, CheckCircle2, Kanban, Layers, Moon, Terminal, Zap } from 'lucide-react';
import { Footer } from '../components/layout/Footer';

interface HomePageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
  isAuthenticated?: boolean;
}

const FEATURES = [
  {
    title: 'Доски задач',
    description: 'Единое пространство хранения - создавай доски под учебу, диплом или личные дела',
  },
  {
    title: 'Дедлайны и приоритеты',
    description: 'Устанавливай сроки и расставляй приоритеты под расписание вуза',
  },
  {
    title: 'Отчеты о прогрессе',
    description: 'Генерируй отчеты о выполненных задачах и скачивай в один клик',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onOpenAuth, isAuthenticated = false }) => {
  const [showDetails, setShowDetails] = useState(false);

  if (showDetails) {
    return (
      <div className="min-h-screen flex flex-col bg-[#edf2f9]">
        <header className="bg-white px-6 sm:px-12 py-4 flex items-center justify-between border-b border-gray-100">
          <button
            type="button"
            onClick={() => setShowDetails(false)}
            className="inline-flex items-center gap-2 text-sm font-bold text-[#1d5bd8] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Назад на главную</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#1d4ed8] to-[#173778] text-white text-sm font-bold shadow-sm hover:opacity-95 transition-opacity"
          >
            <span>{isAuthenticated ? 'К доске' : 'Войти'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </header>

        <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-12 space-y-10">
          <div className="bg-gradient-to-r from-[#173778] to-[#2352bd] text-white rounded-3xl p-8 sm:p-10 shadow-lg">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold mb-4">
              <CheckCircle2 className="w-4 h-4" />
              <span>Подробнее о системе TaskBoard</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold mb-3">
              Всё для учёбы, проектов и контроля сроков
            </h1>
            <p className="text-sm sm:text-base text-blue-100 max-w-2xl leading-relaxed mb-6">
              TaskBoard объединяет простую канбан-доску, подзадачи с расчётом прогресса, уведомления о дедлайнах и аналитические отчёты в едином интерфейсе.
            </p>
            <button
              type="button"
              onClick={() => onOpenAuth(isAuthenticated ? 'login' : 'register')}
              className="px-6 py-3 rounded-xl bg-white text-[#173778] font-bold text-sm shadow hover:bg-blue-50 transition-colors"
            >
              {isAuthenticated ? 'Перейти к задачам' : 'Начать работу бесплатно'}
            </button>
          </div>

          {/* 4 шага работы */}
          <div>
            <h2 className="text-xl font-extrabold text-gray-900 mb-5">Как устроена работа</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { step: '01', title: 'Создайте проекты', text: 'Разделяйте задачи по папкам: учёба, диплом, работа или личные дела.' },
                { step: '02', title: 'Планируйте сроки', text: 'Назначайте приоритеты, дедлайны и разбивайте цели на подзадачи.' },
                { step: '03', title: 'Ведите доску', text: 'Перетягивайте карточки курсором между колонками и отмечайте прогресс.' },
                { step: '04', title: 'Анализируйте итоги', text: 'Смотрите графики выполнения и выгружайте отчёты в PDF или CSV.' },
              ].map((item) => (
                <div key={item.step} className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm">
                  <div className="text-xs font-extrabold text-[#1d5bd8] mb-2">Шаг {item.step}</div>
                  <h3 className="font-bold text-gray-900 text-sm mb-1.5">{item.title}</h3>
                  <p className="text-xs text-gray-500 leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Ключевые возможности */}
          <div>
            <h2 className="text-xl font-extrabold text-gray-900 mb-5">Ключевые возможности</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                { icon: Kanban, title: 'Канбан и Drag & Drop', text: 'Перетаскивание карточек между статусами «Активные», «Выполнены» и «Удалены» и прямо в папки сайдбара.' },
                { icon: Zap, title: 'Быстрое создание и сортировка', text: 'Добавление задачи в один клик прямо в колонке, живой поиск, фильтры по приоритету и сортировка по сроку.' },
                { icon: Bell, title: 'Умные напоминания', text: 'Уведомления о задачах за 3 дня до дедлайна, подсветка просроченных дел и восстановление пароля через почту.' },
                { icon: BarChart3, title: 'Отчёты в PDF и CSV', text: 'Круговая и столбчатая диаграммы, фильтр по периоду, а также векторные графики и советы в PDF-файле.' },
                { icon: Layers, title: 'Live-синхронизация (WebSocket)', text: 'Мгновенное обновление задач и папок между открытыми вкладками без перезагрузки страницы.' },
                { icon: Moon, title: 'Тёмная тема и адаптив', text: 'Переключатель светлой/тёмной темы в шапке и выдвижное боковое меню для узких экранов.' },
                { icon: Terminal, title: 'CLI и Docker Compose', text: 'Консольная команда для статистики и управления задачами и запуск всего стека одной командой.' },
              ].map((cap) => {
                const Icon = cap.icon;
                return (
                  <div key={cap.title} className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1d5bd8] flex items-center justify-center mb-3">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-gray-900 text-sm mb-1.5">{cap.title}</h3>
                    <p className="text-xs text-gray-500 leading-relaxed">{cap.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </main>

        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Верхняя панель */}
      <header className="bg-white px-6 sm:px-12 py-4 flex items-center justify-between border-b border-gray-100">
        <div className="text-2xl font-extrabold text-[#173778] tracking-tight">
          TaskBoard
        </div>

        <button
          type="button"
          onClick={() => onOpenAuth('login')}
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#1d4ed8] to-[#173778] text-white text-sm font-bold shadow-sm hover:opacity-95 transition-opacity"
        >
          <span>{isAuthenticated ? 'К доске' : 'Войти'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </header>

      {/* Синий Hero-блок с макетом доски */}
      <section className="bg-gradient-to-b from-[#173778] via-[#1b4396] to-[#2352bd] text-white px-6 pt-14 pb-16">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-4">
            Управляй учебой проще.
            <br />
            Задачи, дедлайны и отчёты - в одном месте.
          </h1>

          <p className="text-sm sm:text-base text-blue-100/90 max-w-xl mx-auto mb-8 leading-relaxed">
            Lean Todo List для студентов: доски задач, приоритеты и аналитика прогресса без лишней сложности
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="w-full sm:w-auto px-7 py-3 rounded-xl bg-white text-[#173778] font-bold text-sm shadow-md hover:bg-blue-50 transition-all"
            >
              {isAuthenticated ? 'Перейти к задачам' : 'Зарегистрироваться бесплатно'}
            </button>
            <button
              type="button"
              onClick={() => setShowDetails(true)}
              className="w-full sm:w-auto px-7 py-3 rounded-xl border border-white/60 text-white font-semibold text-sm hover:bg-white/10 transition-all"
            >
              Узнать больше
            </button>
          </div>

          {/* Превью-макет доски */}
          <div className="max-w-2xl mx-auto bg-[#edf2f9] rounded-2xl shadow-2xl overflow-hidden text-left text-gray-800 border border-white/20">
            <div className="bg-white px-5 py-2.5 flex items-center justify-between border-b border-gray-100">
              <span className="font-extrabold text-[#173778] text-sm">TaskBoard</span>
              <div className="w-40 h-5 rounded-md bg-[#eef4ff] border border-[#bfdbfe]/60 px-2 flex items-center text-[10px] text-gray-400">
                Поиск задач...
              </div>
              <div className="w-6 h-6 rounded-full bg-[#1d5bd8] text-white text-[10px] font-bold flex items-center justify-center">
                TB
              </div>
            </div>

            <div className="flex p-4 gap-4">
              <div className="w-28 hidden sm:flex flex-col gap-1.5 text-[11px] font-semibold text-gray-600 shrink-0">
                <div className="text-[10px] text-gray-400 mb-1">Мои проекты</div>
                <div className="bg-[#cfe0fc] text-[#1d4ed8] px-2.5 py-1.5 rounded-lg">Учёба</div>
                <div className="px-2.5 py-1.5 rounded-lg">Диплом</div>
                <div className="px-2.5 py-1.5 rounded-lg">Личное</div>
              </div>

              <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="bg-white rounded-xl p-2.5 border-l-4 border-l-[#ef4444] shadow-sm">
                  <div className="text-[9px] font-bold text-[#ef4444] mb-1">Высокий</div>
                  <div className="text-xs font-bold text-gray-900 mb-1">Реферат по Истории</div>
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full w-1/2 bg-[#22c55e] rounded-full" />
                  </div>
                </div>
                <div className="bg-white rounded-xl p-2.5 border-l-4 border-l-[#22c55e] shadow-sm">
                  <div className="text-[9px] font-bold text-[#22c55e] mb-1">Готово</div>
                  <div className="text-xs font-bold text-gray-900 mb-1">Курсовая по БД</div>
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full w-full bg-[#22c55e] rounded-full" />
                  </div>
                </div>
                <div className="bg-white rounded-xl p-2.5 border-l-4 border-l-[#94a3b8] shadow-sm">
                  <div className="text-[9px] font-bold text-gray-500 mb-1">Удалена</div>
                  <div className="text-xs font-bold text-gray-700 mb-1">Старый черновик</div>
                  <div className="text-[10px] text-[#1d5bd8] font-semibold">Восстановить</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Белая секция преимуществ */}
      <section id="features" className="flex-1 bg-white px-6 py-16">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-2">
              Почему TaskBoard?
            </h2>
            <p className="text-sm text-gray-500">
              Всё, что нужно студенту, без перегруженного интерфейса
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {FEATURES.map((item) => (
              <div
                key={item.title}
                className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow"
              >
                <h3 className="text-base font-bold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-xs text-gray-500 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Нижний синий футер */}
      <Footer />
    </div>
  );
};
