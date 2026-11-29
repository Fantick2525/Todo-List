import React, { useEffect, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { INITIAL_REPORT } from '../mocks/initialData';
import { reportsApi } from '../api';
import { ReportData } from '../types';
import { useToast } from '../context/ToastContext';

interface ReportsPageProps {
  onBack: () => void;
}

const getDefaultPeriod = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return {
    start: `${year}-${month}-01`,
    end: `${year}-${month}-${day}`,
  };
};

export const ReportsPage: React.FC<ReportsPageProps> = ({ onBack }) => {
  const { showToast } = useToast();
  const defaultPeriod = getDefaultPeriod();
  const [report, setReport] = useState<ReportData>(INITIAL_REPORT);
  const [startDate, setStartDate] = useState(defaultPeriod.start);
  const [endDate, setEndDate] = useState(defaultPeriod.end);
  const [dateError, setDateError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);

  const loadReport = async (start: string, end: string) => {
    setLoading(true);
    setDateError(null);
    try {
      const data = await reportsApi.getReports(start, end);
      setReport(data);
    } catch {
      setDateError('Не удалось загрузить отчет с сервера');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport(defaultPeriod.start, defaultPeriod.end);
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setDateError(null);

    if (!startDate || !endDate) {
      setDateError('Укажите начало и конец периода');
      return;
    }
    if (startDate > endDate) {
      setDateError('Дата начала периода не может быть позже даты окончания');
      return;
    }

    await loadReport(startDate, endDate);
    showToast('Отчёт за выбранный период обновлён', 'success');
  };

  const handleDownloadPdf = async () => {
    setDateError(null);
    setDownloadingPdf(true);
    try {
      await reportsApi.downloadReportPdf(startDate, endDate);
    } catch (err: unknown) {
      setDateError((err as Error).message || 'Не удалось скачать PDF-отчет');
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="flex-1 p-6 md:p-10 overflow-y-auto max-w-5xl">
      {/* Back link */}
      <button
        onClick={onBack}
        className="text-[#1d5bd8] text-sm font-bold flex items-center gap-1.5 mb-6 hover:underline focus:outline-none"
      >
        <span>←</span>
        <span>Назад</span>
      </button>

      {/* Header */}
      <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-8">
        Отчет за период: {report.periodStart} - {report.periodEnd}
      </h1>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-6">
        {/* Card 1: Всего задач */}
        <div className="bg-white rounded-2xl p-6 border border-[#bfdbfe]/60 border-t-4 border-t-[#1d5bd8] shadow-sm">
          <div className="text-sm font-semibold text-gray-500 mb-2">
            Всего задач
          </div>
          <div className="text-4xl sm:text-5xl font-extrabold text-gray-900">
            {report.totalTasks}
          </div>
        </div>

        {/* Card 2: Выполнено */}
        <div className="bg-white rounded-2xl p-6 border border-[#bfdbfe]/60 border-t-4 border-t-[#22c55e] shadow-sm">
          <div className="text-sm font-semibold text-gray-500 mb-2">
            Выполнено
          </div>
          <div className="text-4xl sm:text-5xl font-extrabold text-[#16a34a]">
            {report.completedTasks}
          </div>
        </div>

        {/* Card 3: Прогресс */}
        <div className="bg-white rounded-2xl p-6 border border-[#bfdbfe]/60 border-t-4 border-t-[#6366f1] shadow-sm">
          <div className="text-sm font-semibold text-gray-500 mb-2">
            Прогресс
          </div>
          <div className="text-4xl sm:text-5xl font-extrabold text-[#1d5bd8]">
            {report.progressPercent}%
          </div>
        </div>
      </div>

      {/* Дополнительные показатели с сервера */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-xl px-5 py-3.5 border border-gray-200/80 flex items-center justify-between">
          <span className="text-xs font-semibold text-gray-500">Активные</span>
          <span className="text-lg font-bold text-[#1d5bd8]">{report.activeTasks ?? 0}</span>
        </div>
        <div className="bg-white rounded-xl px-5 py-3.5 border border-gray-200/80 flex items-center justify-between">
          <span className="text-xs font-semibold text-gray-500">Просроченные</span>
          <span className="text-lg font-bold text-[#ef4444]">{report.overdueTasks ?? 0}</span>
        </div>
        <div className="bg-white rounded-xl px-5 py-3.5 border border-gray-200/80 flex items-center justify-between">
          <span className="text-xs font-semibold text-gray-500">Высокий приоритет</span>
          <span className="text-lg font-bold text-[#ea580c]">{report.highPriority ?? 0}</span>
        </div>
      </div>

      {/* Распределение задач по статусам */}
      <div className="bg-white rounded-2xl p-6 border border-[#bfdbfe]/60 shadow-sm mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-gray-900">Распределение по статусам</h2>
          <span className="text-xs font-medium text-gray-500">
            Всего: {report.totalTasks}
          </span>
        </div>

        {report.totalTasks === 0 ? (
          <div className="py-4 text-center text-sm text-gray-500">
            Нет задач для отображения статистики
          </div>
        ) : (
          (() => {
            const total = report.totalTasks;
            const completed = report.completedTasks;
            const overdue = report.overdueTasks ?? 0;
            const inProgress = Math.max(0, (report.activeTasks ?? 0) - overdue);

            const completedPct = Math.round((completed / total) * 100);
            const inProgressPct = Math.round((inProgress / total) * 100);
            const overduePct = Math.max(0, 100 - completedPct - inProgressPct);

            // SVG круговая диаграмма (r=42, C≈263.89)
            const radius = 42;
            const circumference = 2 * Math.PI * radius;
            const completedLen = (completed / total) * circumference;
            const inProgressLen = (inProgress / total) * circumference;
            const overdueLen = Math.max(0, circumference - completedLen - inProgressLen);

            return (
              <div className="flex flex-col md:flex-row items-center gap-8">
                {/* Круговая диаграмма (Donut Chart) */}
                <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                  <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
                    <circle
                      cx="55"
                      cy="55"
                      r={radius}
                      fill="none"
                      stroke="#f1f5f9"
                      strokeWidth="12"
                    />
                    {completed > 0 && (
                      <circle
                        cx="55"
                        cy="55"
                        r={radius}
                        fill="none"
                        stroke="#22c55e"
                        strokeWidth="12"
                        strokeDasharray={`${completedLen} ${circumference}`}
                        strokeDashoffset={0}
                      />
                    )}
                    {inProgress > 0 && (
                      <circle
                        cx="55"
                        cy="55"
                        r={radius}
                        fill="none"
                        stroke="#1d5bd8"
                        strokeWidth="12"
                        strokeDasharray={`${inProgressLen} ${circumference}`}
                        strokeDashoffset={-completedLen}
                      />
                    )}
                    {overdue > 0 && (
                      <circle
                        cx="55"
                        cy="55"
                        r={radius}
                        fill="none"
                        stroke="#ef4444"
                        strokeWidth="12"
                        strokeDasharray={`${overdueLen} ${circumference}`}
                        strokeDashoffset={-(completedLen + inProgressLen)}
                      />
                    )}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-xl font-extrabold text-gray-900">{report.progressPercent}%</span>
                    <span className="text-[10px] font-semibold text-gray-400">готово</span>
                  </div>
                </div>

                {/* Горизонтальная шкала и легенда */}
                <div className="flex-1 w-full">
                  <div className="h-4 w-full rounded-full overflow-hidden flex bg-gray-100 mb-4">
                    {completed > 0 && (
                      <div
                        className="bg-[#22c55e] transition-all duration-300"
                        style={{ width: `${completedPct}%` }}
                        title={`Выполнены: ${completed}`}
                      />
                    )}
                    {inProgress > 0 && (
                      <div
                        className="bg-[#1d5bd8] transition-all duration-300"
                        style={{ width: `${inProgressPct}%` }}
                        title={`В работе: ${inProgress}`}
                      />
                    )}
                    {overdue > 0 && (
                      <div
                        className="bg-[#ef4444] transition-all duration-300"
                        style={{ width: `${overduePct}%` }}
                        title={`Просрочены: ${overdue}`}
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-6 text-xs text-gray-600 mb-4">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#22c55e]" />
                      <span>Выполнены: <strong className="text-gray-900">{completed}</strong> ({completedPct}%)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#1d5bd8]" />
                      <span>В работе: <strong className="text-gray-900">{inProgress}</strong> ({inProgressPct}%)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]" />
                      <span>Просрочены: <strong className="text-gray-900">{overdue}</strong> ({overduePct}%)</span>
                    </div>
                  </div>

                  {/* Аналитическая сводка */}
                  <div className="rounded-xl bg-[#f8fafc] border border-gray-200/80 px-4 py-3 text-xs text-gray-600 leading-relaxed">
                    {overdue > 0 ? (
                      <span>
                        <strong className="text-[#dc2626]">Внимание:</strong> есть просроченные задачи ({overdue} шт.). Рекомендуется закрыть их в первую очередь.
                      </span>
                    ) : report.progressPercent === 100 ? (
                      <span>
                        <strong className="text-[#16a34a]">Отличный результат!</strong> Все задачи за выбранный период выполнены без просрочек.
                      </span>
                    ) : (
                      <span>
                        За период выполнено <strong>{completed}</strong> из <strong>{total}</strong> задач ({report.progressPercent}%). В приоритете: <strong>{report.highPriority ?? 0}</strong> важных задач.
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })()
        )}
      </div>

      {/* Chart: Динамика выполнения задач */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#bfdbfe]/60 shadow-sm mb-8">
        <h2 className="text-base font-bold text-gray-900 mb-8">
          Динамика выполнения задач
        </h2>

        {report.dailyStats.length === 0 ? (
          <div className="h-48 flex items-center justify-center text-sm text-gray-500">
            За выбранный период нет данных по задачам
          </div>
        ) : (
        <div className="relative h-64 flex flex-col justify-between">
          {/* Y Axis Grid Lines */}
          <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pr-2">
            {[100, 75, 50, 25, 0].map((val) => (
              <div key={val} className="flex items-center w-full">
                <span className="w-10 text-[11px] text-gray-400 font-medium text-right pr-2">
                  {val}%
                </span>
                <div className="flex-1 border-b border-gray-200" />
              </div>
            ))}
          </div>

          {/* Bar Chart Columns */}
          <div className="relative h-full pl-12 flex items-end justify-around pt-3">
            {report.dailyStats.map((stat, idx) => (
              <div
                key={stat.date}
                className="flex flex-col items-center flex-1 max-w-[48px] h-full justify-end group cursor-pointer relative"
                onMouseEnter={() => setHoveredBar(idx)}
                onMouseLeave={() => setHoveredBar(null)}
              >
                {/* Tooltip on hover */}
                {hoveredBar === idx && (
                  <div className="absolute -top-8 px-2 py-1 bg-gray-900 text-white text-[11px] font-bold rounded shadow-md z-10 whitespace-nowrap animate-in fade-in">
                    {stat.percentage}%
                  </div>
                )}

                {/* Vertical Bar */}
                <div
                  className={`w-8 sm:w-10 rounded-t-lg transition-all duration-300 ${
                    stat.percentage > 0
                      ? 'bg-[#1d5bd8] group-hover:bg-[#1a50c0]'
                      : 'bg-blue-200 group-hover:bg-blue-300'
                  }`}
                  style={{ height: `${Math.max(stat.percentage, 8)}%` }}
                />

                {/* X Axis Label */}
                <div className="text-[11px] text-gray-500 font-medium mt-3 whitespace-nowrap">
                  {stat.date}
                </div>
              </div>
            ))}
          </div>
        </div>
        )}
      </div>

      {/* Filter Bottom Card */}
      <div className="bg-white rounded-2xl p-6 border border-[#bfdbfe]/60 shadow-xs">
        <form
          onSubmit={handleGenerate}
          className="flex flex-col sm:flex-row items-end gap-4 justify-between"
        >
          <div className="w-full sm:flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Начало периода
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setDateError(null);
                }}
                className={`w-full px-4 py-2.5 rounded-xl border text-sm bg-white cursor-pointer focus:outline-none focus:ring-1 ${
                  dateError
                    ? 'border-[#ef4444] focus:ring-[#ef4444]'
                    : 'border-gray-300 focus:ring-[#1d5bd8] focus:border-[#1d5bd8]'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Конец периода
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setDateError(null);
                }}
                className={`w-full px-4 py-2.5 rounded-xl border text-sm bg-white cursor-pointer focus:outline-none focus:ring-1 ${
                  dateError
                    ? 'border-[#ef4444] focus:ring-[#ef4444]'
                    : 'border-gray-300 focus:ring-[#1d5bd8] focus:border-[#1d5bd8]'
                }`}
              />
            </div>
          </div>

          <div className="w-full sm:w-auto flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 sm:flex-initial px-6 py-2.5 rounded-xl bg-[#1d5bd8] text-white text-sm font-bold shadow-sm hover:bg-[#1a50c0] transition-colors focus:outline-none disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? 'Загрузка...' : 'Сгенерировать отчет'}</span>
            </button>

            <button
              type="button"
              disabled={downloadingPdf}
              onClick={handleDownloadPdf}
              className="px-4 py-2.5 rounded-xl border border-gray-300 bg-white text-gray-700 text-sm font-semibold hover:bg-gray-50 transition-colors focus:outline-none disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              {downloadingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>Скачать PDF</span>
            </button>

            <button
              type="button"
              onClick={() => reportsApi.downloadReportCsv(report)}
              className="px-4 py-2.5 rounded-xl border border-gray-300 bg-white text-gray-700 text-sm font-semibold hover:bg-gray-50 transition-colors focus:outline-none inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>CSV</span>
            </button>
          </div>
        </form>

        {dateError && (
          <div className="mt-3 text-xs font-semibold text-[#ef4444]">
            {dateError}
          </div>
        )}
      </div>
    </div>
  );
};
