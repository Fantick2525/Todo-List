# Отчёт о проверке реализации проекта TaskBoard по Спринтам 1 и 2

**Дата проверки:** 30.11.2026  
**Стенд:** Docker Compose (`todo-list-db-1`, `todo-list-backend-1` на `:8080`, `todo-list-frontend-1` на `:5173`)  
**Результат автотестов (`node testing/api_e2e_test.mjs`):** **10 / 10 пройдено успешно**

---

## 1. Проверка пользовательских историй Спринта 1 (MVP: Блоки 1–3)

| № | Пользовательская история | Бэкенд (Go + PostgreSQL) | Фронтенд (React + TypeScript) | Статус |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Регистрация на сайте** | Таблица `users` в `backend/internal/database/db.go`; обработчик `Register` в `backend/internal/handlers/auth.go` (хеширование `bcrypt`, возврат `201` и `409` при дубликате) | `AuthPage.tsx` (валидация логина `3–50` символов, email и пароля `≥8` символов), `authApi.register`, `AuthContext.register` | ✅ Выполнено |
| **2** | **Авторизация на сайте** | Обработчик `Login` в `auth.go` (проверка пароля `bcrypt`, выдача JWT-токена сроком 24ч, `401` при неверных данных), `AuthMiddleware` в `backend/internal/middleware/auth.go` | `AuthPage.tsx`, сохранение токена в `localStorage`, передача `Bearer` через интерцептор в `frontend/src/api/index.ts`, обработка ошибок | ✅ Выполнено |
| **3** | **Восстановление пароля** | `ForgotPassword` (генерация временного JWT на 15 мин и отправка HTML-письма через `SendResetEmail` в `backend/internal/utils/email.go`) и `ResetPassword` в `auth.go` | `AuthPage.tsx` (режимы `forgot_password` и `reset_password` по маршруту `/reset-password?token=...`), `authApi.forgotPassword`, `authApi.resetPassword` | ✅ Выполнено |
| **4** | **Создание задачи** | Таблица `tasks` в `db.go`; `CreateTask` в `backend/internal/handlers/task.go` (`POST /api/tasks` с `user_id`, `project_id`, `subtasks`) | `BoardPage.tsx`, `NewTaskModal.tsx`, `TaskContext.createTask`, `tasksApi.createTask` | ✅ Выполнено |
| **5** | **Редактирование задачи** | `UpdateTask` в `task.go` (`PUT /api/tasks/{id}`, обновление текста, приоритета, дедлайна, проекта, подзадач и статуса с проверкой `user_id`) | Встроенный режим редактирования в `TaskCard.tsx`, `TaskContext.updateTask`, `tasksApi.updateTask` | ✅ Выполнено |
| **6** | **Удаление задачи** | `DeleteTask` в `task.go` (`DELETE /api/tasks/{id}`, мягкое удаление `status='deleted'`) + `EmptyTrash` (`DELETE /api/tasks/trash`) | Кнопка «Удалить» в `TaskCard.tsx`, окно подтверждения `ConfirmDeleteModal.tsx`, кнопка «Очистить корзину» в `KanbanColumn.tsx` | ✅ Выполнено |
| **7** | **Восстановление удалённой задачи** | `RestoreTask` в `task.go` (`PATCH /api/tasks/{id}/restore`, перевод из `'deleted'` в `'active'`) | Колонка «Удалены» в `BoardPage.tsx` / `KanbanColumn.tsx`, кнопка «Восстановить» в `TaskCard.tsx` и перетаскивание Drag & Drop | ✅ Выполнено |
| **8** | **Установка приоритета задачи** | Поле `priority` в таблице `tasks`, сохранение и обновление в `CreateTask` / `UpdateTask` | Выбор приоритета (`Высокий`, `Средний`, `Низкий`) в `NewTaskModal.tsx` и `TaskCard.tsx`, цветовая полоса и бейдж `Badge.tsx`, фильтры на доске | ✅ Выполнено |
| **9** | **Установка срока выполнения (дедлайна)** | Поле `deadline` в таблице `tasks`, сохранение в `CreateTask` / `UpdateTask`, расчёт просрочки на сервере | Календарь (`<input type="date">`) в `NewTaskModal.tsx` и `TaskCard.tsx`, красная подсветка просроченных карточек через `isTaskOverdue` в `frontend/src/utils/date.ts` | ✅ Выполнено |

