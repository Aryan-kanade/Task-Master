const path = require('path')
const fs   = require('fs')
const { app } = require('electron')

let db = null

async function initDB(force = false) {
  if (db && !force) return db
  db = null  // reset on force reinit
  const initSqlJs = require('sql.js')
  const SQL = await initSqlJs({
    locateFile: f => path.join(__dirname, '../../node_modules/sql.js/dist/', f),
  })
  const dbPath = path.join(app.getPath('userData'), 'taskmaster.db')
  db = fs.existsSync(dbPath)
    ? new SQL.Database(fs.readFileSync(dbPath))
    : new SQL.Database()

  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id            TEXT PRIMARY KEY,
      title         TEXT NOT NULL,
      time          TEXT NOT NULL,
      completed     INTEGER DEFAULT 0,
      notified      INTEGER DEFAULT 0,
      priority      TEXT DEFAULT 'medium',
      duration      INTEGER DEFAULT 30,
      repeat_days   TEXT DEFAULT '',
      notes         TEXT DEFAULT '',
      reminder_mins INTEGER DEFAULT 0,
      depends_on    TEXT DEFAULT '',
      time_spent    INTEGER DEFAULT 0,
      cover_image   TEXT DEFAULT NULL,
      created_at    TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS analytics (
      date       TEXT PRIMARY KEY,
      completed  INTEGER DEFAULT 0,
      missed     INTEGER DEFAULT 0,
      focus_time INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS day_notes (
      date TEXT PRIMARY KEY,
      text TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `)

  // Safe migrations for existing DBs
  const migrations = [
    "ALTER TABLE tasks ADD COLUMN duration      INTEGER DEFAULT 30",
    "ALTER TABLE tasks ADD COLUMN repeat_days   TEXT    DEFAULT ''",
    "ALTER TABLE tasks ADD COLUMN notes         TEXT    DEFAULT ''",
    "ALTER TABLE tasks ADD COLUMN reminder_mins INTEGER DEFAULT 0",
    "ALTER TABLE tasks ADD COLUMN depends_on    TEXT    DEFAULT ''",
    "ALTER TABLE tasks ADD COLUMN time_spent    INTEGER DEFAULT 0",
    "ALTER TABLE tasks ADD COLUMN cover_image   TEXT    DEFAULT NULL",
  ]
  migrations.forEach(sql => { try { db.run(sql) } catch (_) {} })
  save()
  return db
}

function save() {
  if (!db) return
  try {
    fs.writeFileSync(
      path.join(app.getPath('userData'), 'taskmaster.db'),
      Buffer.from(db.export())
    )
  } catch (e) {
    console.error('[db] save error:', e.message)
  }
}

function rows(stmt, params) {
  if (params) stmt.bind(params)
  const r = []
  while (stmt.step()) r.push(stmt.getAsObject())
  stmt.free()
  return r
}

function first(stmt, params) {
  if (params) stmt.bind(params)
  const r = stmt.step() ? stmt.getAsObject() : null
  stmt.free()
  return r
}

function normalize(t) {
  if (!t) return t
  return {
    ...t,
    completed:    t.completed    === 1 || t.completed    === true,
    notified:     t.notified     === 1 || t.notified     === true,
    duration:     t.duration     || 30,
    repeatDays:   t.repeat_days  ? t.repeat_days.split(',').filter(Boolean)  : [],
    notes:        t.notes        || '',
    reminderMins: t.reminder_mins || 0,
    dependsOn:    t.depends_on   ? t.depends_on.split(',').filter(Boolean)   : [],
    timeSpent:    t.time_spent   || 0,
    cover_image:  t.cover_image  || null,
  }
}

// ── Tasks ──────────────────────────────────────────────────────────────────
function getAllTasks() {
  if (!db) return []
  return rows(db.prepare('SELECT * FROM tasks ORDER BY time ASC')).map(normalize)
}

function createTask(t) {
  db.run(
    `INSERT OR REPLACE INTO tasks
       (id,title,time,completed,notified,priority,duration,
        repeat_days,notes,reminder_mins,depends_on,time_spent,cover_image)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [ t.id, t.title, t.time,
      t.completed ? 1 : 0, t.notified ? 1 : 0,
      t.priority || 'medium', t.duration || 30,
      Array.isArray(t.repeatDays) ? t.repeatDays.join(',') : '',
      t.notes || '',
      t.reminderMins || 0,
      Array.isArray(t.dependsOn)  ? t.dependsOn.join(',')  : '',
      t.timeSpent || 0,
      t.cover_image || null,
    ]
  )
  save()
  return normalize(first(db.prepare('SELECT * FROM tasks WHERE id=?'), [t.id]))
}

function updateTask(t) {
  db.run(
    `UPDATE tasks SET
       title=?,time=?,completed=?,notified=?,priority=?,duration=?,
       repeat_days=?,notes=?,reminder_mins=?,depends_on=?,time_spent=?,cover_image=?
     WHERE id=?`,
    [ t.title, t.time,
      t.completed ? 1 : 0, t.notified ? 1 : 0,
      t.priority || 'medium', t.duration || 30,
      Array.isArray(t.repeatDays) ? t.repeatDays.join(',') : '',
      t.notes || '',
      t.reminderMins || 0,
      Array.isArray(t.dependsOn)  ? t.dependsOn.join(',')  : '',
      t.timeSpent || 0,
      t.cover_image || null,
      t.id,
    ]
  )
  save()
  return normalize(first(db.prepare('SELECT * FROM tasks WHERE id=?'), [t.id]))
}

function deleteTask(id)    { db.run('DELETE FROM tasks WHERE id=?', [id]); save() }
function markNotified(id)  { db.run('UPDATE tasks SET notified=1 WHERE id=?', [id]); save() }
function addTimeSpent(id, secs) {
  db.run('UPDATE tasks SET time_spent = time_spent + ? WHERE id=?', [secs, id])
  save()
}

// ── Analytics ──────────────────────────────────────────────────────────────
function getAnalytics(days = 7) {
  if (!db) return []
  return rows(db.prepare('SELECT * FROM analytics ORDER BY date DESC LIMIT ?'), [days])
}

function logAnalytics({ date, completed, missed, focus_time }) {
  db.run(
    `INSERT INTO analytics (date,completed,missed,focus_time) VALUES (?,?,?,?)
     ON CONFLICT(date) DO UPDATE SET
       completed  = completed  + excluded.completed,
       missed     = missed     + excluded.missed,
       focus_time = focus_time + excluded.focus_time`,
    [date, completed || 0, missed || 0, focus_time || 0]
  )
  save()
}

// ── Day Notes (persisted) ──────────────────────────────────────────────────
function getAllNotes() {
  if (!db) return {}
  const r = rows(db.prepare('SELECT date, text FROM day_notes'))
  const map = {}
  r.forEach(n => { map[n.date] = n.text })
  return map
}

function saveNote(date, text) {
  if (!text || !text.trim()) {
    db.run('DELETE FROM day_notes WHERE date=?', [date])
  } else {
    db.run(
      `INSERT INTO day_notes (date,text,updated_at) VALUES (?,?,datetime('now'))
       ON CONFLICT(date) DO UPDATE SET text=excluded.text, updated_at=excluded.updated_at`,
      [date, text.trim()]
    )
  }
  save()
}

function deleteNote(date) {
  db.run('DELETE FROM day_notes WHERE date=?', [date])
  save()
}

function getSetting(key, defaultVal='') {
  if (!db) return defaultVal
  try {
    const r = first(db.prepare('SELECT value FROM settings WHERE key=?'), [key])
    return r ? r.value : defaultVal
  } catch { return defaultVal }
}

function saveSetting(key, value) {
  db.run(
    `INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
    [key, value]
  )
  save()
}

function clearAllData({ keepKey = false } = {}) {
  if (!db) return { ok: false }
  try {
    db.run('DELETE FROM tasks')
    db.run('DELETE FROM analytics')
    db.run('DELETE FROM day_notes')
    if (keepKey) {
      db.run("DELETE FROM settings WHERE key NOT LIKE 'ai_%' AND key NOT LIKE 'provider_%'")
    } else {
      db.run('DELETE FROM settings')
    }
    save()
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e.message }
  }
}

module.exports = {
  initDB, getAllTasks, createTask, updateTask, deleteTask,
  markNotified, addTimeSpent, getAnalytics, logAnalytics,
  getAllNotes, saveNote, deleteNote,
  getSetting, saveSetting, clearAllData,
}
