const { Notification, BrowserWindow } = require('electron')
const path = require('path')
const db   = require('./db')

let schedulerInterval = null
let currentTask       = null
let nextTask          = null
let focusStartTime    = null
let focusTaskId_      = null
const remindedTasks   = new Set()
const DAY_NAMES       = ['sun','mon','tue','wed','thu','fri','sat']

function uuidv4() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16)
  })
}

function broadcast(channel, data) {
  BrowserWindow.getAllWindows().forEach(w => {
    if (!w.isDestroyed()) w.webContents.send(channel, data)
  })
}

// ── Sounds ────────────────────────────────────────────────────────────────
function playSound(type) {
  const ding = `(function(){try{
    const ctx=new(window.AudioContext||window.webkitAudioContext)();
    const m=ctx.createGain();m.gain.value=0.45;m.connect(ctx.destination);
    [{f:1318.51,t:0},{f:1046.5,t:0.14},{f:1174.66,t:0.3},{f:880,t:0.48}].forEach(({f,t})=>{
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.connect(g);g.connect(m);o.type='sine';o.frequency.value=f;
      const s=ctx.currentTime+t;
      g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(0.9,s+0.015);
      g.gain.exponentialRampToValueAtTime(0.001,s+0.45);
      o.start(s);o.stop(s+0.5);
    });
  }catch(e){}})();`

  const reminder = `(function(){try{
    const ctx=new(window.AudioContext||window.webkitAudioContext)();
    const m=ctx.createGain();m.gain.value=0.3;m.connect(ctx.destination);
    [{f:880,t:0},{f:880,t:0.2},{f:1046.5,t:0.4}].forEach(({f,t})=>{
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.connect(g);g.connect(m);o.type='sine';o.frequency.value=f;
      const s=ctx.currentTime+t;
      g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(0.6,s+0.01);
      g.gain.exponentialRampToValueAtTime(0.001,s+0.18);
      o.start(s);o.stop(s+0.2);
    });
  }catch(e){}})();`

  const script = type === 'reminder' ? reminder : ding
  BrowserWindow.getAllWindows().forEach(w => {
    if (!w.isDestroyed()) w.webContents.executeJavaScript(script).catch(() => {})
  })
}

// ── Notification ──────────────────────────────────────────────────────────
function notify(task, isReminder) {
  if (!Notification.isSupported()) return
  const emoji = { low:'🟢', medium:'🟡', high:'🟠', critical:'🔴' }[task.priority] || '⏰'
  const title = isReminder ? `⏰ Reminder: ${task.title}` : `${emoji} Task Starting Now`
  const body  = isReminder
    ? `Starts in ${task.reminderMins} min · ${task.duration || 30} min session`
    : `${task.title} · ${task.duration || 30} min`
  try {
    const n = new Notification({
      title, body,
      icon: path.join(__dirname, '../../public/icon.png'),
      urgency: task.priority === 'critical' ? 'critical' : 'normal',
    })
    n.on('click', () => {
      const win = BrowserWindow.getAllWindows().find(w => !w.isDestroyed())
      if (win) { win.show(); win.focus() }
    })
    n.show()
  } catch (e) {
    console.error('[scheduler] notify error:', e.message)
  }
  playSound(isReminder ? 'reminder' : 'ding')
  if (!isReminder) broadcast('play-ding', null)
}

// ── Spawn next recurring occurrence ──────────────────────────────────────
function spawnNextOccurrence(task) {
  try {
    if (!task.repeatDays || task.repeatDays.length === 0) return
    const now      = new Date()
    const taskTime = new Date(task.time)
    const h        = taskTime.getHours()
    const m        = taskTime.getMinutes()
    const existing = db.getAllTasks()

    for (let offset = 1; offset <= 7; offset++) {
      const candidate = new Date(now)
      candidate.setDate(candidate.getDate() + offset)
      candidate.setHours(h, m, 0, 0)
      const dayName = DAY_NAMES[candidate.getDay()]
      if (task.repeatDays.includes(dayName)) {
        const isoTime = candidate.toISOString()
        const alreadyExists = existing.some(t =>
          t.title === task.title && t.time.slice(0, 16) === isoTime.slice(0, 16)
        )
        if (!alreadyExists) {
          db.createTask({
            ...task,
            id:        uuidv4(),
            time:      isoTime,
            completed: false,
            notified:  false,
            timeSpent: 0,
          })
          broadcast('sync:tasks-updated', db.getAllTasks())
        }
        return
      }
    }
  } catch (e) {
    console.error('[scheduler] spawnNextOccurrence error:', e.message)
  }
}

