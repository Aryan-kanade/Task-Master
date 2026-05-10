const { app, BrowserWindow, ipcMain, nativeTheme, globalShortcut } = require('electron')
const path = require('path')
const fs   = require('fs')
const db   = require('./db')
const ai   = require('./ai')
const { startScheduler, stopScheduler, startFocus, stopFocus } = require('./scheduler')

const isDev = process.env.NODE_ENV === 'development'

let dashboardWin = null
let quickCapWin  = null

function iconPath() {
  const p = path.join(__dirname, '../../public/icon.png')
  return fs.existsSync(p) ? p : undefined
}

// ── Window creators ────────────────────────────────────────────────────────
function createDashboard() {
  dashboardWin = new BrowserWindow({
    width: 1400, height: 900, minWidth: 1000, minHeight: 700,
    backgroundColor: '#faf8f4',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    icon: iconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // webSecurity enabled (removed false) — fixes security hole
      // Local file loads use loadFile so no CORS issues
    },
  })
  if (isDev) dashboardWin.loadURL('http://localhost:5173')
  else dashboardWin.loadFile(path.join(__dirname, '../../dist/index.html'))
  dashboardWin.on('closed', () => { dashboardWin = null })

  // Update title when focused
  dashboardWin.on('focus', () => {
    if (dashboardWin && !dashboardWin.isDestroyed())
      dashboardWin.setTitle('TaskMaster')
  })
}

function createQuickCapture() {
  if (quickCapWin && !quickCapWin.isDestroyed()) { quickCapWin.focus(); return }
  const { screen } = require('electron')
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  quickCapWin = new BrowserWindow({
    width: 360, height: 280,
    x: Math.floor((width - 360) / 2),
    y: Math.floor(height * 0.22),
    frame: false, alwaysOnTop: true, skipTaskbar: true,
    resizable: false, transparent: true, hasShadow: true,
    icon: iconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false,
    },
  })
  if (isDev) quickCapWin.loadURL('http://localhost:5173/quickcapture.html')
  else quickCapWin.loadFile(path.join(__dirname, '../../dist/quickcapture.html'))
  quickCapWin.on('closed', () => { quickCapWin = null })
  quickCapWin.once('ready-to-show', () => quickCapWin.show())
}

// ── Broadcast ──────────────────────────────────────────────────────────────
function broadcastTasksUpdated() {
  const tasks = db.getAllTasks()
  BrowserWindow.getAllWindows().forEach(w => {
    if (!w.isDestroyed()) w.webContents.send('sync:tasks-updated', tasks)
  })
  // Update window title with active task count
  const active = tasks.filter(t => !t.completed).length
  if (dashboardWin && !dashboardWin.isDestroyed()) {
    dashboardWin.setTitle(active > 0 ? `TaskMaster — ${active} task${active>1?'s':''} pending` : 'TaskMaster')
  }
}

