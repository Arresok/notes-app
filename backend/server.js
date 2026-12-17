const http = require('http');
const fs = require('fs/promises');
const path = require('path');
const { Pool } = require('pg');

const PORT = process.env.PORT || 3000;
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

// Настройки подключения к PostgreSQL
const db = new Pool({
  host: process.env.PGHOST || 'localhost',
  port: Number(process.env.PGPORT || 5432),
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
  database: process.env.PGDATABASE || 'notes_db'
});

// Карта файлов сайта, которые отдаём браузеру
const FILES = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/style.css': { file: 'style.css', type: 'text/css; charset=utf-8' },
  '/script.js': { file: 'script.js', type: 'text/javascript; charset=utf-8' }
};

const SELECT_COLUMNS = "id, title, content, to_char(created_at, 'YYYY-MM-DD') AS created_at";

// Отправляем ответ в формате JSON с нужным HTTP-статусом
function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

// Считываем JSON-тело запроса из потока
async function readBody(req) {
  req.setEncoding('utf8');
  let body = '';
  for await (const chunk of req) {
    body += chunk;
  }
  return JSON.parse(body || '{}');
}

const server = http.createServer(async function (req, res) {
  const url = req.url.split('?')[0];
  const method = req.method;

  // Разрешаем запросы с фронтенда (например, если index.html открыт отдельно через Live Server)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    // 0. Раздаём index.html, style.css и script.js из папки frontend
    if (method === 'GET' && FILES[url]) {
      const item = FILES[url];
      const content = await fs.readFile(path.join(FRONTEND_DIR, item.file));
      res.writeHead(200, { 'Content-Type': item.type });
      res.end(content);
      return;
    }

    // 1. Получить все заметки
    if (method === 'GET' && url === '/api/notes') {
      const result = await db.query(
        `SELECT ${SELECT_COLUMNS} FROM notes ORDER BY created_at DESC, id DESC`
      );
      return sendJson(res, 200, result.rows);
    }

    // 2. Создать новую заметку
    if (method === 'POST' && url === '/api/notes') {
      const body = await readBody(req);
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const content = typeof body.content === 'string' ? body.content : '';

      if (!title) {
        return sendJson(res, 400, { error: 'Заголовок не может быть пустым' });
      }

      const result = await db.query(
        `INSERT INTO notes (title, content) VALUES ($1, $2) RETURNING ${SELECT_COLUMNS}`,
        [title, content]
      );
      return sendJson(res, 201, result.rows[0]);
    }

    // 3. Обновить заметку по id
    if (method === 'PUT' && url.startsWith('/api/notes/')) {
      const id = Number(url.slice('/api/notes/'.length));
      if (!Number.isInteger(id) || id <= 0) {
        return sendJson(res, 400, { error: 'Некорректный id заметки' });
      }

      const body = await readBody(req);
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const content = typeof body.content === 'string' ? body.content : '';

      if (!title) {
        return sendJson(res, 400, { error: 'Заголовок не может быть пустым' });
      }

      const result = await db.query(
        `UPDATE notes SET title = $1, content = $2 WHERE id = $3 RETURNING ${SELECT_COLUMNS}`,
        [title, content, id]
      );
      if (result.rows.length === 0) {
        return sendJson(res, 404, { error: 'Заметка не найдена' });
      }
      return sendJson(res, 200, result.rows[0]);
    }

    // 4. Удалить заметку по id
    if (method === 'DELETE' && url.startsWith('/api/notes/')) {
      const id = Number(url.slice('/api/notes/'.length));
      if (!Number.isInteger(id) || id <= 0) {
        return sendJson(res, 400, { error: 'Некорректный id заметки' });
      }

      const result = await db.query('DELETE FROM notes WHERE id = $1 RETURNING id', [id]);
      if (result.rows.length === 0) {
        return sendJson(res, 404, { error: 'Заметка не найдена' });
      }
      return sendJson(res, 200, { deleted: true });
    }

    sendJson(res, 404, { error: 'Адрес не найден' });
  } catch (error) {
    console.error('Ошибка сервера:', error.message);
    sendJson(res, 500, { error: 'Ошибка сервера' });
  }
});

server.listen(PORT, function () {
  console.log('Сервер запущен: http://localhost:' + PORT);
});
