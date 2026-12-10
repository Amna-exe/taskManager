'use strict';

const form = document.querySelector('#task-form');
const input = document.querySelector('#task-input');
const list = document.querySelector('#task-list');
const emptyState = document.querySelector('#empty-state');
const taskCount = document.querySelector('#task-count');
const notice = document.querySelector('#notice');

function showNotice(message, isError) {
  notice.textContent = message;
  notice.classList.toggle('notice-error', isError);
  notice.hidden = message.length === 0;
}

async function request(path, options) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || 'Something went wrong. Please try again.');
  }

  return response.status === 204 ? null : response.json();
}

function createTaskElement(task) {
  const item = document.createElement('li');
  item.className = 'task-item';
  item.dataset.testid = 'task-item';
  item.dataset.taskId = task._id;

  const checkbox = document.createElement('button');
  checkbox.type = 'button';
  checkbox.className = `task-checkbox${task.completed ? ' is-checked' : ''}`;
  checkbox.setAttribute('aria-label', task.completed ? 'Mark incomplete' : 'Mark completed');
  checkbox.setAttribute('aria-pressed', String(task.completed));
  checkbox.dataset.action = 'toggle';
  checkbox.textContent = task.completed ? '✓' : '';

  const title = document.createElement('span');
  title.className = `task-title${task.completed ? ' is-completed' : ''}`;
  title.textContent = task.title;

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'delete-button';
  remove.setAttribute('aria-label', `Delete ${task.title}`);
  remove.dataset.action = 'delete';
  remove.textContent = '×';

  item.append(checkbox, title, remove);
  return item;
}

function renderTasks(tasks) {
  const fragment = document.createDocumentFragment();
  tasks.forEach((task) => fragment.append(createTaskElement(task)));
  list.replaceChildren(fragment);
  emptyState.hidden = tasks.length > 0;
  taskCount.textContent = `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`;
}

async function loadTasks() {
  try {
    const tasks = await request('/api/tasks');
    renderTasks(tasks);
    showNotice('', false);
  } catch (error) {
    renderTasks([]);
    showNotice(error.message, true);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = input.value.trim();

  if (!title) {
    showNotice('Please enter a task before adding it.', true);
    input.focus();
    return;
  }

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;

  try {
    await request('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
    input.value = '';
    showNotice('Task added. You’ve got this!', false);
    await loadTasks();
    input.focus();
  } catch (error) {
    showNotice(error.message, true);
  } finally {
    button.disabled = false;
  }
});

list.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) {
    return;
  }

  const taskId = button.closest('[data-task-id]').dataset.taskId;
  const action = button.dataset.action;
  button.disabled = true;

  try {
    if (action === 'toggle') {
      await request(`/api/tasks/${taskId}/toggle`, { method: 'PUT' });
    } else {
      await request(`/api/tasks/${taskId}`, { method: 'DELETE' });
      showNotice('Task removed.', false);
    }

    await loadTasks();
  } catch (error) {
    showNotice(error.message, true);
  } finally {
    button.disabled = false;
  }
});

loadTasks();