---

## 2. Проверка пользовательских историй Спринта 2 (Блок 4: Аналитика и отчёты)

| № | Пользовательская история | Бэкенд (Go + PostgreSQL) | Фронтенд (React + TypeScript) | Статус |
| :--- | :--- | :--- | :--- | :--- |
| **4 (10)** | **Генерация отчёта** | `GetReport` в `backend/internal/handlers/report.go` (`GET /api/reports?start=...&end=...`, подсчёт `total_tasks`, `completed_tasks`, `active_tasks`, `overdue_tasks`, `high_priority` за выбранный период) | `ReportsPage.tsx` — выбор дат «Начало периода» / «Конец периода», валидация диапазона, кнопка «Сгенерировать отчет» и `reportsApi.getReports` | ✅ Выполнено |
| **5 (11)** | **Просмотр отчёта** | Передача структурированного JSON `ReportResponse` клиенту | Карточки метрик, SVG круговая диаграмма статусов, горизонтальная шкала распределения, аналитическая текстовая сводка и столбчатая диаграмма динамики по дням | ✅ Выполнено |
| **6 (12)** | **Скачивание отчёта** | `DownloadReportPDF` в `report.go` (`GET /api/reports/pdf`, генерация PDF через `fpdf` с KPI-карточками, графиками статусов/приоритетов, аналитикой, рекомендациями и таблицей задач) | Кнопки «Скачать PDF» (`reportsApi.downloadReportPdf` через Blob) и «CSV» (`reportsApi.downloadReportCsv` с аналитическим выводом в UTF-8 BOM) | ✅ Выполнено |

---

## 3. Дополнительно проверено и улучшено

1. **Изоляция аккаунтов и чистый старт:** убраны стартовые моки папок и профиля «Иван И.»; новый пользователь начинает с `0` папок и пустого экрана создания проекта.
2. **Drag & Drop на доске:** плашки задач можно перетягивать курсором между колонками «Активные», «Выполнены» и «Удалены».
3. **Логика подзадач:** при заполнении прогресса на `100%` задача автоматически переходит в «Выполнены», а при переносе задачи в «Выполнены» все подзадачи отмечаются выполненными.
4. **Уведомления и настройки:** убрано фейковое уведомление; напоминания о дедлайнах срабатывают за `≤ 3` дня до срока и при просрочке; тумблеры в `ProfilePage.tsx` сохраняются мгновенно.
5. **Оформление и навигация:** восстановлена главная страница TaskBoard (закрытая от создания задач без входа), добавлен интерактивный `Footer` с модальными окнами на все страницы сайта.

---

## 4. Результаты автотестов (`testing/api_e2e_test.mjs`)

Прогон от 30.11.2026:
- `Frontend доступен на 5173` — **PASS**
- `Спринт 1.1: Регистрация нового пользователя (POST /register)` — **PASS**
- `Спринт 1.2: Авторизация и JWT токен (POST /login, GET /api/profile)` — **PASS**
- `Спринт 1.3: Восстановление пароля (POST /forgot-password, /reset-password)` — **PASS**
- `Спринт 1.4/1.8/1.9: Создание задачи с приоритетом, проектом и дедлайном (POST /api/tasks)` — **PASS**
- `Спринт 1.5/1.8: Обновление задачи, приоритета и статуса (PUT /api/tasks/{id})` — **PASS**
- `Спринт 1.6/1.7: Удаление в корзину и восстановление (DELETE и PATCH /restore)` — **PASS**
- `Спринт 2.4/2.5: Генерация и получение отчёта за период (GET /api/reports)` — **PASS**
- `Спринт 2.6: Скачивание аналитического PDF-отчёта (GET /api/reports/pdf)` — **PASS**
- `Доп. проверка: Удаление задачи и полная очистка корзины (DELETE /api/tasks/trash)` — **PASS**

**Итого:** `10 / 10` проверок пройдены без ошибок.  
*(Примечание: релиз 2 на пользовательской карте историй — «Оформление и оплата подписки» — относится к следующему этапу вне MVP Спринтов 1 и 2.)*