// ── Reminders + task-start notifications ─────────────────────────────────
function checkNotificationsAndReminders() {
  try {
    const tasks = db.getAllTasks()
    const now   = new Date()

    tasks.forEach(task => {
      if (task.completed) return
      const taskTime  = new Date(task.time)
      const msToStart = taskTime - now

      // Reminder (X mins before)
      if (task.reminderMins > 0 && !remindedTasks.has(task.id)) {
        const window_ = task.reminderMins * 60 * 1000
        if (msToStart > 0 && msToStart <= window_ && msToStart > window_ - 5000) {
          remindedTasks.add(task.id)
          notify(task, true)
          broadcast('task:reminder', {
            taskId:    task.id,
            title:     task.title,
            minsUntil: Math.round(msToStart / 60000),
            priority:  task.priority,
          })
        }
      }

      // Task start
      if (!task.notified) {
        const diff = Math.abs(now - taskTime)
        if (diff < 5000) {
          notify(task, false)
          db.markNotified(task.id)
          broadcast('sync:tasks-updated', db.getAllTasks())
        }
      }
    })
  } catch (e) {
    console.error('[scheduler] checkNotifications error:', e.message)
  }
}

// ── Current / next task sync ──────────────────────────────────────────────
function updateCurrentAndNext() {
  try {
    const tasks   = db.getAllTasks()
    const now     = new Date()
    const pending = tasks
      .filter(t => !t.completed)
      .map(t => ({ ...t, _date: new Date(t.time) }))
      .sort((a, b) => a._date - b._date)

    const current = pending.find(t => {
      const diff = now - t._date
      return diff >= 0 && diff < (t.duration || 30) * 60 * 1000
    }) || null
    const next = pending.find(t => new Date(t.time) > now) || null

    if (JSON.stringify(currentTask?.id) !== JSON.stringify(current?.id)) {
      currentTask = current
      broadcast('sync:current-task', currentTask)
    }
    if (JSON.stringify(nextTask?.id) !== JSON.stringify(next?.id)) {
      nextTask = next
      broadcast('sync:next-task', nextTask)
    }
  } catch (e) {
    console.error('[scheduler] updateCurrentAndNext error:', e.message)
  }
}

// ── Recurring spawn check ─────────────────────────────────────────────────
function checkRecurringSpawn() {
  try {
    const tasks = db.getAllTasks()
    const now   = new Date()
    tasks.forEach(task => {
      if (!task.repeatDays || task.repeatDays.length === 0) return
      if (!task.notified) return
      const endTime = new Date(new Date(task.time).getTime() + (task.duration || 30) * 60 * 1000)
      if (now > endTime) spawnNextOccurrence(task)
    })
  } catch (e) {
    console.error('[scheduler] checkRecurringSpawn error:', e.message)
  }
}

// ── Missed tasks ──────────────────────────────────────────────────────────
let _lastMissedCheck = null
function checkMissedTasks() {
  try {
    const today = new Date().toISOString().split('T')[0]
    if (_lastMissedCheck === today) return
    _lastMissedCheck = today
    const tasks = db.getAllTasks()
    const now   = new Date()
    let missed  = 0
    tasks.forEach(t => {
      const age     = (now - new Date(t.time)) / (1000 * 60 * 60)
      const taskDay = new Date(t.time).toISOString().split('T')[0]
      if (!t.completed && age > 1 && age < 24 && taskDay === today) missed++
    })
    if (missed > 0) db.logAnalytics({ date: today, missed, completed: 0, focus_time: 0 })
  } catch (e) {
    console.error('[scheduler] checkMissedTasks error:', e.message)
  }
}

// ── Focus / Time tracking ─────────────────────────────────────────────────
function startFocus(taskId) {
  focusStartTime = Date.now()
  focusTaskId_   = taskId
  broadcast('focus:started', { taskId, startTime: focusStartTime })
}

function stopFocus(taskId, markDone) {
  try {
    if (!focusStartTime) return
    const secs  = Math.floor((Date.now() - focusStartTime) / 1000)
    const today = new Date().toISOString().split('T')[0]
    db.logAnalytics({ date: today, focus_time: secs, completed: markDone ? 1 : 0, missed: 0 })
    if (taskId) db.addTimeSpent(taskId, secs)
    broadcast('focus:stopped', { taskId, focusSeconds: secs })
    broadcast('sync:tasks-updated', db.getAllTasks())
  } catch (e) {
    console.error('[scheduler] stopFocus error:', e.message)
  } finally {
    focusStartTime = null
    focusTaskId_   = null
  }
}

// ── Start / Stop ──────────────────────────────────────────────────────────
function startScheduler() {
  if (schedulerInterval) return
  schedulerInterval = setInterval(() => {
    checkNotificationsAndReminders()
    updateCurrentAndNext()
  }, 1000)
  setInterval(checkMissedTasks,    5 * 60 * 1000)
  setInterval(checkRecurringSpawn, 60 * 1000)
}

function stopScheduler() {
  if (schedulerInterval) {
    clearInterval(schedulerInterval)
    schedulerInterval = null
  }
}

module.exports = { startScheduler, stopScheduler, startFocus, stopFocus }
