import { playDing } from '../utils/sound'
import { useState, useEffect, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { AnimatePresence, motion } from 'framer-motion'
import { Scene3D } from './3d/Scene3D'
import { Background3D } from './3d/Background3D'
import { TaskModal } from './TaskModal'
import { TaskSidebar } from './TaskSidebar'
import { AIPanel } from './AIPanel'
import { FocusOverlay } from './FocusOverlay'
import { Moodboard } from './Moodboard'
import { CommandPalette } from './CommandPalette'
import { BreakReminder } from './BreakReminder'
import { DistractionBlocker } from './DistractionBlocker'
import { Calendar } from './Calendar'
import {
  fetchTasks, createTask, setTasks, setCurrentTask, setNextTask,
  startFocusMode, stopFocusMode, deleteTask, toggleComplete,
} from '../store/tasksSlice'
import { fetchAnalytics } from '../store/analyticsSlice'
import { toggleTheme } from '../store/themeSlice'

// ── Reminder Toast ─────────────────────────────────────────────────────────
function ReminderToast({ reminders, onDismiss }) {
  if (!reminders.length) return null
  return (
    <div style={{ position:'fixed', top:16, right:16, zIndex:999,
      display:'flex', flexDirection:'column', gap:8, maxWidth:320, pointerEvents:'none' }}>
      <AnimatePresence>
        {reminders.map(r => (
          <motion.div key={r.taskId}
            initial={{ opacity:0, x:60, scale:0.9 }}
            animate={{ opacity:1, x:0,  scale:1   }}
            exit={{    opacity:0, x:60, scale:0.9 }}
            transition={{ type:'spring', damping:22, stiffness:300 }}
            style={{ pointerEvents:'all', padding:'14px 16px', borderRadius:16,
              background:'var(--bg-0)', border:'1.5px solid rgba(139,111,71,0.25)',
              boxShadow:'0 8px 32px rgba(0,0,0,0.18)',
              display:'flex', gap:12, alignItems:'flex-start' }}>
            <span style={{ fontSize:22, flexShrink:0 }}>🔔</span>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:13, fontWeight:700, color:'var(--text-1)', marginBottom:3 }}>{r.title}</div>
              <div style={{ fontSize:11, color:'var(--accent)', fontWeight:600 }}>Starting in {r.minsUntil} min</div>
            </div>
            <button onClick={() => onDismiss(r.taskId)} style={{ background:'none', border:'none',
              cursor:'pointer', color:'var(--text-3)', fontSize:14, flexShrink:0, padding:2 }}>✕</button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

// ── Undo Toast ─────────────────────────────────────────────────────────────
function UndoToast({ task, onUndo, onDismiss }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 5000)
    return () => clearTimeout(t)
  }, [task])
  if (!task) return null
  return (
    <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:20 }}
      style={{ position:'fixed', bottom:44, left:'50%', transform:'translateX(-50%)',
        zIndex:998, background:'var(--bg-0)', border:'1px solid var(--border)',
        borderRadius:100, padding:'10px 18px', display:'flex', alignItems:'center',
        gap:12, boxShadow:'0 4px 20px rgba(0,0,0,0.15)', pointerEvents:'all' }}>
      <span style={{ fontSize:12, color:'var(--text-2)' }}>
        🗑 <strong>"{task.title}"</strong> deleted
      </span>
      <button onClick={onUndo} style={{ fontSize:12, fontWeight:700, color:'var(--accent)',
        background:'var(--accent-light)', border:'none', cursor:'pointer',
        padding:'4px 12px', borderRadius:100 }}>Undo</button>
      <button onClick={onDismiss} style={{ background:'none', border:'none',
        cursor:'pointer', color:'var(--text-3)', fontSize:13 }}>✕</button>
    </motion.div>
  )
}

// ── App ────────────────────────────────────────────────────────────────────
let _fortuneShownDate = null

