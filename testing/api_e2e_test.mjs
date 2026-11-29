/**
 * Автоматизированный E2E / API тест-раннер для проверки Спринта 1 (истории 1-9) и Спринта 2 (истории 4-6).
 * Запуск: node testing/api_e2e_test.mjs
 */
import assert from 'node:assert/strict';

const API_BASE = process.env.API_BASE || 'http://localhost:8080';
const FRONTEND_BASE = process.env.FRONTEND_BASE || 'http://localhost:5173';

const suffix = Date.now();
const testLogin = `qa_user_${suffix}`;
const testEmail = `qa_${suffix}@example.com`;
const testPassword = 'Password123!';

let token = '';
let createdTaskId = null;

async function req(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (options.body && typeof options.body === 'object' && !(options.body instanceof ArrayBuffer)) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  let data;
  if (contentType.includes('application/pdf')) {
    data = await res.arrayBuffer();
  } else {
    const raw = await res.text();
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
  }
  return { status: res.status, headers: res.headers, data };
}

const results = [];
async function runStep(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`✅ PASS: ${name}`);
  } catch (err) {
    results.push({ name, ok: false, error: err.message });
    console.error(`❌ FAIL: ${name} -> ${err.message}`);
    throw err;
  }
}

async function main() {
  console.log(`\n=== Запуск автотестов TaskBoard (${API_BASE}) ===\n`);

  // Проверка доступности фронтенда
  await runStep('Frontend доступен на 5173', async () => {
    const res = await fetch(FRONTEND_BASE);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('TaskBoard'), 'HTML должен содержать TaskBoard');
  });

  // Спринт 1 — История 1: Регистрация
  await runStep('Спринт 1.1: Регистрация нового пользователя (POST /register)', async () => {
    const res = await req('/register', {
      method: 'POST',
      body: { login: testLogin, email: testEmail, password: testPassword },
    });
    assert.equal(res.status, 201);

    const dup = await req('/register', {
      method: 'POST',
      body: { login: testLogin, email: testEmail, password: testPassword },
    });
    assert.equal(dup.status, 409, 'Повторная регистрация должна вернуть 409');
  });

  // Спринт 1 — История 2: Авторизация
  await runStep('Спринт 1.2: Авторизация и JWT токен (POST /login, GET /api/profile)', async () => {
    const bad = await req('/login', {
      method: 'POST',
      body: { login: testLogin, password: 'WrongPassword' },
    });
    assert.equal(bad.status, 401);

    const ok = await req('/login', {
      method: 'POST',
      body: { login: testLogin, password: testPassword },
    });
    assert.equal(ok.status, 200);
    assert.ok(ok.data?.token, 'Должен вернуться JWT токен');
    token = ok.data.token;

    const prof = await req('/api/profile');
    assert.equal(prof.status, 200);
  });

  // Спринт 1 — История 3: Восстановление пароля
  await runStep('Спринт 1.3: Восстановление пароля (POST /forgot-password, /reset-password)', async () => {
    const unknown = await req('/forgot-password', {
      method: 'POST',
      body: { email: 'nonexistent_qa@example.com' },
    });
    assert.equal(unknown.status, 200);

    const invalidToken = await req('/reset-password', {
      method: 'POST',
      body: { token: 'invalid.jwt.token', new_password: 'NewPassword123!' },
    });
    assert.equal(invalidToken.status, 400);
  });

  // Спринт 1 — История 4, 8, 9: Создание задачи с приоритетом и дедлайном
  await runStep('Спринт 1.4/1.8/1.9: Создание задачи с приоритетом, проектом и дедлайном (POST /api/tasks)', async () => {
    const yesterday = new Date(Date.now() - 86400000).toISOString();
    const res = await req('/api/tasks', {
      method: 'POST',
      body: {
        name: 'QA Тестовая задача',
        description: 'Проверка создания с приоритетом и просроченным дедлайном',
        priority: 'high',
        status: 'active',
        deadline: yesterday,
        project_id: 'proj_qa_1',
        subtasks: [
          { id: 'sub-1', title: 'Шаг 1', completed: false },
          { id: 'sub-2', title: 'Шаг 2', completed: false },
        ],
      },
    });
    assert.equal(res.status, 201);
    assert.ok(res.data?.id);
    assert.equal(res.data.project_id, 'proj_qa_1');
    createdTaskId = res.data.id;

    const list = await req('/api/tasks');
    assert.equal(list.status, 200);
    assert.ok(Array.isArray(list.data) && list.data.some((t) => t.id === createdTaskId));
  });

  // Спринт 1 — История 5 & 8: Редактирование задачи и приоритета
  await runStep('Спринт 1.5/1.8: Обновление задачи, приоритета и статуса (PUT /api/tasks/{id})', async () => {
    const res = await req(`/api/tasks/${createdTaskId}`, {
      method: 'PUT',
      body: {
        name: 'QA Обновлённая задача',
        description: 'Новое описание',
        priority: 'medium',
        status: 'active',
        project_id: 'proj_qa_1',
        subtasks: [{ id: 'sub-1', title: 'Шаг 1', completed: true }],
      },
    });
    assert.equal(res.status, 200);
  });

  // Спринт 1 — История 6 & 7: Удаление и восстановление задачи
  await runStep('Спринт 1.6/1.7: Удаление в корзину и восстановление (DELETE и PATCH /restore)', async () => {
    const del = await req(`/api/tasks/${createdTaskId}`, { method: 'DELETE' });
    assert.equal(del.status, 200);

    const afterDel = await req('/api/tasks');
    const deletedItem = afterDel.data.find((t) => t.id === createdTaskId);
    assert.equal(deletedItem?.status, 'deleted');

    const restore = await req(`/api/tasks/${createdTaskId}/restore`, { method: 'PATCH' });
    assert.equal(restore.status, 200);

    const afterRestore = await req('/api/tasks');
    const restoredItem = afterRestore.data.find((t) => t.id === createdTaskId);
    assert.equal(restoredItem?.status, 'active');
  });

  // Спринт 2 — Истории 4 и 5: Отчёт за период
  await runStep('Спринт 2.4/2.5: Генерация и получение отчёта за период (GET /api/reports)', async () => {
    const start = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    const end = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

    const rep = await req(`/api/reports?start=${start}&end=${end}`);
    assert.equal(rep.status, 200);
    assert.equal(typeof rep.data?.total_tasks, 'number');
    assert.equal(typeof rep.data?.completed_tasks, 'number');
    assert.equal(typeof rep.data?.active_tasks, 'number');
    assert.equal(typeof rep.data?.overdue_tasks, 'number');
    assert.ok(rep.data.total_tasks >= 1);
    assert.ok(rep.data.overdue_tasks >= 1, 'Просроченная задача должна учитываться в отчёте');
  });

  // Завершение задачи + проверка PDF
  await runStep('Спринт 2.6: Скачивание аналитического PDF-отчёта (GET /api/reports/pdf)', async () => {
    const complete = await req(`/api/tasks/${createdTaskId}/complete`, { method: 'PATCH' });
    assert.equal(complete.status, 200);

    const pdfRes = await req('/api/reports/pdf');
    assert.equal(pdfRes.status, 200);
    assert.ok(pdfRes.headers.get('content-type')?.includes('application/pdf'));
    const header = new TextDecoder().decode(new Uint8Array(pdfRes.data).slice(0, 5));
    assert.equal(header, '%PDF-', 'Ответ должен быть валидным PDF-документом');
  });

  // Проверка очистки корзины
  await runStep('Доп. проверка: Удаление задачи и полная очистка корзины (DELETE /api/tasks/trash)', async () => {
    await req(`/api/tasks/${createdTaskId}`, { method: 'DELETE' });
    const purge = await req('/api/tasks/trash', { method: 'DELETE' });
    assert.equal(purge.status, 200);

    const list = await req('/api/tasks');
    assert.ok(!list.data.some((t) => t.id === createdTaskId), 'Задача должна быть удалена окончательно');
  });

  console.log(`\n=== Итог: пройдено ${results.filter((r) => r.ok).length}/${results.length} тестов ===\n`);
}

main().catch((err) => {
  console.error('\nТестирование завершилось с ошибкой:', err);
  process.exit(1);
});
