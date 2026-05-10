import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { v4 as uuidv4 } from 'uuid'

function normalize(t) {
  if (!t) return t
  return {
    ...t,
    completed:    t.completed === 1 || t.completed === true,
    notified:     t.notified  === 1 || t.notified  === true,
    duration:     t.duration  || 30,
    repeatDays:   Array.isArray(t.repeatDays) ? t.repeatDays
                  : (t.repeat_days ? t.repeat_days.split(',').filter(Boolean) : []),
    notes:        t.notes        || '',
    reminderMins: t.reminderMins || t.reminder_mins || 0,
    dependsOn:    Array.isArray(t.dependsOn)  ? t.dependsOn
                  : (t.depends_on ? t.depends_on.split(',').filter(Boolean) : []),
    timeSpent:    t.timeSpent    || t.time_spent    || 0,
  }
}

export const fetchTasks = createAsyncThunk('tasks/fetchAll', async () => {
  const tasks = await window.api.getTasks()
  return (tasks || []).map(normalize)
})

export const createTask = createAsyncThunk('tasks/create', async (taskData) => {
  const task = {
    id:           taskData.id || uuidv4(),
    title:        taskData.title,
    time:         taskData.time,
    completed:    false,
    notified:     false,
    priority:     taskData.priority     || 'medium',
    duration:     Number(taskData.duration) || 30,
    notes:        taskData.notes        || '',
    repeatDays:   taskData.repeatDays   || [],
    reminderMins: Number(taskData.reminderMins) || 0,
    dependsOn:    taskData.dependsOn    || [],
    timeSpent:    0,
    cover_image:  taskData.cover_image  || null,
  }
  const saved = await window.api.createTask(task)
  return normalize(saved || task)
})

export const updateTask = createAsyncThunk('tasks/update', async (task) => {
  const saved = await window.api.updateTask(task)
  return normalize(saved || task)
})

export const deleteTask = createAsyncThunk('tasks/delete', async (id) => {
  await window.api.deleteTask(id)
  return id
})

export const toggleComplete = createAsyncThunk('tasks/toggle', async (task) => {
  const updated = { ...task, completed: !task.completed }
  const saved = await window.api.updateTask(updated)
  return normalize(saved || updated)
})

// Merge helper — avoids duplicates when broadcast fires alongside createTask
function mergeTask(items, task) {
  const idx = items.findIndex(t => t.id === task.id)
  if (idx !== -1) {
    const next = [...items]
    next[idx] = task
    return next
  }
  return [...items, task]
}

const tasksSlice = createSlice({
  name: 'tasks',
  initialState: {
    items: [],
    loading: false,
    currentTask:   null,
    nextTask:      null,
    focusMode:     false,
    focusTaskId:   null,
    focusStartTime: null,
  },
  reducers: {
    // setTasks replaces entire array — used by IPC broadcast
    setTasks: (state, action) => {
      state.items = (action.payload || []).map(normalize)
    },
    setCurrentTask: (state, action) => { state.currentTask = action.payload },
    setNextTask:    (state, action) => { state.nextTask    = action.payload },
    startFocusMode: (state, action) => {
      state.focusMode      = true
      state.focusTaskId    = action.payload
      state.focusStartTime = Date.now()
    },
    stopFocusMode: (state) => {
      state.focusMode      = false
      state.focusTaskId    = null
      state.focusStartTime = null
    },
  },
  extraReducers: (b) => {
    b
      .addCase(fetchTasks.pending,   (s)    => { s.loading = true })
      // fetchTasks fully replaces state — canonical source of truth
      .addCase(fetchTasks.fulfilled, (s, a) => {
        s.loading = false
        s.items   = a.payload || []
      })
      // createTask — upsert (handles race with broadcast)
      .addCase(createTask.fulfilled, (s, a) => {
        if (!a.payload) return
        s.items = mergeTask(s.items, a.payload)
      })
      // updateTask — upsert
      .addCase(updateTask.fulfilled, (s, a) => {
        if (!a.payload) return
        s.items = mergeTask(s.items, a.payload)
      })
      // deleteTask — remove by id
      .addCase(deleteTask.fulfilled, (s, a) => {
        const id = a.payload
        if (id) s.items = s.items.filter(t => t.id !== id)
      })
      .addCase(deleteTask.rejected, (s, a) => {
        console.error('[tasksSlice] deleteTask failed:', a.error?.message)
      })
      // toggleComplete — upsert
      .addCase(toggleComplete.fulfilled, (s, a) => {
        if (!a.payload) return
        s.items = mergeTask(s.items, a.payload)
      })
  },
})

export const {
  setTasks, setCurrentTask, setNextTask, startFocusMode, stopFocusMode,
} = tasksSlice.actions
export default tasksSlice.reducer
