import { Editor } from 'https://esm.sh/@tiptap/core@2.27.3';
import StarterKit from 'https://esm.sh/@tiptap/starter-kit@2.27.3';
import TextAlign from 'https://esm.sh/@tiptap/extension-text-align@2.27.3';

const API_URL = 'http://localhost:3000/api/notes';

const MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
];
const DAYS = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];

// Состояние приложения
let notes = [];
let activeId = null;

// Элементы интерфейса
const appEl = document.getElementById('app');
const notesListEl = document.getElementById('notes-list');
const searchInput = document.getElementById('search-input');
const sortSelect = document.getElementById('sort-select');
const newNoteBtn = document.getElementById('new-note-btn');

const emptyStateEl = document.getElementById('empty-state');
const editorWrapperEl = document.getElementById('editor-wrapper');
const noteDateEl = document.getElementById('note-date');
const noteTitleEl = document.getElementById('note-title');
const noteContentEl = document.getElementById('note-content');

const saveBtn = document.getElementById('save-btn');
const deleteBtn = document.getElementById('delete-btn');
const saveStatusEl = document.getElementById('save-status');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const fontSizeSelect = document.getElementById('font-size-select');
const menuBtn = document.getElementById('menu-btn');

// Убираем HTML-теги, чтобы получить чистый текст для превью и поиска
function stripHtml(html) {
  const div = document.createElement('div');
  div.innerHTML = html || '';
  return (div.textContent || '').trim();
}

// Форматируем дату для шапки редактора: "Понедельник, 22 июня 2026"
function formatFullDate(dateStr) {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

// Фильтрация по поиску и сортировка списка
function getVisibleNotes() {
  const query = searchInput.value.trim().toLowerCase();
  const filtered = notes.filter(function (note) {
    const text = (note.title + ' ' + stripHtml(note.content)).toLowerCase();
    return text.includes(query);
  });

  const sortType = sortSelect.value;
  filtered.sort(function (a, b) {
    if (sortType === 'date-asc') {
      return a.created_at.localeCompare(b.created_at) || a.id - b.id;
    }
    if (sortType === 'title') {
      return a.title.localeCompare(b.title, 'ru');
    }
    return b.created_at.localeCompare(a.created_at) || b.id - a.id;
  });

  return filtered;
}

// Отрисовка левого списка заметок с разделителями по месяцам
function renderList() {
  const visible = getVisibleNotes();
  notesListEl.innerHTML = '';

  if (visible.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'month-header';
    empty.textContent = 'Заметки не найдены';
    notesListEl.appendChild(empty);
    return;
  }

  let lastMonth = '';
  visible.forEach(function (note) {
    const date = new Date(note.created_at + 'T00:00:00');
    const monthTitle = MONTHS[date.getMonth()] + ' ' + date.getFullYear();

    // Показываем заголовок месяца при сортировке по дате, если месяц сменился
    if (sortSelect.value !== 'title' && monthTitle !== lastMonth) {
      lastMonth = monthTitle;
      const monthHeader = document.createElement('div');
      monthHeader.className = 'month-header';
      monthHeader.textContent = monthTitle;
      notesListEl.appendChild(monthHeader);
    }

    const card = document.createElement('div');
    card.className = 'note-card' + (note.id === activeId ? ' active' : '');

    const dateBox = document.createElement('div');
    dateBox.className = 'note-card-date';

    const dayEl = document.createElement('div');
    dayEl.className = 'note-card-day';
    dayEl.textContent = String(date.getDate());

    const weekdayEl = document.createElement('div');
    weekdayEl.className = 'note-card-weekday';
    weekdayEl.textContent = DAYS[date.getDay()];

    dateBox.appendChild(dayEl);
    dateBox.appendChild(weekdayEl);

    const infoBox = document.createElement('div');
    infoBox.className = 'note-card-info';

    const titleEl = document.createElement('div');
    titleEl.className = 'note-card-title';
    titleEl.textContent = note.title;

    const previewEl = document.createElement('div');
    previewEl.className = 'note-card-preview';
    previewEl.textContent = stripHtml(note.content) || 'Пустая заметка';

    infoBox.appendChild(titleEl);
    infoBox.appendChild(previewEl);

    card.appendChild(dateBox);
    card.appendChild(infoBox);

    card.addEventListener('click', function () {
      activeId = note.id;
      saveStatusEl.textContent = '';
      renderList();
      renderEditor();
    });

    notesListEl.appendChild(card);
  });
}

// Отрисовка выбранной заметки в правой части
function renderEditor() {
  const note = notes.find(function (item) {
    return item.id === activeId;
  });

  if (!note) {
    emptyStateEl.hidden = false;
    editorWrapperEl.hidden = true;
    return;
  }

  emptyStateEl.hidden = true;
  editorWrapperEl.hidden = false;
  noteDateEl.textContent = formatFullDate(note.created_at);
  noteTitleEl.value = note.title;
  editor.commands.setContent(note.content || '', false);
}

// Загрузка всех заметок с сервера при старте
async function loadNotes() {
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error('Ошибка загрузки');
    notes = await response.json();
    activeId = notes.length > 0 ? notes[0].id : null;
    renderList();
    renderEditor();
  } catch (error) {
    alert('Не удалось подключиться к серверу и базе PostgreSQL');
  }
}

