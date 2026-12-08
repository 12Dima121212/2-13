
<template>
  <f7-page name="server-data">
    <f7-navbar title="Серверні дані" back-link="Назад" />

    <f7-block class="server-data">
      <section class="hero">
        <span class="eyebrow">TASKFLOW / CLOUDFLARE D1</span>
        <h1>Серверні дані</h1>
        <p>Керування проєктами та завданнями у базі D1</p>

        <span :class="['connection', connected ? 'online' : 'offline']">
          {{ connected ? '● База даних підключена' : '● Немає підключення' }}
        </span>
      </section>

      <p v-if="error" class="error-message" role="alert">
        {{ error }}
      </p>

      <p v-if="success" class="success-message" role="status">
        {{ success }}
      </p>

      <p v-if="busy">Завантаження...</p>

      <button class="primary" :disabled="busy" @click="load">
        Оновити дані
      </button>

      <!-- Статистика -->
      <div class="stats-grid">
        <div class="stat">
          <span>Усього</span>
          <strong>{{ statistics.total }}</strong>
        </div>

        <div class="stat">
          <span>До виконання</span>
          <strong>{{ statistics.byStatus.todo }}</strong>
        </div>

        <div class="stat">
          <span>У роботі</span>
          <strong>{{ statistics.byStatus.in_progress }}</strong>
        </div>

        <div class="stat">
          <span>Виконано</span>
          <strong>{{ statistics.byStatus.done }}</strong>
        </div>
      </div>

      <!-- Проєкти -->
      <span class="eyebrow">PROJECT MANAGEMENT</span>
      <h2>Серверні проєкти</h2>

      <form @submit.prevent="saveProject">
        <h3>
          {{ projectId ? 'Редагування проєкту' : 'Новий проєкт' }}
        </h3>

        <label>
          Назва проєкту
          <input
            v-model="project.name"
            required
            maxlength="100"
            placeholder="Введіть назву"
          />
        </label>

        <label>
          Опис
          <textarea
            v-model="project.description"
            maxlength="2000"
            placeholder="Опис проєкту"
          />
        </label>

        <button class="primary" :disabled="busy">
          {{ projectId ? 'Зберегти зміни' : 'Додати проєкт' }}
        </button>

        <button
          v-if="projectId"
          type="button"
          :disabled="busy"
          @click="resetProject"
        >
          Скасувати
        </button>
      </form>

      <p v-if="!projects.length">Проєктів поки немає.</p>

      <article v-for="p in projects" :key="p.id">
        <strong>{{ p.name }}</strong>
        <p>{{ p.description || 'Без опису' }}</p>

        <div class="actions">
          <button :disabled="busy" @click="editProject(p)">
            Редагувати
          </button>

          <button
            class="danger"
            :disabled="busy"
            @click="removeProject(p)"
          >
            Видалити
          </button>
        </div>
      </article>

      <!-- Завдання -->
      <span class="eyebrow">TASK MANAGEMENT</span>
      <h2>Серверні завдання</h2>

      <form @submit.prevent="saveTask">
        <h3>
          {{ taskId ? 'Редагування завдання' : 'Нове завдання' }}
        </h3>

        <label>
          Назва завдання
          <input
            v-model="task.title"
            required
            maxlength="150"
            placeholder="Введіть назву"
          />
        </label>

        <label>
          Опис
          <textarea
            v-model="task.description"
            maxlength="2000"
            placeholder="Опис завдання"
          />
        </label>

        <label>
          Статус
          <select v-model="task.status">
            <option value="todo">До виконання</option>
            <option value="in_progress">У роботі</option>
            <option value="done">Виконано</option>
          </select>
        </label>

        <label>
          Пріоритет
          <select v-model="task.priority">
            <option value="low">Низький</option>
            <option value="medium">Середній</option>
            <option value="high">Високий</option>
          </select>
        </label>

        <label>
          Проєкт
          <select v-model="task.projectId">
            <option :value="null">Без проєкту</option>

            <option
              v-for="p in projects"
              :key="p.id"
              :value="p.id"
            >
              {{ p.name }}
            </option>
          </select>
        </label>

        <label>
          Термін виконання
          <input v-model="task.dueDate" type="date" />
        </label>

        <button class="primary" :disabled="busy">
          {{ taskId ? 'Зберегти зміни' : 'Додати завдання' }}
        </button>

        <button
          v-if="taskId"
          type="button"
          :disabled="busy"
          @click="resetTask"
        >
          Скасувати
        </button>
      </form>

      <!-- Пошук та фільтрація -->
      <h2>Список завдань</h2>

      <form @submit.prevent="applyFilters">
        <input
          v-model="filters.q"
          placeholder="Пошук за назвою"
          aria-label="Пошук за назвою"
        />

        <select v-model="filters.status" aria-label="Статус">
          <option value="">Усі статуси</option>
          <option value="todo">До виконання</option>
          <option value="in_progress">У роботі</option>
          <option value="done">Виконано</option>
        </select>

        <select v-model="filters.priority" aria-label="Пріоритет">
          <option value="">Усі пріоритети</option>
          <option value="low">Низький</option>
          <option value="medium">Середній</option>
          <option value="high">Високий</option>
        </select>

        <div class="actions">
          <button class="primary" :disabled="busy">
            Застосувати
          </button>

          <button
            type="button"
            :disabled="busy"
            @click="resetFilters"
          >
            Скинути
          </button>
        </div>
      </form>

      <p v-if="!tasks.length">Завдань не знайдено.</p>

      <article v-for="t in tasks" :key="t.id">
        <strong>{{ t.title }}</strong>

        <div class="badges">
          <span :class="['status', t.status]">
            {{ statusLabels[t.status] }}
          </span>

          <span :class="['priority', t.priority]">
            {{ priorityLabels[t.priority] }}
          </span>
        </div>

        <p>{{ t.description || 'Без опису' }}</p>
        <p>Проєкт: {{ projectName(t.projectId) }}</p>
        <p>Дедлайн: {{ t.dueDate || 'Не встановлено' }}</p>

        <div class="actions">
          <button :disabled="busy" @click="editTask(t)">
            Редагувати
          </button>

          <button
            class="danger"
            :disabled="busy"
            @click="removeTask(t)"
          >
            Видалити
          </button>
        </div>
      </article>

      <!-- Пагінація -->
      <div class="pagination">
        <button
          :disabled="busy || offset === 0"
          @click="changePage(-1)"
        >
          Назад
        </button>

        <span>Сторінка {{ offset / pageSize + 1 }}</span>

        <button
          :disabled="busy || !hasMore"
          @click="changePage(1)"
        >
          Далі
        </button>
      </div>

      <p class="note">
        Дані цієї сторінки зберігаються у Cloudflare D1.
        Локальні завдання Pinia та IndexedDB не змінюються.
      </p>
    </f7-block>
  </f7-page>
