
const origins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

const statuses = ['todo', 'in_progress', 'done'];
const priorities = ['low', 'medium', 'high'];

const resources = {
  projects: ['name', 'description'],
  tasks: [
    'title',
    'description',
    'status',
    'priority',
    'projectId',
    'dueDate',
  ],
};

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function textField(value, name, max, required = false) {
  if (typeof value !== 'string') {
    throw new ApiError(400, `${name}: expected string`);
  }

  const s = value.trim();

  if ((required && !s) || s.length > max) {
    throw new ApiError(400, `${name}: invalid length`);
  }

  return s;
}

async function readBody(request) {
  if (!request.headers.get('Content-Type')?.includes('application/json')) {
    throw new ApiError(415, 'Expected application/json');
  }

  let body;

  try {
    body = await request.json();
  } catch {
    throw new ApiError(400, 'Invalid JSON');
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Expected JSON object');
  }

  return body;
}

function validateDueDate(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ApiError(400, 'Invalid dueDate. Use YYYY-MM-DD');
  }

  const date = new Date(`${value}T00:00:00Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new ApiError(400, 'Invalid dueDate');
  }

  return value;
}

async function validate(db, resource, input) {
  const description = textField(
    input.description ?? '',
    'description',
    2000,
  );

  if (resource === 'projects') {
    return {
      name: textField(input.name, 'name', 100, true),
      description,
    };
  }

  const title = textField(input.title, 'title', 150, true);
  const status = input.status ?? 'todo';
  const priority = input.priority ?? 'medium';

  if (!statuses.includes(status)) {
    throw new ApiError(400, 'Invalid status');
  }

  if (!priorities.includes(priority)) {
    throw new ApiError(400, 'Invalid priority');
  }

  const projectId = input.projectId ?? null;

  if (projectId !== null) {
    if (typeof projectId !== 'string' || !projectId.trim()) {
      throw new ApiError(400, 'Invalid projectId');
    }

    const project = await db
      .prepare('SELECT id FROM projects WHERE id = ?')
      .bind(projectId)
      .first();

    if (!project) {
      throw new ApiError(400, 'Project not found');
    }
  }

  const dueDate = validateDueDate(input.dueDate);

  return {
    title,
    description,
    status,
    priority,
    projectId,
    dueDate,
  };
}

// Перевірка параметрів пагінації
function integerParam(params, name, fallback, min, max) {
  const raw = params.get(name);

  if (raw === null) return fallback;

  if (!/^\d+$/.test(raw)) {
    throw new ApiError(400, `Invalid ${name}`);
  }

  const value = Number(raw);

  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new ApiError(400, `Invalid ${name}`);
  }

  return value;
}

// Фільтрація, пошук та пагінація завдань
async function listTasks(request, db, json) {
  const params = new URL(request.url).searchParams;

  const status = params.get('status');
  const priority = params.get('priority');
  const q = (params.get('q') ?? '').trim();

  const limit = integerParam(params, 'limit', 20, 1, 100);
  const offset = integerParam(params, 'offset', 0, 0, 1000000);

  const conditions = [];
  const values = [];

  if (status !== null) {
    if (!statuses.includes(status)) {
      throw new ApiError(400, 'Invalid status filter');
    }

    conditions.push('status = ?');
    values.push(status);
  }

  if (priority !== null) {
    if (!priorities.includes(priority)) {
      throw new ApiError(400, 'Invalid priority filter');
    }

    conditions.push('priority = ?');
    values.push(priority);
  }

  if (q.length > 150) {
    throw new ApiError(400, 'Search query is too long');
  }

  if (q) {
    const escaped = q.replace(/[!%_]/g, char => `!${char}`);

    conditions.push("title LIKE ? ESCAPE '!'");
    values.push(`%${escaped}%`);
  }

  const where = conditions.length
    ? ` WHERE ${conditions.join(' AND ')}`
    : '';

  const count = await db
    .prepare(`SELECT COUNT(*) AS total FROM tasks${where}`)
    .bind(...values)
    .first();

  const result = await db
    .prepare(
      `SELECT * FROM tasks${where}
       ORDER BY createdAt DESC, id DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...values, limit, offset)
    .all();

  return json({
    data: result.results,
    total: count.total,
    limit,
    offset,
  });
}

// Статистика за статусами
async function statistics(db, json, legacy = false) {
  const result = await db.prepare(`
    SELECT status, COUNT(*) AS count
    FROM tasks
    GROUP BY status
  `).all();

  const byStatus = {
    todo: 0,
    in_progress: 0,
    done: 0,
  };

  let total = 0;

  for (const row of result.results) {
    byStatus[row.status] = row.count;
    total += row.count;
  }

  if (legacy) {
    return json({
      total,
      byStatus: {
        todo: byStatus.todo,
        progress: byStatus.in_progress,
        done: byStatus.done,
      },
    });
  }

  return json({ total, byStatus });
}

