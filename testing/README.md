# Тестирование TaskBoard

В папке собраны материалы для автоматической и ручной проверки проекта по историям Спринта 1 и Спринта 2.

## Содержимое
- `api_e2e_test.mjs` — автоматизированный E2E-скрипт проверки всех эндпоинтов API и доступности фронтенда.
- `test_cases.md` — матрица ручных тест-кейсов (TC-1.1 — TC-2.6).

## Запуск автотестов

1. Поднимите проект через Docker Compose:
   ```bash
   docker compose up -d --build
   ```
2. Запустите тестовый скрипт (требуется Node.js 18+):
   ```bash
   node testing/api_e2e_test.mjs
   ```
   При необходимости можно указать свои URL:
   ```bash
   API_BASE=http://localhost:8080 FRONTEND_BASE=http://localhost:5173 node testing/api_e2e_test.mjs
   ```