// ── IPC ────────────────────────────────────────────────────────────────────
function setupIPC() {
  ipcMain.handle('tasks:get-all', () => db.getAllTasks())

  ipcMain.handle('tasks:create', (_, t) => {
    const r = db.createTask(t)
    broadcastTasksUpdated()
    return r
  })

  ipcMain.handle('tasks:update', (_, t) => {
    const r = db.updateTask(t)
    if (t.completed) {
      db.logAnalytics({
        date: new Date().toISOString().split('T')[0],
        completed: 1, missed: 0, focus_time: 0,
      })
    }
    broadcastTasksUpdated()
    return r
  })

  ipcMain.handle('tasks:delete', (_, id) => {
    try {
      db.deleteTask(id)
    } catch(e) {
      console.error('[main] deleteTask error:', e.message)
      return false
    }
    broadcastTasksUpdated()
    return true
  })

  ipcMain.handle('analytics:get', (_, d) => db.getAnalytics(d || 7))
  ipcMain.handle('analytics:log', (_, d) => db.logAnalytics(d))

  // Calendar notes — persist to DB
  ipcMain.handle('notes:get-all', () => db.getAllNotes())
  ipcMain.handle('notes:save',    (_, { date, text }) => { db.saveNote(date, text); return true })
  ipcMain.handle('notes:delete',  (_, date) => { db.deleteNote(date); return true })

  // AI
  ipcMain.handle('ai:schedule',   async (_, t) => { try { return await ai.autoSchedule(t)   } catch(e) { return { error: e.message } } })
  ipcMain.handle('ai:analyze',    async ()     => { try { return await ai.analyzeDay(db.getAllTasks(), db.getAnalytics(7)) } catch(e) { return { error: e.message } } })
  ipcMain.handle('ai:reschedule', async (_, t) => { try { return await ai.rescheduleTask(t) } catch(e) { return { error: e.message } } })
  ipcMain.handle('ai:get-providers', () => ai.getProviderList())
  ipcMain.handle('ai:get-current',   () => ai.getCurrentProvider())
  ipcMain.handle('ai:has-key',       () => !!ai.getKey())
  ipcMain.handle('ai:save-provider', async (_, { provider, key, model }) => {
    const result = await ai.testKey(provider, key.replace(/\s/g, ''), model)
    if (!result.ok) return { ok: false, msg: result.msg }
    ai.saveProvider(provider, key, model)
    return { ok: true, ...ai.getCurrentProvider() }
  })
  ipcMain.handle('ai:delete-key', () => { ai.deleteProvider(); return true })

  // Focus
  ipcMain.on('focus:start', (_, id) => startFocus(id))
  ipcMain.on('focus:stop',  (_, data) => {
    const id       = typeof data === 'object' ? data?.id       : data
    const markDone = typeof data === 'object' ? !!data?.markDone : false
    stopFocus(id, markDone)
  })

  // Windows
  ipcMain.on('window:open-dashboard',  () => { if (!dashboardWin) createDashboard(); else dashboardWin.focus() })
  ipcMain.on('quick-capture:open',     () => createQuickCapture())
  ipcMain.on('quick-capture:close',    () => { quickCapWin?.close() })

  // Distraction blocker notification
  ipcMain.handle('blocker:set-sites', (_, sites) => {
    const { Notification } = require('electron')
    if (sites.length > 0 && Notification.isSupported()) {
      new Notification({
        title: '🚫 Focus Mode — Distractions Blocked',
        body: `Blocking: ${sites.slice(0, 3).join(', ')}${sites.length > 3 ? ' +more' : ''}`,
        icon: iconPath(),
      }).show()
    }
    return true
  })

  // Blocked sites persistence
  ipcMain.handle('settings:get', (_, key) => db.getSetting(key, ''))
  ipcMain.handle('settings:set', (_, { key, value }) => { db.saveSetting(key, value); return true })
  ipcMain.handle('app:clear-data',      () => db.clearAllData({ keepKey: true }))
  ipcMain.handle('app:clear-data-full',  () => db.clearAllData({ keepKey: false }))

  // Break reminder
  ipcMain.on('break:notify', () => {
    const { Notification } = require('electron')
    if (Notification.isSupported()) {
      new Notification({
        title: '⏸ Break Time!',
        body: "You've been working hard. Step away for a few minutes.",
        icon: iconPath(),
      }).show()
    }
  })

  // Cat easter egg
}

// ── App lifecycle ──────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  nativeTheme.themeSource = 'light'
  await db.initDB()

  // Microphone / media permissions for voice input
  const { session } = require('electron')
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => {
    cb(['media', 'microphone', 'audioCapture'].includes(permission))
  })
  session.defaultSession.setPermissionCheckHandler((wc, permission) => {
    return ['media', 'microphone', 'audioCapture'].includes(permission)
  })

  setupIPC()
  createDashboard()
  startScheduler()

  // Global shortcut: Ctrl+Shift+Space → quick capture
  globalShortcut.register('CommandOrControl+Shift+Space', createQuickCapture)
})

app.on('will-quit',         () => globalShortcut.unregisterAll())
app.on('window-all-closed', () => { if (process.platform !== 'darwin') { stopScheduler(); app.quit() } })
app.on('activate',          () => { if (BrowserWindow.getAllWindows().length === 0) createDashboard() })
