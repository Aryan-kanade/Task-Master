import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSelector, useDispatch } from 'react-redux'
import { stopFocusMode, toggleComplete, fetchTasks } from '../store/tasksSlice'

function formatTime(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`
  return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`
}

function formatSpent(ms) {
  const s = Math.floor(ms / 1000)
  if (s < 60)  return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60)  return `${m}m ${s%60}s`
  return `${Math.floor(m/60)}h ${m%60}m`
}

export function FocusOverlay() {
  const dispatch = useDispatch()
  const { focusMode, focusTaskId, focusStartTime, items } = useSelector(s => s.tasks)
  const [elapsed,       setElapsed]       = useState(0)
  const [showConfirm,   setShowConfirm]   = useState(false)
  const [autoCompleted, setAutoCompleted] = useState(false)

  const task        = items.find(t => t.id === focusTaskId)
  const durationMs  = (task?.duration || 30) * 60 * 1000
  const remaining   = Math.max(0, durationMs - elapsed)
  const progress    = Math.min(100, (elapsed / durationMs) * 100)
  const overrun     = elapsed > durationMs
  const overrunMs   = Math.max(0, elapsed - durationMs)

  useEffect(() => {
    if (!focusMode || !focusStartTime) return
    const iv = setInterval(() => {
      const el = Date.now() - focusStartTime
      setElapsed(el)
      if (el >= durationMs && !autoCompleted) {
        setAutoCompleted(true)
        setShowConfirm(true)
      }
    }, 1000)
    return () => clearInterval(iv)
  }, [focusMode, focusStartTime, durationMs, autoCompleted])

  if (!focusMode || !task) return null

  function handleStop(markDone = false) {
    window.api?.stopFocus(focusTaskId, markDone)
    dispatch(stopFocusMode())
    setAutoCompleted(false)
    setElapsed(0)
    setShowConfirm(false)
  }

  function handleComplete() {
    dispatch(toggleComplete(task))
    handleStop(true)
    setTimeout(() => dispatch(fetchTasks()), 300)
  }

  const PRIORITY_COLORS = { low:'#5a8a5a', medium:'#c4a028', high:'#c47028', critical:'#b84040' }
  const color = PRIORITY_COLORS[task.priority] || '#8b6f47'

  // Efficiency: planned vs actual (so far)
  const plannedSecs = task.duration * 60
  const spentSecs   = Math.floor(elapsed / 1000)
  const efficiency  = plannedSecs > 0 ? Math.min(Math.round((spentSecs / plannedSecs) * 100), 200) : 0

  return (
    <>
      <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="focus-overlay">
        <motion.div initial={{scale:0.88,opacity:0}} animate={{scale:1,opacity:1}} className="focus-card">

          <div className="focus-badge">FOCUS MODE</div>
          <h2 className="focus-task">{task.title}</h2>

          {/* Timer */}
          <div className="focus-timer" style={{color: overrun ? '#f87171' : color}}>
            {overrun
              ? <>+{formatTime(overrunMs)}</>
              : formatTime(remaining)
            }
          </div>

          {overrun
            ? <div className="focus-duration-info" style={{color:'#f87171'}}>
                ⚠ Planned {task.duration}m — now {formatSpent(elapsed)} spent
              </div>
            : <div className="focus-duration-info">
                {formatSpent(elapsed)} elapsed · {Math.floor(remaining/60000)}m {Math.floor((remaining%60000)/1000)}s left
              </div>
          }

          {/* Progress bar */}
          <div className="focus-progress-bar">
            <div className="focus-progress-fill"
              style={{
                width: `${Math.min(progress,100)}%`,
                background: overrun ? '#f87171' : color,
                transition: 'width 1s linear',
              }}/>
          </div>

          {/* Time tracking stats */}
          <div style={{display:'flex',gap:10,margin:'16px 0',justifyContent:'center'}}>
            {[
              { label:'Planned',    value:`${task.duration}m`,         color:'var(--text-3)' },
              { label:'Spent',      value:formatSpent(elapsed),         color },
              { label:'Prev logged',value: task.timeSpent > 0 ? formatSpent(task.timeSpent*1000) : '—', color:'var(--text-3)' },
            ].map(s => (
              <div key={s.label} style={{flex:1,textAlign:'center',padding:'10px 8px',
                borderRadius:12,background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.08)'}}>
                <div style={{fontSize:16,fontWeight:800,color:s.color,lineHeight:1}}>{s.value}</div>
                <div style={{fontSize:9,color:'rgba(255,255,255,0.35)',marginTop:4,fontWeight:600,textTransform:'uppercase',letterSpacing:0.6}}>{s.label}</div>
              </div>
            ))}
          </div>

          <p className="focus-priority" style={{color}}>{task.priority.toUpperCase()}</p>

          <div className="focus-actions">
            <button className="focus-btn complete" onClick={()=>setShowConfirm(true)}>✓ Complete</button>
            <button className="focus-btn stop"     onClick={()=>handleStop(false)}>⏹ Stop</button>
          </div>
        </motion.div>
      </motion.div>

      <AnimatePresence>
        {showConfirm && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="complete-confirm">
            <motion.div initial={{scale:0.9,y:20}} animate={{scale:1,y:0}} className="complete-confirm-box">
              <h3>Mark as complete?</h3>
              <p style={{color:'var(--text-2)',fontSize:13,lineHeight:1.6}}>
                {autoCompleted
                  ? `Your ${task.duration}m session just ended.`
                  : 'Are you done with this task?'}
                {' '}Time tracked: <strong style={{color}}>{formatSpent(elapsed)}</strong>
              </p>
              <div className="confirm-actions">
                <button className="btn-cancel" onClick={()=>{setShowConfirm(false);setAutoCompleted(false);handleStop(false)}}>Not yet</button>
                <button className="btn-submit" onClick={handleComplete}>Yes, complete ✓</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
