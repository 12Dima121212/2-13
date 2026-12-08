
# TaskFlow REST API — Cloudflare D1

Практична робота № 10 (2-13).

## Технології

Cloudflare Workers, D1, SQLite, REST API, JSON.

## Запуск

npm install

npx wrangler d1 migrations apply taskflow-db --local

npx wrangler dev --port 8787

Базова адреса: http://localhost:8787/api

## Маршрути

| Метод | Маршрут | Призначення |
|---|---|---|
| GET | /health | Перевірка підключення D1 |
| GET | /projects | Список проєктів |
| GET | /projects/:id | Отримання проєкту |
| POST | /projects | Створення проєкту |
| PUT | /projects/:id | Редагування проєкту |
| DELETE | /projects/:id | Видалення проєкту |
| GET | /tasks | Список завдань |
| GET | /tasks/:id | Отримання завдання |
| POST | /tasks | Створення завдання |
| PUT | /tasks/:id | Редагування завдання |
| DELETE | /tasks/:id | Видалення завдання |
| GET | /statistics | Статистика за статусами |

## Приклад створення проєкту

POST /api/projects

{
  "name": "Навчальний проєкт",
  "description": "Практична робота № 10"
}

## Приклад створення завдання

POST /api/tasks

{
  "title": "Реалізувати CRUD",
  "description": "Перевірити D1",
  "status": "todo",
  "priority": "high",
  "projectId": null,
  "dueDate": "2026-12-31"
}

## HTTP-коди

- 200 — успішне отримання або оновлення
- 201 — запис створено
- 204 — видалення або CORS preflight
- 400 — некоректні дані або JSON
- 403 — недозволений Origin
- 404 — запис або маршрут не знайдено
- 405 — непідтримуваний метод
- 415 — непідтримуваний формат даних
- 500 — внутрішня помилка сервера

## Додаткові завдання

1. Фільтрація: /tasks?status=done
2. Пошук: /tasks?q=CRUD
3. Дедлайн dueDate та додаткова SQL-міграція
4. Статистика: /statistics
5. Пагінація: /tasks?limit=10&offset=0
6. Обробка некоректного JSON та DELETE неіснуючого запису

Також підтримується фільтрація за priority.

## База даних

Таблиці projects і tasks.
Первинні ключі UUID.
Зовнішній ключ projectId.
ON DELETE SET NULL.
Параметризовані SQL-запити.

## CORS

Дозволені джерела:
- http://localhost:5173
- http://127.0.0.1:5173

API призначено для локального навчального
використання. Авторизацію не реалізовано.
