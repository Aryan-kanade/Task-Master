import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDispatch, useSelector } from 'react-redux'
import { createTask, updateTask, fetchTasks } from '../store/tasksSlice'
import { v4 as uuidv4 } from 'uuid'

const PRIORITIES = ['low','medium','high','critical']
const PRIORITY_COLORS = { low:'#5a8a5a', medium:'#c4a028', high:'#c47028', critical:'#b84040' }
const DURATION_PRESETS = [15, 30, 45, 60, 90, 120]
const REMINDER_OPTIONS = [
  { label:'None',    value:0  },
  { label:'5 min',   value:5  },
  { label:'10 min',  value:10 },
  { label:'15 min',  value:15 },
  { label:'30 min',  value:30 },
  { label:'1 hour',  value:60 },
]
const DAYS = [
  { key:'sun', label:'S', full:'Sun' },
  { key:'mon', label:'M', full:'Mon' },
  { key:'tue', label:'T', full:'Tue' },
  { key:'wed', label:'W', full:'Wed' },
  { key:'thu', label:'T', full:'Thu' },
  { key:'fri', label:'F', full:'Fri' },
  { key:'sat', label:'S', full:'Sat' },
]

function localNow() {
  const now = new Date()
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
  return now.toISOString().slice(0, 16)
}