</template>

<script setup>
import { onMounted, ref } from 'vue';

import {
  projectsApi,
  tasksApi,
  getStatistics,
  getHealth,
} from '../services/d1-client.js';

const projects = ref([]);
const tasks = ref([]);

const busy = ref(false);
const connected = ref(false);

const error = ref('');
const success = ref('');

const projectId = ref(null);
const taskId = ref(null);

const pageSize = 10;
const offset = ref(0);
const hasMore = ref(false);

const statistics = ref({
  total: 0,
  byStatus: {
    todo: 0,
    in_progress: 0,
    done: 0,
  },
});

const statusLabels = {
  todo: 'До виконання',
  in_progress: 'У роботі',
  done: 'Виконано',
};

const priorityLabels = {
  low: 'Низький',
  medium: 'Середній',
  high: 'Високий',
};

const newProject = () => ({
  name: '',
  description: '',
});

const newTask = () => ({
  title: '',
  description: '',
  status: 'todo',
  priority: 'medium',
  projectId: null,
  dueDate: '',
});

const newFilters = () => ({
  q: '',
  status: '',
  priority: '',
});

const project = ref(newProject());
const task = ref(newTask());
const filters = ref(newFilters());
const activeFilters = ref(newFilters());

async function execute(action) {
  if (busy.value) return;

  busy.value = true;
  error.value = '';
  success.value = '';

  try {
    await action();
    connected.value = true;
  } catch (e) {
    error.value = e.message;

    if (!e.status) {
      connected.value = false;
    }
  } finally {
    busy.value = false;
  }
}

async function refreshTasks() {
  const result = await tasksApi.list({
    ...activeFilters.value,
    limit: pageSize + 1,
    offset: offset.value,
  });

  tasks.value = result.slice(0, pageSize);
  hasMore.value = result.length > pageSize;
}

async function refresh() {
  const health = await getHealth();

  connected.value = health.database === 'connected';

  const [p, s] = await Promise.all([
    projectsApi.list(),
    getStatistics(),
  ]);

  projects.value = p;
  statistics.value = s;

  await refreshTasks();

  if (
    task.value.projectId &&
    !p.some(item => item.id === task.value.projectId)
  ) {
    task.value.projectId = null;
  }
}

const load = () => execute(refresh);

onMounted(load);

function resetProject() {
  projectId.value = null;
  project.value = newProject();
}

function resetTask() {
  taskId.value = null;
  task.value = newTask();
}

function editProject(p) {
  projectId.value = p.id;

  project.value = {
    name: p.name,
    description: p.description,
  };
}

function editTask(t) {
  taskId.value = t.id;

  task.value = {
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    projectId: t.projectId,
    dueDate: t.dueDate || '',
  };
}

function projectName(id) {
  return projects.value.find(p => p.id === id)?.name
    || 'Без проєкту';
}

const saveProject = () => execute(async () => {
  const editing = Boolean(projectId.value);

  if (editing) {
    await projectsApi.update(projectId.value, project.value);
  } else {
    await projectsApi.create(project.value);
  }

  resetProject();
  await refresh();

  success.value = editing
    ? 'Проєкт успішно оновлено.'
    : 'Проєкт успішно створено.';
});