// CRUD для проєктів та завдань
async function crud(request, db, resource, id, json) {
  const fields = resources[resource];
  const method = request.method;

  // READ: список записів
  if (method === 'GET' && !id) {
    if (resource === 'tasks') {
      return listTasks(request, db, json);
    }

    const result = await db.prepare(
      `SELECT * FROM ${resource}
       ORDER BY createdAt DESC, id DESC`,
    ).all();

    return json({ data: result.results });
  }

  // READ: один запис
  if (method === 'GET' && id) {
    const row = await db
      .prepare(`SELECT * FROM ${resource} WHERE id = ?`)
      .bind(id)
      .first();

    if (!row) {
      throw new ApiError(404, 'Not found');
    }

    return json({ data: row });
  }

  // CREATE
  if (method === 'POST' && !id) {
    const body = await validate(
      db,
      resource,
      await readBody(request),
    );

    const now = new Date().toISOString();
    const values = fields.map(key => body[key]);

    const columns = [
      'id',
      ...fields,
      'createdAt',
      'updatedAt',
    ];

    const marks = columns.map(() => '?').join(', ');

    const row = await db.prepare(
      `INSERT INTO ${resource} (${columns.join(', ')})
       VALUES (${marks}) RETURNING *`,
    )
      .bind(crypto.randomUUID(), ...values, now, now)
      .first();

    return json({ data: row }, 201);
  }

  // UPDATE
  if (method === 'PUT' && id) {
    const body = await validate(
      db,
      resource,
      await readBody(request),
    );

    const assignments = fields
      .map(key => `${key} = ?`)
      .join(', ');

    const row = await db.prepare(
      `UPDATE ${resource}
       SET ${assignments}, updatedAt = ?
       WHERE id = ? RETURNING *`,
    )
      .bind(
        ...fields.map(key => body[key]),
        new Date().toISOString(),
        id,
      )
      .first();

    if (!row) {
      throw new ApiError(404, 'Not found');
    }

    return json({ data: row });
  }

  // DELETE
  if (method === 'DELETE' && id) {
    const result = await db
      .prepare(`DELETE FROM ${resource} WHERE id = ?`)
      .bind(id)
      .run();

    if (!result.meta.changes) {
      throw new ApiError(404, 'Not found');
    }

    return new Response(null, {
      status: 204,
      headers: json.headers,
    });
  }

  json.headers.set(
    'Allow',
    id ? 'GET, PUT, DELETE, OPTIONS' : 'GET, POST, OPTIONS',
  );

  throw new ApiError(405, 'Method not allowed');
}

// Основний обробник API
export async function handleApi(request, env) {
  const origin = request.headers.get('Origin');

  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
  });

  if (origins.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, DELETE, OPTIONS',
    );
    headers.set('Access-Control-Allow-Headers', 'Content-Type');
    headers.set('Access-Control-Max-Age', '600');
  }

  const json = (body, status = 200) =>
    new Response(JSON.stringify(body), { status, headers });

  json.headers = headers;

  try {
    if (origin && !origins.has(origin)) {
      throw new ApiError(403, 'Origin not allowed');
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers,
      });
    }

    const path = new URL(request.url)
      .pathname.replace(/\/+$/, '') || '/';

    // Перевірка підключення до D1
    if (path === '/api/health') {
      if (request.method !== 'GET') {
        headers.set('Allow', 'GET, OPTIONS');
        throw new ApiError(405, 'Method not allowed');
      }

      await env.DB.prepare('SELECT 1 AS ok').first();

      return json({
        status: 'ok',
        database: 'connected',
      });
    }

    // Статистика
    if (path === '/api/statistics' || path === '/api/stats') {
      if (request.method !== 'GET') {
        headers.set('Allow', 'GET, OPTIONS');
        throw new ApiError(405, 'Method not allowed');
      }

      return await statistics(
        env.DB,
        json,
        path === '/api/stats',
      );
    }

    const match = /^\/api\/(projects|tasks)(?:\/([^/]+))?$/.exec(path);

    if (!match) {
      throw new ApiError(404, 'Route not found');
    }

    return await crud(
      request,
      env.DB,
      match[1],
      match[2],
      json,
    );
  } catch (error) {
    if (error instanceof ApiError) {
      return json({ error: error.message }, error.status);
    }

    console.error(error);

    return json({
      error: 'Internal server error',
    }, 500);
  }
}