// Создание новой заметки
async function createNote() {
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Новая заметка', content: '' })
    });
    if (!response.ok) throw new Error('Ошибка создания');

    const created = await response.json();
    notes.unshift(created);
    activeId = created.id;
    saveStatusEl.textContent = '';
    renderList();
    renderEditor();
    noteTitleEl.focus();
    noteTitleEl.select();
  } catch (error) {
    alert('Не удалось создать заметку');
  }
}

// Сохранение изменений текущей заметки
async function saveNote() {
  if (!activeId) return;

  const title = noteTitleEl.value.trim() || 'Без названия';
  const content = editor.getHTML();

  try {
    const response = await fetch(API_URL + '/' + activeId, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: title, content: content })
    });
    if (!response.ok) throw new Error('Ошибка сохранения');

    const updated = await response.json();
    const index = notes.findIndex(function (item) {
      return item.id === activeId;
    });
    if (index !== -1) {
      notes[index] = updated;
    }

    noteTitleEl.value = updated.title;
    saveStatusEl.textContent = 'Сохранено ✓';
    renderList();
  } catch (error) {
    saveStatusEl.textContent = 'Ошибка сохранения';
  }
}

// Удаление текущей заметки
async function deleteNote() {
  if (!activeId) return;
  if (!confirm('Удалить эту заметку?')) return;

  try {
    const response = await fetch(API_URL + '/' + activeId, {
      method: 'DELETE'
    });
    if (!response.ok) throw new Error('Ошибка удаления');

    notes = notes.filter(function (item) {
      return item.id !== activeId;
    });
    activeId = notes.length > 0 ? notes[0].id : null;
    saveStatusEl.textContent = '';
    renderList();
    renderEditor();
  } catch (error) {
    alert('Не удалось удалить заметку');
  }
}

// Переключение на соседнюю заметку кнопками ‹ и ›
function moveSelection(step) {
  const visible = getVisibleNotes();
  const index = visible.findIndex(function (item) {
    return item.id === activeId;
  });
  const nextIndex = index + step;
  if (index === -1 || nextIndex < 0 || nextIndex >= visible.length) return;

  activeId = visible[nextIndex].id;
  saveStatusEl.textContent = '';
  renderList();
  renderEditor();
}

// Инициализация редактора TipTap
const editor = new Editor({
  element: noteContentEl,
  extensions: [
    StarterKit,
    TextAlign.configure({ types: ['heading', 'paragraph'] })
  ],
  content: '',
  onUpdate: function () {
    saveStatusEl.textContent = 'Есть несохранённые изменения';
  }
});

// Выполняем команду форматирования TipTap по нажатию на кнопку
function runFormat(cmd) {
  switch (cmd) {
    case 'bold':
      editor.chain().focus().toggleBold().run();
      break;
    case 'italic':
      editor.chain().focus().toggleItalic().run();
      break;
    case 'strike':
      editor.chain().focus().toggleStrike().run();
      break;
    case 'heading':
      editor.chain().focus().toggleHeading({ level: 2 }).run();
      break;
    case 'bulletList':
      editor.chain().focus().toggleBulletList().run();
      break;
    case 'orderedList':
      editor.chain().focus().toggleOrderedList().run();
      break;
    case 'alignLeft':
      editor.chain().focus().setTextAlign('left').run();
      break;
    case 'alignCenter':
      editor.chain().focus().setTextAlign('center').run();
      break;
    case 'alignRight':
      editor.chain().focus().setTextAlign('right').run();
      break;
  }
}

// Подключаем кнопки форматирования TipTap
document.querySelectorAll('.fmt-btn[data-cmd]').forEach(function (button) {
  button.addEventListener('click', function () {
    runFormat(button.dataset.cmd);
  });
});

fontSizeSelect.addEventListener('change', function () {
  noteContentEl.style.fontSize = fontSizeSelect.value;
});

// События интерфейса
newNoteBtn.addEventListener('click', createNote);
saveBtn.addEventListener('click', saveNote);
deleteBtn.addEventListener('click', deleteNote);
searchInput.addEventListener('input', renderList);
sortSelect.addEventListener('change', renderList);
prevBtn.addEventListener('click', function () { moveSelection(-1); });
nextBtn.addEventListener('click', function () { moveSelection(1); });

menuBtn.addEventListener('click', function () {
  appEl.classList.toggle('app--collapsed');
});

noteTitleEl.addEventListener('input', function () {
  saveStatusEl.textContent = 'Есть несохранённые изменения';
});

// Запуск при открытии страницы
loadNotes();
