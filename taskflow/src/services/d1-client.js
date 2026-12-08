
const base = (
  import.meta.env.VITE_API_URL ||
  'http://localhost:8787'
).replace(/\/$/, '');

async function request(path, method = 'GET', data) {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 10000);

  const options = {
    method,
    signal: controller.signal,
    headers: {
      Accept: 'application/json',
    },
  };

  if (data !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(data);
  }

  try {
    const response = await fetch(
      `${base}/api${path}`,
      options,
    );

    if (response.status === 204) {
      return null;
    }

    const payload = await response.json();

    if (!response.ok) {
      const error = new Error(
        payload.error || `HTTP ${response.status}`,
      );

      error.status = response.status;
      throw error;
    }

    return payload;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('Перевищено час очікування відповіді сервера.');
    }

    if (error instanceof TypeError) {
      throw new Error(
        'Не вдалося підключитися до сервера. Перевірте запуск Worker.',
      );
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function resource(name) {
  const path = `/${name}`;

  const item = id =>
    `${path}/${encodeURIComponent(id)}`;

  return {
    list: async (params = {}) => {
      const query = new URLSearchParams();

      for (const [key, value] of Object.entries(params)) {
        if (value !== '' && value != null) {
          query.set(key, value);
        }
      }

      const suffix = query.toString()
        ? `?${query.toString()}`
        : '';

      const result = await request(path + suffix);

      return result.data;
    },

    get: async id =>
      (await request(item(id))).data,

    create: async data =>
      (await request(path, 'POST', data)).data,

    update: async (id, data) =>
      (await request(item(id), 'PUT', data)).data,

    remove: id =>
      request(item(id), 'DELETE'),
  };
}

export const projectsApi = resource('projects');
export const tasksApi = resource('tasks');

export const getStatistics = () =>
  request('/statistics');

export const getHealth = () =>
  request('/health');
