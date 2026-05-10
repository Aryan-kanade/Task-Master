import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDispatch, useSelector } from 'react-redux'
import { Provider } from 'react-redux'
import { store } from '../store'
import { setCurrentTask, setNextTask, setTasks } from '../store/tasksSlice'
import { v4 as uuidv4 } from 'uuid'

const PRIORITY_COLORS = { low:'#5a8a5a', medium:'#c4a028', high:'#c47028', critical:'#b84040' }
const PRIORITIES = ['low','medium','high','critical']

function formatUntil(ms) {
  if (ms <= 0) return 'now'
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${String(s).padStart(2,'0')}s`
  return `${String(s).padStart(2,'0')}s`
}

function formatRemaining(ms) {
  if (ms <= 0) return '00:00'
  const m = Math.floor(ms / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
}

function getTaskState(task) {
  if (!task) return null
  const now = Date.now()
  const start = new Date(task.time).getTime()
  const dur = (task.duration || 30) * 60 * 1000
  const end = start + dur
  if (task.completed) return { phase: 'done' }
  if (now < start) return { phase: 'upcoming', msUntil: start - now }
  if (now >= start && now < end) return { phase: 'active', msRemaining: end - now, progress: Math.min(100, ((now-start)/dur)*100) }
  return { phase: 'overtime', msOver: now - end }
}

function localDatetimeNow() {
  const now = new Date()
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
  return now.toISOString().slice(0, 16)
}

function QuickAddForm({ onClose }) {
  const dispatch = useDispatch()
  const [title, setTitle] = useState('')
  const [time, setTime] = useState(localDatetimeNow())
  const [priority, setPriority] = useState('medium')
  const [duration, setDuration] = useState(30)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef()

  useEffect(() => { inputRef.current?.focus() }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!title.trim() || !time) return
    setSaving(true)
    const task = {
      id: uuidv4(),
      title: title.trim(),
      time: new Date(time).toISOString(),
      completed: false,
      notified: false,
      priority,
      duration: Number(duration),
    }
    await window.api?.createTask(task)
    const tasks = await window.api?.getTasks()
    if (tasks) dispatch(setTasks(tasks))
    setSaving(false)
    onClose()
  }

  return (
    <motion.form
      initial={{ opacity:0, y:-8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-8 }}
      onSubmit={handleSubmit}
      style={{ padding:'12px 14px 14px', borderTop:'1px solid rgba(180,155,110,0.2)' }}
    >
      <div style={{ fontSize:9, fontWeight:700, letterSpacing:2, color:'#9e8a6e', marginBottom:8, textTransform:'uppercase' }}>
        Quick Add Task
      </div>

      <input
        ref={inputRef}
        value={title}
        onChange={e=>setTitle(e.target.value)}
        placeholder="Task title…"
        required
        style={inputStyle}
      />

      <input
        type="datetime-local"
        value={time}
        onChange={e=>setTime(e.target.value)}
        required
        style={{ ...inputStyle, marginTop:6, fontSize:11, colorScheme:'light' }}
      />

      <div style={{ display:'flex', gap:6, marginTop:6, alignItems:'center' }}>
        <input
          type="number"
          value={duration}
          onChange={e=>setDuration(e.target.value)}
          min={1} max={480}
          style={{ ...inputStyle, width:56, textAlign:'center', fontSize:12 }}
        />
        <span style={{ fontSize:11, color:'#9e8a6e' }}>min</span>
        <div style={{ display:'flex', gap:3, marginLeft:'auto' }}>
          {PRIORITIES.map(p => (
            <button key={p} type="button"
              onClick={() => setPriority(p)}
              style={{
                width:14, height:14, borderRadius:'50%', border:'none',
                background: PRIORITY_COLORS[p],
                opacity: priority === p ? 1 : 0.3,
                cursor:'pointer',
                outline: priority === p ? `2px solid ${PRIORITY_COLORS[p]}` : 'none',
                outlineOffset:1,
                transition:'all 0.15s',
              }}
              title={p}
            />
          ))}
        </div>
      </div>

      <div style={{ display:'flex', gap:6, marginTop:10 }}>
        <button type="button" onClick={onClose}
          style={{ flex:1, padding:'7px 0', borderRadius:100, fontSize:11, fontWeight:500,
            background:'rgba(139,111,71,0.08)', color:'#9e8a6e', border:'1px solid rgba(139,111,71,0.15)', cursor:'pointer' }}>
          Cancel
        </button>
        <button type="submit" disabled={saving}
          style={{ flex:2, padding:'7px 0', borderRadius:100, fontSize:11, fontWeight:700,
            background:'#8b6f47', color:'#fff', border:'none', cursor:'pointer',
            opacity: saving ? 0.6 : 1 }}>
          {saving ? '…' : '+ Add Task'}
        </button>
      </div>
    </motion.form>
  )
}

const inputStyle = {
  width:'100%', padding:'7px 10px', borderRadius:8,
  background:'rgba(139,111,71,0.07)', border:'1px solid rgba(139,111,71,0.2)',
  color:'#2c2416', fontSize:12, fontFamily:'inherit', outline:'none',
  boxSizing:'border-box',
}

function WidgetContent() {
  const dispatch = useDispatch()
  const { currentTask, nextTask } = useSelector((s) => s.tasks)
  const [minimized, setMinimized] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const iv = setInterval(() => setTick(n => n+1), 1000)
    return () => clearInterval(iv)
  }, [])

  useEffect(() => {
    // Fetch on mount so widget shows data immediately
    window.api?.getTasks?.().then(tasks => { if (tasks) dispatch(setTasks(tasks)) }).catch(()=>{})
    const u1 = window.api?.onCurrentTask((t) => dispatch(setCurrentTask(t)))
    const u2 = window.api?.onNextTask((t) => dispatch(setNextTask(t)))
    const u3 = window.api?.onTasksUpdated((tasks) => dispatch(setTasks(tasks)))
    return () => { u1?.(); u2?.(); u3?.() }
  }, [])

  const accentColor = currentTask
    ? PRIORITY_COLORS[currentTask.priority]
    : nextTask ? PRIORITY_COLORS[nextTask.priority] : '#8b6f47'

  const state = getTaskState(currentTask)
  const nextState = getTaskState(nextTask)

  // MINIMIZED — pill with quick-add
  if (minimized) {
    return (
      <motion.div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:0 }}>
        <motion.div
          className="widget-pill"
          style={{ '--accent-color': accentColor, width: showAdd ? 300 : 180, transition:'width 0.3s' }}
          initial={{ scaleX:0.3, opacity:0 }}
          animate={{ scaleX:1, opacity:1 }}
        >
          <div style={{ display:'flex', alignItems:'center', gap:8, flex:1 }}
            onClick={() => { if (!showAdd) setMinimized(false) }}>
            <div className="pill-dot" style={{ background:accentColor, boxShadow:`0 0 6px ${accentColor}` }}/>
            <span className="pill-text">
              {currentTask ? currentTask.title.slice(0,16)+'…' : nextTask ? nextTask.title.slice(0,16) : 'TaskMaster'}
            </span>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); setShowAdd(s => !s) }}
            style={{ marginLeft:'auto', width:22, height:22, borderRadius:'50%',
              background:'rgba(139,111,71,0.15)', border:'none', color:'#8b6f47',
              fontSize:14, fontWeight:700, cursor:'pointer', display:'flex',
              alignItems:'center', justifyContent:'center', flexShrink:0 }}
            title="Quick add task"
          >
            +
          </button>
        </motion.div>

        <AnimatePresence>
          {showAdd && (
            <motion.div
              initial={{ opacity:0, y:-6, scaleY:0.9 }} animate={{ opacity:1, y:0, scaleY:1 }}
              exit={{ opacity:0, y:-6, scaleY:0.9 }}
              style={{
                width:300, background:'rgba(250,246,238,0.97)',
                border:'1px solid rgba(180,155,110,0.3)',
                borderTop:'none', borderRadius:'0 0 16px 16px',
                boxShadow:'0 8px 24px rgba(100,75,35,0.15)',
                overflow:'hidden',
              }}
            >
              <QuickAddForm onClose={() => setShowAdd(false)}/>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    )
  }

  // EXPANDED WIDGET
  return (
    <motion.div
      className="widget-root"
      style={{ '--accent-color': accentColor }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
    >
      <div className="widget-drag"/>
      <div style={{ position:'absolute', top:6, right:10, display:'flex', gap:5, zIndex:10 }}>
        <button
          onClick={() => setShowAdd(s=>!s)}
          style={{ width:22, height:22, borderRadius:'50%',
            background: showAdd ? '#8b6f47' : 'rgba(139,111,71,0.12)',
            border:'1px solid rgba(139,111,71,0.2)', color: showAdd ? '#fff' : '#8b6f47',
            fontSize:13, fontWeight:700, cursor:'pointer', display:'flex',
            alignItems:'center', justifyContent:'center',
            WebkitAppRegion:'no-drag', transition:'all 0.15s' }}
          title="Quick add"
        >+</button>
        <button className="widget-minimize-btn" style={{ position:'static' }}
          onClick={() => setMinimized(true)} title="Minimize">−</button>
      </div>

      <div className="widget-content">
        {/* Active/status section */}
        <div className="widget-section">
          {state?.phase === 'active' ? (
            <>
              <div className="widget-label" style={{color:accentColor}}>▶ ACTIVE</div>
              <div className="widget-task-title">{currentTask.title}</div>
              <div className="widget-countdown active" style={{color:accentColor}}>
                {formatRemaining(state.msRemaining)}
              </div>
              <div className="widget-sublabel">{Math.floor(state.msRemaining/60000)}m left · {currentTask.duration||30}m total</div>
              <div className="widget-progress">
                <div className="widget-progress-fill" style={{width:`${state.progress}%`, background:accentColor}}/>
              </div>
            </>
          ) : currentTask && state?.phase === 'overtime' ? (
            <>
              <div className="widget-label" style={{color:'#b84040'}}>⚠ OVERTIME</div>
              <div className="widget-task-title">{currentTask.title}</div>
              <div className="widget-countdown active" style={{color:'#b84040'}}>+{formatUntil(state.msOver)}</div>
            </>
          ) : nextTask ? (
            <>
              <div className="widget-label">— IDLE</div>
              <div className="widget-idle-hint">Next task starts in</div>
              <div className="widget-countdown active" style={{color:accentColor}}>
                {formatUntil(nextState?.msUntil || 0)}
              </div>
              <div className="widget-task-title" style={{fontSize:13,marginTop:2}}>{nextTask.title}</div>
            </>
          ) : (
            <>
              <div className="widget-label">— IDLE</div>
              <div className="widget-idle">No tasks scheduled</div>
            </>
          )}
        </div>

        {/* Quick add inline */}
        <AnimatePresence>
          {showAdd && (
            <motion.div initial={{opacity:0,height:0}} animate={{opacity:1,height:'auto'}} exit={{opacity:0,height:0}}>
              <QuickAddForm onClose={() => setShowAdd(false)}/>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hover: next task */}
        <AnimatePresence>
          {hovered && !showAdd && nextTask && (
            <motion.div initial={{opacity:0,height:0}} animate={{opacity:1,height:'auto'}} exit={{opacity:0,height:0}} className="widget-expanded">
              <div className="widget-divider"/>
              <div className="widget-label">NEXT UP</div>
              <div className="widget-next-title">{nextTask.title}</div>
              <div className="widget-countdown next">
                {nextState?.phase==='upcoming' ? `in ${formatUntil(nextState.msUntil)}` : 'starting now'}
              </div>
              <div className="widget-priority" style={{color:PRIORITY_COLORS[nextTask.priority]}}>
                {nextTask.priority} · {nextTask.duration||30}m
              </div>
              <div className="widget-actions">
                <button className="widget-btn" onClick={() => window.api?.openDashboard()}>Open Dashboard →</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

export function Widget() {
  return <Provider store={store}><WidgetContent/></Provider>
}