function formatTimeSpent(secs) {
  if (!secs || secs < 60) return secs ? `${secs}s` : '—'
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

export function TaskModal({ task, onClose }) {
  const dispatch   = useDispatch()
  const allTasks   = useSelector(s => s.tasks.items)
  const isEdit     = !!task?.id

  const [form, setForm] = useState({
    title:        task?.title        || '',
    time:         task?.time ? (() => { const d=new Date(task.time); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,16) })() : localNow(),
    priority:     task?.priority     || 'medium',
    duration:     task?.duration     || 30,
    notes:        task?.notes        || '',
    reminderMins: task?.reminderMins || 0,
  })
  const [repeatDays, setRepeatDays] = useState(task?.repeatDays || [])
  const [dependsOn,  setDependsOn]  = useState(task?.dependsOn  || [])
  const [section,    setSection]    = useState('basic') // basic | repeat | reminder | deps

  function handleChange(e) {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }))
  }

  function toggleDay(key) {
    setRepeatDays(p => p.includes(key) ? p.filter(d=>d!==key) : [...p, key])
  }

  function toggleDep(id) {
    setDependsOn(p => p.includes(id) ? p.filter(d=>d!==id) : [...p, id])
  }

  const isAllDays  = repeatDays.length === 7
  const isRepeating = repeatDays.length > 0

  function repeatSummary() {
    if (!isRepeating) return 'One-time'
    if (isAllDays) return 'Every day'
    if (repeatDays.length===5 && ['mon','tue','wed','thu','fri'].every(d=>repeatDays.includes(d))) return 'Weekdays'
    if (repeatDays.length===2 && ['sat','sun'].every(d=>repeatDays.includes(d))) return 'Weekends'
    return repeatDays.map(d => DAYS.find(x=>x.key===d)?.full).join(', ')
  }

  // Available tasks for dependencies (other tasks, not self)
  const depCandidates = allTasks.filter(t => t.id !== task?.id && !t.completed)

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.title || !form.time) return
    const data = {
      ...(isEdit ? task : {}),
      title:        form.title,
      time:         new Date(form.time).toISOString(),
      priority:     form.priority,
      duration:     Number(form.duration) || 30,
      notes:        form.notes,
      repeatDays,
      reminderMins: Number(form.reminderMins) || 0,
      dependsOn,
      timeSpent:    task?.timeSpent || 0,
    }
    if (isEdit) dispatch(updateTask(data))
    else        dispatch(createTask({ ...data, id: uuidv4() }))
    setTimeout(() => dispatch(fetchTasks()), 300)
    onClose()
  }

  const SECTIONS = [
    { id:'basic',    icon:'📝', label:'Details' },
    { id:'repeat',   icon:'🔁', label:'Repeat'  },
    { id:'reminder', icon:'🔔', label:'Remind'  },
    { id:'deps',     icon:'🔗', label:'Depends' },
  ]

  return (
    <AnimatePresence>
      <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
        className="modal-overlay" onClick={onClose}>
        <motion.div
          initial={{scale:0.93,opacity:0,y:20}} animate={{scale:1,opacity:1,y:0}}
          exit={{scale:0.93,opacity:0,y:20}} transition={{type:'spring',damping:26,stiffness:320}}
          className="modal-box" onClick={e=>e.stopPropagation()}
          style={{width:520,maxHeight:'90vh',overflowY:'auto'}}
        >
          {/* Header */}
          <div style={{padding:'24px 28px 0'}}>
            <h2 className="modal-title">{isEdit ? 'Edit Task' : 'New Task'}</h2>

            {/* Section tabs */}
            <div style={{display:'flex',gap:4,marginBottom:20}}>
              {SECTIONS.map(s => (
                <button key={s.id} type="button" onClick={()=>setSection(s.id)}
                  style={{
                    flex:1, padding:'7px 4px', borderRadius:10, fontSize:11, fontWeight:600,
                    border:'1.5px solid', cursor:'pointer', transition:'all 0.15s',
                    borderColor: section===s.id ? 'var(--accent)' : 'var(--border)',
                    background:  section===s.id ? 'var(--accent-light)' : 'var(--bg-2)',
                    color:       section===s.id ? 'var(--accent)' : 'var(--text-3)',
                    display:'flex', flexDirection:'column', alignItems:'center', gap:2,
                  }}>
                  <span style={{fontSize:14}}>{s.icon}</span>
                  <span>{s.label}</span>
                  {/* Badges */}
                  {s.id==='repeat'   && isRepeating    && <span style={{width:6,height:6,borderRadius:'50%',background:'var(--accent)'}}/>}
                  {s.id==='reminder' && form.reminderMins>0 && <span style={{width:6,height:6,borderRadius:'50%',background:'var(--accent)'}}/>}
                  {s.id==='deps'     && dependsOn.length>0  && <span style={{width:6,height:6,borderRadius:'50%',background:'var(--accent)'}}/>}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{padding:'0 28px 28px'}}>
            <AnimatePresence mode="wait">

              {/* ── BASIC ── */}
              {section==='basic' && (
                <motion.div key="basic" initial={{opacity:0,x:10}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-10}}>
                  <div className="field">
                    <label>Title</label>
                    <input name="title" value={form.title} onChange={handleChange}
                      placeholder="What needs to be done?" required autoFocus/>
                  </div>

                  <div className="field">
                    <label>Date & Time</label>
                    <input type="datetime-local" name="time" value={form.time} onChange={handleChange} required/>
                  </div>

                  <div className="field">
                    <label>Duration</label>
                    <div className="duration-row">
                      <input type="number" name="duration" value={form.duration}
                        onChange={handleChange} min="1" max="480" style={{width:80}}/>
                      <span style={{fontSize:12,color:'var(--text-3)'}}>min</span>
                    </div>
                    <div className="duration-presets" style={{marginTop:8}}>
                      {DURATION_PRESETS.map(d => (
                        <button key={d} type="button"
                          className={`duration-preset ${Number(form.duration)===d?'active':''}`}
                          onClick={()=>setForm(f=>({...f,duration:d}))}>
                          {d<60?`${d}m`:`${d/60}h`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field">
                    <label>Priority</label>
                    <div className="priority-grid">
                      {PRIORITIES.map(p => (
                        <button key={p} type="button"
                          className={`priority-btn ${form.priority===p?'active':''}`}
                          style={{'--color':PRIORITY_COLORS[p]}}
                          onClick={()=>setForm(f=>({...f,priority:p}))}>
                          {p.charAt(0).toUpperCase()+p.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field">
                    <label>Notes <span style={{fontWeight:400,fontSize:10,color:'var(--text-3)',textTransform:'none',letterSpacing:0}}>(optional)</span></label>
                    <textarea name="notes" value={form.notes} onChange={handleChange}
                      placeholder="Add details, links, or context…" rows={3} style={{resize:'vertical',minHeight:64}}/>
                  </div>

                  {/* Time spent badge for existing tasks */}
                  {isEdit && task.timeSpent > 0 && (
                    <div style={{marginBottom:16,padding:'10px 14px',borderRadius:12,
                      background:'var(--bg-2)',border:'1px solid var(--border)',
                      display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                      <span style={{fontSize:12,color:'var(--text-2)'}}>⏱ Time tracked</span>
                      <span style={{fontSize:13,fontWeight:700,color:'var(--accent)'}}>
                        {formatTimeSpent(task.timeSpent)}
                      </span>
                    </div>
                  )}
                </motion.div>
              )}

              {/* ── REPEAT ── */}
              {section==='repeat' && (
                <motion.div key="repeat" initial={{opacity:0,x:10}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-10}}>
                  <p style={{fontSize:12,color:'var(--text-3)',marginBottom:16,lineHeight:1.6}}>
                    Select days to repeat. Each occurrence is created automatically after the previous one fires.
                  </p>

                  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:12}}>
                    <span style={{fontSize:12,fontWeight:600,color:'var(--text-2)'}}>Repeat on</span>
                    <span style={{
                      fontSize:11,padding:'2px 10px',borderRadius:100,fontWeight:500,
                      background: isRepeating?'var(--accent-light)':'var(--bg-3)',
                      color: isRepeating?'var(--accent)':'var(--text-3)',
                    }}>{repeatSummary()}</span>
                  </div>

                  <div style={{display:'flex',gap:6,marginBottom:12}}>
                    {DAYS.map(d => (
                      <button key={d.key} type="button" onClick={()=>toggleDay(d.key)}
                        style={{
                          flex:1,height:40,borderRadius:'50%',fontSize:12,fontWeight:700,
                          border:'none',cursor:'pointer',transition:'all 0.15s',
                          background: repeatDays.includes(d.key)?'var(--accent)':'var(--bg-3)',
                          color:      repeatDays.includes(d.key)?'#fff':'var(--text-3)',
                          boxShadow:  repeatDays.includes(d.key)?'0 2px 8px rgba(139,111,71,0.35)':'none',
                          transform:  repeatDays.includes(d.key)?'scale(1.1)':'scale(1)',
                        }} title={d.full}>{d.label}</button>
                    ))}
                  </div>

                  <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                    {[
                      {label:'Every day', days:['sun','mon','tue','wed','thu','fri','sat']},
                      {label:'Weekdays',  days:['mon','tue','wed','thu','fri']},
                      {label:'Weekends',  days:['sat','sun']},
                      {label:'Clear',     days:[]},
                    ].map(s => (
                      <button key={s.label} type="button" onClick={()=>setRepeatDays(s.days)}
                        style={{
                          padding:'6px 14px',borderRadius:100,fontSize:11,fontWeight:600,
                          border:'1.5px solid var(--border)',cursor:'pointer',
                          background:'transparent',color:'var(--text-3)',transition:'all 0.12s',
                        }}>{s.label}</button>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* ── REMINDER ── */}
              {section==='reminder' && (
                <motion.div key="reminder" initial={{opacity:0,x:10}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-10}}>
                  <p style={{fontSize:12,color:'var(--text-3)',marginBottom:20,lineHeight:1.6}}>
                    Get a notification before the task starts. A second notification fires exactly at start time.
                  </p>

                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:10}}>
                    {REMINDER_OPTIONS.map(opt => (
                      <button key={opt.value} type="button"
                        onClick={()=>setForm(f=>({...f,reminderMins:opt.value}))}
                        style={{
                          padding:'14px 10px',borderRadius:14,fontSize:13,fontWeight:700,
                          border:'2px solid',cursor:'pointer',transition:'all 0.15s',
                          textAlign:'center',
                          borderColor: Number(form.reminderMins)===opt.value?'var(--accent)':'var(--border)',
                          background:  Number(form.reminderMins)===opt.value?'var(--accent-light)':'var(--bg-2)',
                          color:       Number(form.reminderMins)===opt.value?'var(--accent)':'var(--text-2)',
                          boxShadow:   Number(form.reminderMins)===opt.value?'0 2px 12px rgba(139,111,71,0.2)':'none',
                        }}>
                        {opt.value > 0 ? <><div style={{fontSize:20,marginBottom:4}}>🔔</div>{opt.label} before</> : <><div style={{fontSize:20,marginBottom:4}}>🔕</div>No reminder</>}
                      </button>
                    ))}
                  </div>

                  {Number(form.reminderMins) > 0 && (
                    <motion.div initial={{opacity:0,y:6}} animate={{opacity:1,y:0}}
                      style={{marginTop:18,padding:'12px 16px',borderRadius:12,
                        background:'var(--accent-light)',border:'1px solid rgba(139,111,71,0.2)'}}>
                      <p style={{fontSize:12,color:'var(--accent)',fontWeight:600}}>
                        🔔 You'll be notified {form.reminderMins} min before this task starts
                      </p>
                    </motion.div>
                  )}
                </motion.div>
              )}

              {/* ── DEPENDENCIES ── */}
              {section==='deps' && (
                <motion.div key="deps" initial={{opacity:0,x:10}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-10}}>
                  <p style={{fontSize:12,color:'var(--text-3)',marginBottom:16,lineHeight:1.6}}>
                    This task will show as <strong style={{color:'var(--text-2)'}}>blocked</strong> until all selected tasks are completed.
                  </p>

                  {depCandidates.length === 0 ? (
                    <div style={{textAlign:'center',padding:'30px 0',color:'var(--text-3)',fontSize:12}}>
                      No other active tasks to depend on
                    </div>
                  ) : (
                    <div style={{display:'flex',flexDirection:'column',gap:8}}>
                      {depCandidates.map(t => {
                        const selected = dependsOn.includes(t.id)
                        const colors = {low:'#5a8a5a',medium:'#c4a028',high:'#c47028',critical:'#b84040'}
                        return (
                          <button key={t.id} type="button" onClick={()=>toggleDep(t.id)}
                            style={{
                              display:'flex',alignItems:'center',gap:12,padding:'12px 14px',
                              borderRadius:12,cursor:'pointer',transition:'all 0.15s',
                              border:'2px solid',
                              borderColor: selected?'var(--accent)':'var(--border)',
                              background:  selected?'var(--accent-light)':'var(--bg-2)',
                              textAlign:'left',
                            }}>
                            <div style={{
                              width:20,height:20,borderRadius:'50%',flexShrink:0,
                              border:'2px solid', display:'flex',alignItems:'center',justifyContent:'center',
                              borderColor: selected?'var(--accent)':'var(--border)',
                              background:  selected?'var(--accent)':'transparent',
                              fontSize:11,color:'#fff',
                            }}>{selected?'✓':''}</div>
                            <div style={{flex:1,minWidth:0}}>
                              <div style={{fontSize:13,fontWeight:600,color:'var(--text-1)',
                                overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                                {t.title}
                              </div>
                              <div style={{fontSize:10,color:'var(--text-3)',marginTop:2}}>
                                {new Date(t.time).toLocaleString([],{dateStyle:'short',timeStyle:'short'})}
                              </div>
                            </div>
                            <div style={{width:8,height:8,borderRadius:'50%',flexShrink:0,background:colors[t.priority]}}/>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {dependsOn.length > 0 && (
                    <motion.div initial={{opacity:0,y:6}} animate={{opacity:1,y:0}}
                      style={{marginTop:14,padding:'12px 16px',borderRadius:12,
                        background:'rgba(184,64,64,0.06)',border:'1px solid rgba(184,64,64,0.15)'}}>
                      <p style={{fontSize:12,color:'var(--red)',fontWeight:600}}>
                        🔗 Blocked by {dependsOn.length} task{dependsOn.length>1?'s':''} — will unlock when they complete
                      </p>
                    </motion.div>
                  )}
                </motion.div>
              )}

            </AnimatePresence>

            <div className="modal-actions" style={{marginTop:24}}>
              <button type="button" className="btn-cancel" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn-submit">
                {isEdit ? 'Save Changes' : isRepeating ? `Create · Repeats ${repeatSummary()}` : 'Create Task'}
              </button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