export function App() {
  const dispatch  = useDispatch()
  const { items: tasks, focusMode, focusTaskId } = useSelector(s => s.tasks)
  const { data: analyticsData } = useSelector(s => s.analytics)
  const theme = useSelector(s => s.theme?.mode || 'light')

  const [selectedTask,  setSelectedTask]  = useState(null)
  const [showModal,     setShowModal]     = useState(false)
  const [editTask,      setEditTask]      = useState(null)
  const [showAI,        setShowAI]        = useState(false)
  const [showAnalytics, setShowAnalytics] = useState(false)
  const [showMoodboard, setShowMoodboard] = useState(false)
  const [showPalette,   setShowPalette]   = useState(false)
  const [showBlocker,   setShowBlocker]   = useState(false)
  const [showCalendar,  setShowCalendar]  = useState(false)
  const [filter,        setFilter]        = useState('all')
  const [reminders,     setReminders]     = useState([])
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const [deletedTask,   setDeletedTask]   = useState(null) // for undo

  // Clear all app data
  async function handleClearData() {
    const res = await window.api?.clearAllDataFull?.()
    if (res?.ok) {
      dispatch(fetchTasks())
      dispatch(fetchAnalytics(7))
      setShowClearConfirm(false)
    }
  }

  // Seed analytics from completed tasks (so chart shows data even without focus sessions)
  function seedAnalyticsFromTasks() {
    window.api?.getTasks?.().then(tasks => {
      if (!tasks || !tasks.length) return
      const byDay = {}
      tasks.forEach(t => {
        if (!t.completed) return
        const day = new Date(t.time).toISOString().split('T')[0]
        byDay[day] = (byDay[day] || 0) + 1
      })
      // Log any days that have completed tasks but may lack analytics rows
      Object.entries(byDay).forEach(([date, count]) => {
        window.api?.logAnalytics?.({ date, completed: 0, missed: 0, focus_time: 0 })
          .catch(() => {})
      })
      // Refresh analytics after seeding
      setTimeout(() => dispatch(fetchAnalytics(7)), 500)
    }).catch(() => {})
  }

  // Daily fortune — once per session
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0]
    if (_fortuneShownDate !== today) {
      _fortuneShownDate = today
      setTimeout(() => setShowFortune(true), 1200)
    }
  }, [])

  // IPC listeners — NO polling (fixed broadcast, don't need it)
  useEffect(() => {
    dispatch(fetchTasks())
    dispatch(fetchAnalytics(7))
    // Seed today's analytics from completed tasks on load
    seedAnalyticsFromTasks()
    const u1 = window.api?.onTasksUpdated(t => dispatch(setTasks(t)))
    const u2 = window.api?.onCurrentTask(t  => { dispatch(setCurrentTask(t)); if (t) playDing() })
    const u3 = window.api?.onNextTask(t     => dispatch(setNextTask(t)))
    const u4 = window.api?.onPlayDing(()    => playDing())
    const u5 = window.api?.onReminder?.(data => {
      setReminders(p => [...p.filter(r => r.taskId !== data.taskId), data])
      setTimeout(() => setReminders(p => p.filter(r => r.taskId !== data.taskId)), 12000)
    })
    return () => { u1?.(); u2?.(); u3?.(); u4?.(); u5?.() }
  }, [])

  // Stop focus mode if focused task gets completed from sidebar
  useEffect(() => {
    if (!focusMode || !focusTaskId) return
    const focusedTask = tasks.find(t => t.id === focusTaskId)
    if (focusedTask?.completed) {
      window.api?.stopFocus(focusTaskId, true)
      dispatch(stopFocusMode())
    }
  }, [tasks, focusMode, focusTaskId])

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e) {
      const typing = ['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)
      if ((e.ctrlKey||e.metaKey) && e.key==='k') { e.preventDefault(); setShowPalette(p=>!p); return }
      if ((e.ctrlKey||e.metaKey) && e.key==='n') { e.preventDefault(); handleNewTask(); return }
      if ((e.ctrlKey||e.metaKey) && e.shiftKey && e.key===' ') { e.preventDefault(); window.api?.openQuickCapture?.(); return }
      if ((e.ctrlKey||e.metaKey) && e.key==='a') { e.preventDefault(); setShowAI(p=>!p); return }
      if ((e.ctrlKey||e.metaKey) && e.key==='b') { e.preventDefault(); setShowBlocker(p=>!p); return }
      if ((e.ctrlKey||e.metaKey) && e.key==='l') { e.preventDefault(); setShowAnalytics(p=>!p); return }
      // Undo delete
      if ((e.ctrlKey||e.metaKey) && e.key==='z' && deletedTask) { e.preventDefault(); handleUndoDelete(); return }
      if (e.key==='Escape') {
        if (showPalette)   { setShowPalette(false);   return }
        if (showModal)     { setShowModal(false); setEditTask(null); return }
        if (showAI)        { setShowAI(false);         return }
        if (showBlocker)   { setShowBlocker(false);    return }
        if (showCalendar)  { setShowCalendar(false);   return }
        if (showMoodboard) { setShowMoodboard(false);  return }
        setSelectedTask(null); return
      }
      if (typing) return
      if ((e.key==='Delete'||e.key==='Backspace') && selectedTask) {
        e.preventDefault(); handleDeleteTask(selectedTask); return
      }
      if (e.key==='e' && selectedTask) { handleEditTask(selectedTask); return }
      if (e.key==='f' && selectedTask) { handleFocus(selectedTask); return }
      if (e.key===' ' && selectedTask) { e.preventDefault(); dispatch(toggleComplete(selectedTask)); return }
      if (e.key==='1') { setFilter('today');     return }
      if (e.key==='2') { setFilter('active');    return }
      if (e.key==='3') { setFilter('all');       return }
      if (e.key==='4') { setFilter('completed'); return }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedTask, showPalette, showModal, showAI, showMoodboard,
      showBlocker, showCalendar, deletedTask])

  function handleNewTask()      { setEditTask(null); setShowModal(true) }
  function handleEditTask(task) { setEditTask(task); setShowModal(true) }
  function handleFocus(task)    { dispatch(startFocusMode(task.id)); window.api?.startFocus(task.id) }
  function handleSelect(task)   { setSelectedTask(t => t?.id === task?.id ? null : task) }
  function dismissReminder(id)  { setReminders(p => p.filter(r => r.taskId !== id)) }

  // Delete with undo
  async function handleDeleteTask(task) {
    if (!task?.id) return
    setDeletedTask(task)
    setSelectedTask(null)
    await dispatch(deleteTask(task.id))
    dispatch(fetchTasks())   // confirm deletion from DB
  }

  async function handleUndoDelete() {
    if (!deletedTask) return
    const task = { ...deletedTask, id: deletedTask.id }
    setDeletedTask(null)
    await dispatch(createTask(task))
    dispatch(fetchTasks())
  }

  const completedCount   = tasks.filter(t => t.completed).length
  const progressPct      = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0
  const selectedTaskLive = selectedTask ? tasks.find(t => t.id === selectedTask.id) || selectedTask : null

  return (
    <div className="app">
      <ReminderToast reminders={reminders} onDismiss={dismissReminder}/>
      <AnimatePresence>
        {deletedTask && (
          <UndoToast
            task={deletedTask}
            onUndo={handleUndoDelete}
            onDismiss={() => setDeletedTask(null)}
          />
        )}
      </AnimatePresence>

      <header className="header">
        <div className="header-left">
          <h1 className="logo">
            <span style={{ fontStyle:'italic' }}>Task</span>
            <span style={{ fontWeight:400, color:'var(--text-2)' }}>master</span>
          </h1>
          <div style={{ position:'relative' }}>
            <div className="progress-bar">
              <motion.div className="progress-fill"
                animate={{ width:`${progressPct}%` }} transition={{ duration:0.5 }}/>
            </div>
            <span className="progress-text">{completedCount}/{tasks.length} done</span>
          </div>
        </div>

        <nav className="header-nav">
          <button className="nav-btn" onClick={() => setShowPalette(true)}
            style={{ gap:5, display:'flex', alignItems:'center' }}>
            <span style={{ fontSize:11, opacity:0.6 }}>⌘</span>
            Search
            <kbd style={{ fontSize:9, padding:'1px 4px', borderRadius:4,
              background:'var(--bg-3)', border:'1px solid var(--border)',
              color:'var(--text-3)', marginLeft:1 }}>K</kbd>
          </button>
          <button className={`nav-btn ${showMoodboard ?'active':''}`} onClick={() => setShowMoodboard(s=>!s)}>📌 Board</button>
          <button className={`nav-btn ${showAnalytics ?'active':''}`} onClick={() => setShowAnalytics(s=>!s)}>📊 Analytics</button>
          <button className={`nav-btn ${showCalendar  ?'active':''}`} onClick={() => setShowCalendar(s=>!s)}>📅 Calendar</button>
          <button className={`nav-btn ${showAI        ?'active':''}`} onClick={() => setShowAI(s=>!s)}>🤖 AI</button>
          <button className="nav-btn" onClick={() => setShowBlocker(true)}>🚫 Block</button>
          <BreakReminder/>
          <button className="nav-btn" onClick={() => dispatch(toggleTheme())}>
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <button className="nav-btn" onClick={()=>setShowClearConfirm(true)}
            title="Clear all data" style={{color:'var(--red)',opacity:0.7}}>🗑</button>
          <button className="nav-btn new-task" onClick={handleNewTask}>+ New Task</button>
          {selectedTaskLive && (
            <button className="nav-btn focus" onClick={() => handleFocus(selectedTaskLive)}>▶ Focus</button>
          )}
        </nav>
      </header>

      <div className="main-layout" style={{ position:'relative', overflow:'hidden' }}>
        <TaskSidebar
          onEdit={handleEditTask}
          onDelete={handleDeleteTask}
          selectedId={selectedTaskLive?.id}
          onSelect={handleSelect}
          filter={filter}
          setFilter={setFilter}
        />
        <div className="canvas-area">
          <div style={{ position:'relative', width:'100%', height:'100%' }}>
            <div style={{ position:'absolute', inset:0 }}><Background3D/></div>
            {(tasks.length > 0 || showAnalytics) && (
              <div style={{ position:'absolute', inset:0, pointerEvents:'none' }}>
                <Scene3D selectedId={selectedTaskLive?.id} onSelect={handleSelect}
                  showAnalytics={showAnalytics} analyticsData={analyticsData}/>
              </div>
            )}
          </div>
        </div>

        {/* Calendar slide-over */}
        <AnimatePresence>
          {showCalendar && (
            <motion.div
              initial={{ x:'100%' }} animate={{ x:0 }} exit={{ x:'100%' }}
              transition={{ type:'spring', damping:28, stiffness:280 }}
              style={{ position:'absolute', top:0, right:0, bottom:0,
                width:'100%', zIndex:40, background:'var(--bg-0)',
                borderLeft:'1px solid var(--border)',
                boxShadow:'-8px 0 32px rgba(0,0,0,0.12)' }}>
              <Calendar
                onClose={() => setShowCalendar(false)}
                onAddTask={date => {
                  const d = new Date(date); d.setHours(9,0,0,0)
                  setEditTask({ time: d.toISOString() })
                  setShowCalendar(false); setShowModal(true)
                }}
                onEditTask={task => {
                  setEditTask(task); setShowCalendar(false); setShowModal(true)
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Selected task detail bar — above shortcuts bar */}
      <AnimatePresence>
        {selectedTaskLive && !showModal && (
          <motion.div initial={{ y:60, opacity:0 }} animate={{ y:0, opacity:1 }} exit={{ y:60, opacity:0 }}
            className="task-detail-bar">
            <span className="detail-title">{selectedTaskLive.title}</span>
            {selectedTaskLive.notes && (
              <span className="detail-notes" title={selectedTaskLive.notes}>
                {selectedTaskLive.notes.slice(0,50)}{selectedTaskLive.notes.length>50?'…':''}
              </span>
            )}
            <span className="detail-time">
              {new Date(selectedTaskLive.time).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})}
            </span>
            <span style={{ fontSize:12, color:'var(--accent)', background:'var(--accent-light)',
              padding:'2px 8px', borderRadius:100 }}>
              {selectedTaskLive.duration||30}m
            </span>
            {selectedTaskLive.repeatDays?.length > 0 && (
              <span style={{ fontSize:11, color:'var(--accent)', background:'var(--accent-light)',
                padding:'2px 8px', borderRadius:100 }}>
                🔁 {selectedTaskLive.repeatDays.join(',')}
              </span>
            )}
            {selectedTaskLive.timeSpent > 0 && (
              <span style={{ fontSize:11, color:'var(--text-3)', background:'var(--bg-2)',
                padding:'2px 8px', borderRadius:100, border:'1px solid var(--border)' }}>
                ⏱ {Math.floor(selectedTaskLive.timeSpent/60)}m tracked
              </span>
            )}
            <button className="detail-btn" onClick={() => handleFocus(selectedTaskLive)}>▶ Focus</button>
            <button className="detail-btn edit" onClick={() => handleEditTask(selectedTaskLive)}>✏️ Edit</button>
            <button className="detail-btn danger" onClick={() => handleDeleteTask(selectedTaskLive)}>🗑</button>
            <button className="detail-btn" onClick={() => setSelectedTask(null)}>✕</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clear data confirm dialog */}
      <AnimatePresence>
        {showClearConfirm && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
            style={{position:'fixed',inset:0,background:'rgba(44,36,22,0.5)',
              zIndex:200,display:'flex',alignItems:'center',justifyContent:'center'}}>
            <motion.div initial={{scale:0.9,y:10}} animate={{scale:1,y:0}}
              style={{background:'var(--bg-0)',borderRadius:20,padding:32,maxWidth:360,
                border:'1px solid var(--border)',boxShadow:'var(--shadow-lg)',textAlign:'center'}}>
              <div style={{fontSize:32,marginBottom:12}}>⚠️</div>
              <h3 style={{fontFamily:'var(--font-serif)',fontStyle:'italic',
                fontSize:18,color:'var(--text-1)',marginBottom:10}}>Clear All Data?</h3>
              <p style={{fontSize:13,color:'var(--text-2)',lineHeight:1.6,marginBottom:24}}>
                This will permanently delete all tasks, notes, and analytics.<br/>
                Your AI key will be kept.
              </p>
              <div style={{display:'flex',gap:10,justifyContent:'center'}}>
                <button onClick={()=>setShowClearConfirm(false)}
                  style={{padding:'9px 22px',borderRadius:100,fontSize:13,fontWeight:600,
                    background:'var(--bg-2)',border:'1px solid var(--border)',
                    color:'var(--text-2)',cursor:'pointer'}}>Cancel</button>
                <button onClick={handleClearData}
                  style={{padding:'9px 22px',borderRadius:100,fontSize:13,fontWeight:700,
                    background:'#b84040',border:'none',color:'#fff',cursor:'pointer'}}>
                  Yes, Clear All
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shortcuts bar */}
      {!focusMode && !showMoodboard && (
        <div className="shortcuts-bar">
          <span><kbd>Ctrl+K</kbd> Palette</span>
          <span><kbd>Ctrl+N</kbd> New</span>
          <span><kbd>Ctrl+A</kbd> AI</span>
          <span><kbd>Ctrl+B</kbd> Block</span>
          <span><kbd>Ctrl+L</kbd> Analytics</span>
          <span className="sep"/>
          <span><kbd>E</kbd> Edit</span>
          <span><kbd>Space</kbd> Complete</span>
          <span><kbd>Del</kbd> Delete</span>
          <span><kbd>Ctrl+Z</kbd> Undo</span>
          <span><kbd>F</kbd> Focus</span>
          <span><kbd>1–4</kbd> Tabs</span>
          <span><kbd>Esc</kbd> Close</span>
        </div>
      )}

      {/* All overlays */}
      <AnimatePresence>{showMoodboard && <Moodboard onClose={() => setShowMoodboard(false)}/>}</AnimatePresence>
      <AnimatePresence>{showModal    && <TaskModal task={editTask} onClose={() => { setShowModal(false); setEditTask(null) }}/>}</AnimatePresence>
      <AnimatePresence>{focusMode    && <FocusOverlay/>}</AnimatePresence>
      <AnimatePresence>
        {showPalette && (
          <CommandPalette onClose={() => setShowPalette(false)}
            onNewTask={handleNewTask} onEditTask={handleEditTask}
            onSetFilter={setFilter} onShowAI={() => setShowAI(true)}
            onShowAnalytics={() => setShowAnalytics(true)}/>
        )}
      </AnimatePresence>
      <AnimatePresence>{showBlocker  && <DistractionBlocker open={showBlocker} onClose={() => setShowBlocker(false)}/>}</AnimatePresence>
      <AnimatePresence>{showAI       && <AIPanel onClose={() => setShowAI(false)}/>}</AnimatePresence>
    </div>
  )
}
