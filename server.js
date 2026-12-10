'use strict';

const express = require('express');
const mongoose = require('mongoose');
const path = require('path');

const app = express();
const port = Number(process.env.PORT) || 3000;
const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/taskdb';

mongoose.set('bufferCommands', false);

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 240,
    },
    completed: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const Task = mongoose.model('Task', taskSchema);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (_request, response) => {
  const connected = mongoose.connection.readyState === 1;

  response.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'unavailable',
    database: connected ? 'connected' : 'disconnected',
  });
});

app.get('/api/tasks', async (_request, response) => {
  if (mongoose.connection.readyState !== 1) {
    return response.status(503).json({ error: 'Database is unavailable.' });
  }

  try {
    const tasks = await Task.find().sort({ createdAt: -1 }).lean();
    return response.status(200).json(tasks);
  } catch (error) {
    console.error('Unable to retrieve tasks:', error.message);
    return response.status(500).json({ error: 'Unable to retrieve tasks.' });
  }
});

app.post('/api/tasks', async (request, response) => {
  if (mongoose.connection.readyState !== 1) {
    return response.status(503).json({ error: 'Database is unavailable.' });
  }

  const title =
    request.body && typeof request.body.title === 'string'
      ? request.body.title.trim()
      : '';

  if (title.length === 0 || title.length > 240) {
    return response
      .status(400)
      .json({ error: 'Task title must contain between 1 and 240 characters.' });
  }

  try {
    const task = await Task.create({ title });
    return response.status(201).json(task);
  } catch (error) {
    console.error('Unable to create task:', error.message);
    return response.status(500).json({ error: 'Unable to create task.' });
  }
});

app.put('/api/tasks/:id/toggle', async (request, response) => {
  if (mongoose.connection.readyState !== 1) {
    return response.status(503).json({ error: 'Database is unavailable.' });
  }

  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(404).json({ error: 'Task not found.' });
  }

  try {
    const task = await Task.findById(request.params.id);
    if (!task) {
      return response.status(404).json({ error: 'Task not found.' });
    }

    task.completed = !task.completed;
    await task.save();
    return response.status(200).json(task);
  } catch (error) {
    console.error('Unable to update task:', error.message);
    return response.status(500).json({ error: 'Unable to update task.' });
  }
});

app.delete('/api/tasks/:id', async (request, response) => {
  if (mongoose.connection.readyState !== 1) {
    return response.status(503).json({ error: 'Database is unavailable.' });
  }

  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(404).json({ error: 'Task not found.' });
  }

  try {
    const task = await Task.findByIdAndDelete(request.params.id);
    if (!task) {
      return response.status(404).json({ error: 'Task not found.' });
    }

    return response.status(204).end();
  } catch (error) {
    console.error('Unable to delete task:', error.message);
    return response.status(500).json({ error: 'Unable to delete task.' });
  }
});

app.use((error, _request, response, _next) => {
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return response.status(400).json({ error: 'Invalid JSON request body.' });
  }

  console.error('Unexpected server error:', error.message);
  return response.status(500).json({ error: 'An unexpected error occurred.' });
});

app.listen(port, () => {
  console.log(`Task Manager is listening on port ${port}.`);

  mongoose
    .connect(mongoUri, { serverSelectionTimeoutMS: 5000 })
    .catch((error) => {
      console.error('Unable to connect to MongoDB:', error.message);
    });
});
