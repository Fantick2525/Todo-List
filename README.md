# 📋 TaskBoard (Lean Todo List)

> Современная система управления учебными и личными задачами: канбан-доска с Drag & Drop, подзадачами, проектами в PostgreSQL, живым обновлением по WebSocket, аналитическими отчётами в PDF/CSV и консольной утилитой.

---

## 👥 Команда разработки

| Имя | GitHub | Роль |
| :--- | :--- | :--- |
| **Немцев Арсений** | [@Fantick2525](https://github.com/Fantick2525) | Team Lead / Backend |
| **Малахов Александр** | [@MrSashaassasin](https://github.com/MrSashaassasin) | Frontend Lead / Fullstack Integration |
| **Кириченко Дмитрий** | [@Arruskii](https://github.com/Arruskii) | Frontend Developer |
| **Сендир-Оол Сергек** | [@Sergek06](https://github.com/Sergek06) | Backend Developer / QA |

---

## 🚀 Технологический стек

### Frontend
- **Framework:** [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Bundler & Tooling:** [Vite](https://vitejs.dev/)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/) + поддержка светлой и тёмной темы (`darkMode: 'class'`)
- **Icons:** [Lucide React](https://lucide.dev/)
- **Realtime & API:** [Axios](https://axios-http.com/) (JWT `Bearer`) + встроенный `WebSocket` клиент (`/ws`)

### Backend
- **Язык:** [Go (Golang)](https://go.dev/)
- **HTTP & WebSocket:** `net/http` + CORS Middleware + `gorilla/websocket`
- **Аутентификация:** JWT (`golang-jwt/jwt/v5`), хеширование паролей `bcrypt`
- **PDF & Email:** `go-pdf/fpdf` (отчёты с векторной графикой) + `gomail.v2` (HTML-письма)
- **База данных:** [PostgreSQL 15](https://www.postgresql.org/)
- **Контейнеризация и почта:** Docker Compose (`db`, `backend`, `frontend`, `mailpit`)

---

## 🎨 Возможности и функционал (UI / UX)

1. **Главная страница и авторизация:**
   - Лендинг TaskBoard с обзором возможностей, подробной страницей «Узнать больше» и интерактивным подвалом (`Footer` с модальными окнами).
   - Регистрация (включая логины с пробелами), вход по JWT, восстановление пароля через HTML-письмо на почту (в Docker перехватывается локальным веб-почтовиком **Mailpit** на `http://localhost:8025`; для незарегистрированной почты выводится ошибка `404`).
2. **Канбан-доска задач:**
   - 3 колонки статусов: **Активные**, **Выполнены**, **Удалены** + кнопка **«Очистить корзину»**.
   - **Drag & Drop:** перетаскивание карточек курсором между колонками и прямо на папки в сайдбаре.
   - **Быстрое создание задачи:** кнопка `+ Быстрая задача` в один клик прямо в колонке «Активные» и полная модалка создания.
   - **Подзадачи:** чек-лист с расчётом прогресса; при `100%` задача автоматически переводится в **Выполнены**, а при переносе в **Выполнены** все подзадачи отмечаются выполненными.
   - **Приоритеты и дедлайны:** выбор приоритета (Высокий / Средний / Низкий), подсветка просроченных задач красным цветом.
3. **Поиск, фильтры и сортировка:**
   - Живой поиск по названию и описанию с кнопкой очистки `×`.
   - Фильтрация по приоритету/просрочке и сортировка (*По умолчанию*, *По ближайшему дедлайну*, *По приоритету*, *Сначала новые*).
4. **Проекты (папки) в PostgreSQL:**
   - Чистый старт с `0` папок и предложением создать первый проект.
   - Создание (с защитой от дублей), переименование, удаление и счётчики активных задач в сайдбаре (с выдвижным мобильным меню).
5. **Аналитика и отчёты:**
   - Сводные карточки метрик (*Всего задач*, *Выполнено*, *Прогресс*, *Активные*, *Просроченные*, *Высокий приоритет*).
   - SVG круговая диаграмма статусов, аналитическая сводка и столбчатая диаграмма динамики по дням с фильтром по периоду.
   - Скачивание отчёта в **PDF** (с баннером, KPI, векторными диаграммами статусов и приоритетов, аналитикой и советами) и **CSV**.
6. **Профиль, уведомления и тема:**
   - Синхронизация имени, email, телефона, аватара и настроек уведомлений с PostgreSQL (`GET/PUT /api/profile`).
   - Напоминания о дедлайнах за `≤ 3` дня и при просрочке, мгновенное сохранение тумблеров.
   - Переключатель **светлой и тёмной темы** в шапке сайта.

---

## 📁 Структура проекта

```text
Todo-List/
├── backend/
│   ├── cmd/
│   │   ├── api/main.go           # HTTP-сервер, маршруты API и /ws
│   │   └── cli/main.go           # Консольная утилита управления задачами
│   ├── internal/
│   │   ├── assets/               # Шрифт DejaVuSans для PDF
│   │   ├── database/db.go        # Инициализация таблиц users, tasks, projects
│   │   ├── handlers/             # auth, task, project, report
│   │   ├── middleware/auth.go    # JWT-авторизация
│   │   ├── models/               # Модели Task и Project
│   │   ├── utils/email.go        # Отправка HTML-писем сброса пароля
│   │   └── ws/hub.go             # WebSocket-хаб рассылки событий
│   ├── Dockerfile                # Сборка /app/server и /app/cli
│   └── go.mod
│
├── frontend/
│   ├── src/
│   │   ├── api/index.ts          # Axios-клиент (/api/tasks, /api/projects, /api/profile, /api/reports)
│   │   ├── components/           # Доска, Header, Sidebar, Footer, модальные окна
│   │   ├── context/              # AuthContext, TaskContext, ProjectContext, ToastContext, ThemeContext
│   │   ├── hooks/                # useTaskBoardSocket (WebSocket клиент)
│   │   ├── pages/                # HomePage, AuthPage, BoardPage, ProfilePage, ReportsPage
│   │   └── utils/                # Работа с датами
│   ├── nginx.conf                # Прокси /api/, /ws и auth-маршрутов на backend:8080
│   ├── Dockerfile
│   └── vite.config.ts
│
├── testing/
│   ├── api_e2e_test.mjs          # Автотесты API и фронтенда
│   ├── test_cases.md             # Матрица тест-кейсов (Спринты 1 и 2)
│   └── README.md
│
├── doc/
│   └── sprint_verification_report.md
│
├── docker-compose.yml            # PostgreSQL, Backend, Frontend, Mailpit
└── README.md
```

---

## 🛠️ Инструкция по запуску

### Вариант 1: Полный запуск через Docker Compose
```bash
docker compose up -d --build
```
Поднимает все 4 сервиса:
- **Frontend (React + Nginx):** `http://localhost:5173`
- **Backend (Go API + WebSocket):** `http://localhost:8080`
- **Mailpit (веб-почта для писем сброса пароля):** `http://localhost:8025`
- **PostgreSQL 15:** порт `5436` (`todo_user` / `todo_password`, БД `todo_db`)

### Вариант 2: Локальный запуск для разработки

#### 1. База данных и почтовый сервер
```bash
docker compose up -d db mailpit
```

#### 2. Бэкенд (Go)
```bash
cd backend
cp .env.example .env
go run cmd/api/main.go
```

#### 3. Фронтенд (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

---

## 💻 Консольная команда (CLI)

В бэкенд встроена консольная утилита (`backend/cmd/cli/main.go`), собранная в контейнере по пути `/app/cli`.

Примеры использования через Docker:
```bash
# Общая статистика (пользователи, проекты, задачи, просрочки)
docker compose exec backend /app/cli stats

# Статистика конкретного пользователя
docker compose exec backend /app/cli stats --user "Александр Малахов"

# Список активных задач
docker compose exec backend /app/cli list --status active

# Создание новой задачи из терминала
docker compose exec backend /app/cli create --user "Александр Малахов" --name "Подготовить отчёт" --priority high

# Очистка корзины удалённых задач
docker compose exec backend /app/cli purge-trash

# Справка по всем командам
docker compose exec backend /app/cli help
```
*(Локально без Docker ту же команду можно запускать через `go run ./cmd/cli <команда>` из папки `backend/`).*

---

## 🧪 Тестирование

Для проверки всех пользовательских историй Спринта 1 и Спринта 2 при работающем стеке выполните:
```bash
node testing/api_e2e_test.mjs
```
Проверка через прокси фронтенда (`Nginx :5173`):
```bash
API_BASE=http://localhost:5173 node testing/api_e2e_test.mjs
```
