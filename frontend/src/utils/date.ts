const SHORT_MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

// Разбор даты задачи из YYYY-MM-DD, DD.MM.YYYY или ISO-строки с Go-бэкенда
export function parseTaskDate(value?: string): Date | null {
  const raw = value?.trim();
  if (!raw || raw.startsWith('0001-01-01')) return null;

  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (isoDateMatch) {
    const [, y, m, d] = isoDateMatch;
    return new Date(Number(y), Number(m) - 1, Number(d));
  }

  const ruDateMatch = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(raw);
  if (ruDateMatch) {
    const [, d, m, y] = ruDateMatch;
    return new Date(Number(y), Number(m) - 1, Number(d));
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime()) || parsed.getFullYear() < 1900) {
    return null;
  }
  return parsed;
}

// Формат YYYY-MM-DD в локальной таймзоне для <input type="date">
export function toDateInputValue(value?: string): string {
  const date = parseTaskDate(value);
  if (!date) return '';

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Короткая дата для карточки задачи (например, "29 ноя")
export function formatShortTaskDate(value?: string, emptyLabel = 'Без срока'): string {
  const date = parseTaskDate(value);
  if (!date) return emptyLabel;

  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
}

// Полная дата для даты создания задачи (например, "29 ноя 2026")
export function formatFullTaskDate(value?: string, emptyLabel = '—'): string {
  const date = parseTaskDate(value);
  if (!date) return emptyLabel;

  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

// Проверяем, прошел ли срок выполнения активной задачи (раньше сегодняшнего дня)
export function isTaskOverdue(deadline?: string, status?: string): boolean {
  if (status === 'completed' || status === 'deleted') return false;

  const deadlineDate = parseTaskDate(deadline);
  if (!deadlineDate) return false;

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const deadlineStart = new Date(
    deadlineDate.getFullYear(),
    deadlineDate.getMonth(),
    deadlineDate.getDate()
  );

  return deadlineStart.getTime() < todayStart.getTime();
}
