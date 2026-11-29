import React from 'react';
import { BarChart3, CheckCircle2, Clock, Kanban } from 'lucide-react';

interface HomePageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
}

const FEATURES = [
  {
    icon: Kanban,
    title: 'Канбан-доска и приоритеты',
    description: 'Управляйте активными, выполненными и удалёнными задачами с цветовой индикацией важности.',
  },
  {
    icon: Clock,
    title: 'Дедлайны и напоминания',
    description: 'Контролируйте сроки выполнения, отслеживайте просроченные задачи и получайте уведомления.',
  },
  {
    icon: BarChart3,
    title: 'Аналитика и PDF-отчёты',
    description: 'Просматривайте графики прогресса за выбранный период и выгружайте отчёты в PDF и CSV.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onOpenAuth }) => {
  return (
    <div className="min-h-screen bg-[#edf2f9] flex flex-col">
      {/* Верхняя панель */}
      <header className="bg-white/90 backdrop-blur-sm border-b border-gray-200/70 px-6 sm:px-10 py-4 flex items-center justify-between">
        <div className="text-2xl font-extrabold text-[#173778] tracking-tight">
          TaskBoard
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-5 py-2 rounded-xl text-sm font-bold text-[#1d5bd8] hover:bg-blue-50 transition-colors"
          >
            Войти
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('register')}
            className="px-5 py-2 rounded-xl bg-[#1d5bd8] text-white text-sm font-bold shadow-sm hover:bg-[#1a50c0] transition-colors"
          >
            Регистрация
          </button>
        </div>
      </header>

      {/* Основной блок */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-12 max-w-5xl mx-auto w-full">
        <div className="text-center max-w-2xl mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-100/80 text-[#1d5bd8] text-xs font-bold mb-5">
            <CheckCircle2 className="w-4 h-4" />
            <span>Система управления учебными и рабочими задачами</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold text-[#173778] tracking-tight leading-tight mb-4">
            Организуйте задачи, сроки и отчёты в одном месте
          </h1>

          <p className="text-sm sm:text-base text-gray-600 leading-relaxed mb-8">
            TaskBoard помогает разбивать проекты на этапы, контролировать дедлайны и формировать наглядную статистику по выполненной работе.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-[#1d5bd8] text-white font-bold text-sm shadow-md hover:bg-[#1a50c0] transition-all"
            >
              Начать работу
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-white border border-gray-300 text-gray-800 font-bold text-sm hover:bg-gray-50 transition-all"
            >
              У меня уже есть аккаунт
            </button>
          </div>
        </div>

        {/* Карточки возможностей */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
          {FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white rounded-2xl p-6 border border-[#bfdbfe]/60 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1d5bd8] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-xs text-gray-500 leading-relaxed">{item.description}</p>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
};
