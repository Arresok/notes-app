# Приложение «Заметки» (Node.js + PostgreSQL + TipTap)

Веб-приложение для создания, редактирования, поиска и удаления заметок с хранением в PostgreSQL.

## Структура проекта
- `backend/` — сервер на встроенных модулях Node.js (`http`, `fs/promises`, `path`) + драйвер `pg` и SQL-схема `init.sql`.
- `frontend/` — клиентская часть (`index.html`, `style.css`, `script.js` с редактором TipTap).

## Требования
- Node.js (рекомендуется LTS 18+)
- PostgreSQL (14+)

## Запуск

1. Перейти в папку `backend` и установить зависимости (`pg`):
   ```bash
   cd backend
   npm install
   ```

2. Создать базу данных `notes_db` и таблицу `notes` (файл `backend/init.sql`):
   ```bash
   psql -U postgres -c "CREATE DATABASE notes_db;"
   psql -U postgres -d notes_db -f init.sql
   ```

3. Запустить сервер (при необходимости указать пароль от PostgreSQL в `PGPASSWORD`):
   ```bash
   PGPASSWORD=ваш_пароль node server.js
   ```
   *(в Windows PowerShell: `$env:PGPASSWORD="ваш_пароль"; node server.js`)*

4. Открыть в браузере: `http://localhost:3000`