const saveTask = () => execute(async () => {
  const editing = Boolean(taskId.value);

  const data = {
    ...task.value,
    dueDate: task.value.dueDate || null,
  };

  if (editing) {
    await tasksApi.update(taskId.value, data);
  } else {
    await tasksApi.create(data);
  }

  resetTask();
  offset.value = 0;

  await refresh();

  success.value = editing
    ? 'Завдання успішно оновлено.'
    : 'Завдання успішно створено.';
});

function removeProject(p) {
  if (!window.confirm(`Видалити проєкт "${p.name}"?`)) {
    return;
  }

  return execute(async () => {
    await projectsApi.remove(p.id);

    if (projectId.value === p.id) {
      resetProject();
    }

    await refresh();

    success.value = 'Проєкт видалено. Завдання збережено.';
  });
}

function removeTask(t) {
  if (!window.confirm(`Видалити завдання "${t.title}"?`)) {
    return;
  }

  return execute(async () => {
    await tasksApi.remove(t.id);

    if (taskId.value === t.id) {
      resetTask();
    }

    offset.value = 0;

    await refresh();

    success.value = 'Завдання успішно видалено.';
  });
}

const applyFilters = () => execute(async () => {
  activeFilters.value = { ...filters.value };
  offset.value = 0;

  await refreshTasks();
});

const resetFilters = () => execute(async () => {
  filters.value = newFilters();
  activeFilters.value = newFilters();
  offset.value = 0;

  await refreshTasks();
});

function changePage(direction) {
  return execute(async () => {
    const previous = offset.value;

    offset.value = Math.max(
      0,
      offset.value + direction * pageSize,
    );

    try {
      await refreshTasks();
    } catch (e) {
      offset.value = previous;
      throw e;
    }
  });
}
</script>

<style scoped>
.server-data {
  --panel: #142235;
  --border: #2b4057;
  --accent: #63c5ed;
  --muted: #a9bdd3;

  background: #0d1726;
  color: #f0f6ff;

  margin: 0;
  padding: 16px;
  min-height: 100%;
  box-sizing: border-box;
  color-scheme: dark;
}

.hero {
  background: linear-gradient(135deg, #132b48, #101c2d);
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 20px;
  margin-bottom: 16px;
}

.eyebrow {
  display: block;
  color: var(--accent);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1.4px;
  margin-top: 16px;
}

.hero .eyebrow {
  margin-top: 0;
}

h1 {
  font-size: 25px;
  margin: 12px 0;
}

h2 {
  font-size: 21px;
  margin: 12px 0;
}

h3 {
  font-size: 17px;
  margin: 0 0 8px;
}

p {
  color: var(--muted);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.connection {
  display: inline-block;
  font-size: 13px;
  margin-top: 8px;
}

.online {
  color: #65d6a4;
}

.offline {
  color: #fca5a5;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 16px 0 24px;
}

.stat {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px;
}

.stat span {
  color: var(--muted);
  font-size: 13px;
}

.stat strong {
  display: block;
  font-size: 28px;
  margin-top: 10px;
}

form,
article {
  display: grid;
  gap: 12px;
  padding: 16px;
  margin: 12px 0;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
}

article p {
  margin: 0;
}

article strong {
  font-size: 17px;
  overflow-wrap: anywhere;
}

label {
  display: grid;
  gap: 7px;
  color: var(--muted);
  font-size: 13px;
}

input,
textarea,
select,
button {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-height: 42px;
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: #101b2b;
  color: #f0f6ff;
  font: inherit;
}

textarea {
  min-height: 80px;
  resize: vertical;
}

button {
  cursor: pointer;
}

button:disabled {
  opacity: 0.45;
  cursor: default;
}

button.primary {
  background: #207eae;
  border-color: #319bc9;
  font-weight: 600;
}

button.danger {
  color: #fca5a5;
  border-color: #80434a;
}

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.status,
.priority {
  padding: 5px 10px;
  border-radius: 20px;
  font-size: 12px;
  background: #26384e;
}

.status.todo {
  color: #cbd5e1;
}

.status.in_progress {
  color: #7dd3fc;
  background: #16364e;
}

.status.done {
  color: #86efac;
  background: #173c32;
}

.priority.high {
  color: #fca5a5;
  background: #422630;
}

.priority.medium {
  color: #fde68a;
}

.priority.low {
  color: #93c5fd;
}

.error-message {
  padding: 12px;
  color: #fca5a5;
  background: #422630;
  border-radius: 8px;
}

.success-message {
  padding: 12px;
  color: #86efac;
  background: #173c32;
  border-radius: 8px;
}

.pagination {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 20px 0;
}

.pagination button {
  flex: 1;
}

.pagination span {
  white-space: nowrap;
  font-size: 13px;
}

.note {
  font-size: 12px;
  text-align: center;
  padding: 12px 0;
}

@media (min-width: 768px) {
  .stats-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .server-data {
    padding: 24px;
  }
}
</style>
