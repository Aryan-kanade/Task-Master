import { motion, AnimatePresence } from 'framer-motion'
import { useSelector, useDispatch } from 'react-redux'
import { toggleComplete, deleteTask, updateTask, fetchTasks } from '../store/tasksSlice'
import { runAIReschedule } from '../store/analyticsSlice'

const PRIORITY_COLORS = { low:'#4ade80', medium:'#facc15', high:'#f97316', critical:'#ef4444' }

function formatTimeSpent(secs) {
  if (!secs || secs < 60) return secs ? `${secs}s` : null
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function TaskItem({ task, onEdit, onDelete, isSelected, onSelect }) {
  const dispatch = useDispatch()
  const allTasks = useSelector(s => s.tasks.items)
  const now      = new Date()
  const taskTime = new Date(task.time)

  const isMissed  = !task.completed && taskTime < now && (now - taskTime) > 30 * 60 * 1000
  const isActive  = !task.completed && taskTime <= now && (now - taskTime) <= (task.duration||30)*60*1000

  // Dependency check — blocked if any dep task incomplete
  const isBlocked = !task.completed && task.dependsOn?.length > 0 &&
    task.dependsOn.some(id => {
      const dep = allTasks.find(t => t.id === id)
      return dep && !dep.completed
    })

  const blockedByTitles = isBlocked
    ? task.dependsOn
        .map(id => allTasks.find(t => t.id === id))
        .filter(t => t && !t.completed)
        .map(t => t.title)
    : []

  const timeSpentStr = formatTimeSpent(task.timeSpent)

  async function handleReschedule(e) {
    e.stopPropagation()
    const result = await dispatch(runAIReschedule(task))
    if (result.payload?.newTime) {
      await dispatch(updateTask({ ...task, time: result.payload.newTime }))
      dispatch(fetchTasks())
    }
  }

  return (
    <motion.div layout
      initial={{ opacity:0, x:-20 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-20 }}
      className={[
        'task-item',
        task.completed ? 'completed' : '',
        isMissed       ? 'missed'    : '',
        isSelected     ? 'selected'  : '',
        isActive       ? 'active'    : '',
        isBlocked      ? 'blocked'   : '',
      ].filter(Boolean).join(' ')}
      style={{ '--priority': PRIORITY_COLORS[task.priority] }}
      onClick={() => !isBlocked && onSelect(task)}
      title={isBlocked ? `Blocked by: ${blockedByTitles.join(', ')}` : undefined}
    >
      {/* Cover image thumbnail */}
      {task.cover_image && (
        <div className="task-thumb">
          <img src={task.cover_image} alt=""/>
        </div>
      )}

      {/* Complete button */}
      <button className="check-btn"
        onClick={e => { e.stopPropagation(); if (!isBlocked) dispatch(toggleComplete(task)) }}
        title={isBlocked ? 'Complete dependencies first' : task.completed ? 'Mark incomplete' : 'Mark complete'}
        style={{ opacity: isBlocked ? 0.4 : 1, cursor: isBlocked ? 'not-allowed' : 'pointer' }}
      >
        {task.completed ? '✓' : isBlocked ? '🔒' : '○'}
      </button>

      <div className="task-info">
        <span className="task-title" style={{ opacity: isBlocked ? 0.6 : 1 }}>
          {task.title}
          {task.repeatDays?.length > 0 && (
            <span style={{ marginLeft:5, fontSize:9, color:'var(--accent)',
              background:'var(--accent-light)', padding:'1px 5px', borderRadius:4, fontWeight:600 }}>
              🔁
            </span>
          )}
          {task.reminderMins > 0 && (
            <span style={{ marginLeft:4, fontSize:9, color:'#60a5fa',
              background:'rgba(96,165,250,0.1)', padding:'1px 5px', borderRadius:4, fontWeight:600 }}>
              🔔
            </span>
          )}
        </span>

        <span className="task-time">
          <span className="task-duration-badge">{task.duration||30}m</span>
          {' '}
          {new Date(task.time).toLocaleString([],{dateStyle:'short',timeStyle:'short'})}
          {isMissed  && <span className="missed-tag"> MISSED</span>}
          {isActive  && <span style={{color:'#4ade80',fontWeight:700,marginLeft:4}}>● ACTIVE</span>}
          {isBlocked && <span style={{color:'#f87171',fontWeight:700,marginLeft:4}}>🔒 BLOCKED</span>}
        </span>

        {/* Time spent badge */}
        {timeSpentStr && (
          <span style={{ fontSize:9, color:'var(--text-3)', marginTop:2, display:'block' }}>
            ⏱ {timeSpentStr} tracked
          </span>
        )}

        {/* Blocked tooltip */}
        {isBlocked && blockedByTitles.length > 0 && (
          <span style={{ fontSize:9, color:'#f87171', marginTop:2, display:'block',
            overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
            Needs: {blockedByTitles.join(', ')}
          </span>
        )}
      </div>

      <div className="task-actions">
        {isMissed && (
          <button className="action-btn reschedule" onClick={handleReschedule} title="AI Reschedule">🤖</button>
        )}
        <button className="action-btn edit"   onClick={e=>{e.stopPropagation();onEdit(task)}} title="Edit">✏️</button>
        <button className="action-btn delete" onClick={e=>{e.stopPropagation();onDelete(task)}} title="Delete">🗑</button>
      </div>
    </motion.div>
  )
}

export function TaskSidebar({ onEdit, onDelete, selectedId, onSelect, filter, setFilter }) {
  const tasks = useSelector(s => s.tasks.items)

  const filtered = tasks
    .filter(t => {
      if (filter==='active')    return !t.completed
      if (filter==='completed') return  t.completed
      if (filter==='today') {
        const d = new Date(t.time), n = new Date()
        return d.toDateString() === n.toDateString()
      }
      return true
    })
    .sort((a,b) => new Date(a.time) - new Date(b.time))

  const counts = {
    today:     tasks.filter(t => new Date(t.time).toDateString()===new Date().toDateString()).length,
    active:    tasks.filter(t => !t.completed).length,
    all:       tasks.length,
    completed: tasks.filter(t =>  t.completed).length,
  }

  return (
    <div className="sidebar">
      <div className="filter-tabs">
        {['today','active','all','completed'].map(f => (
          <button key={f} className={filter===f?'active':''} onClick={()=>setFilter(f)}>
            {f.charAt(0).toUpperCase()+f.slice(1)}
            <span className="count">{counts[f]}</span>
          </button>
        ))}
      </div>

      <div className="task-list">
        <AnimatePresence mode="popLayout">
          {filtered.map(task => (
            <TaskItem key={task.id} task={task} onEdit={onEdit} onDelete={onDelete}
              isSelected={selectedId===task.id} onSelect={onSelect}/>
          ))}
        </AnimatePresence>
        {filtered.length === 0 && (
          <p className="empty-state">
            {filter==='completed' ? '✓ No completed tasks yet' :
             filter==='today'     ? 'Nothing scheduled today'  :
             'No tasks yet — add one!'}
          </p>
        )}
      </div>
    </div>
  )
}
