import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSelector } from 'react-redux'

const PC = { low:'#5a8a5a', medium:'#c4a028', high:'#c47028', critical:'#b84040' }
const PB = { low:'rgba(90,138,90,0.15)', medium:'rgba(196,160,40,0.15)', high:'rgba(196,112,40,0.15)', critical:'rgba(184,64,64,0.15)' }
const DAYS   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

function localStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}
function sameDay(a, b) { return localStr(a) === localStr(b) }
function fmtTime(iso)  { return new Date(iso).toLocaleTimeString([], { hour:'numeric', minute:'2-digit' }) }

// ── Day Panel ─────────────────────────────────────────────────────────────
function DayPanel({ date, tasks, note, onNoteChange, onAddTask, onEditTask, onClose }) {
  const [text,  setText]  = useState(note || '')
  const [saved, setSaved] = useState(false)
  const timer = useRef(null)

  // Sync note text when date changes
  useEffect(() => { setText(note || '') }, [date.toDateString(), note])

  const dayTasks = tasks
    .filter(t => sameDay(new Date(t.time), date))
    .sort((a, b) => new Date(a.time) - new Date(b.time))

  const isToday = sameDay(date, new Date())
  const isPast  = !isToday && date < new Date()

  function onChange(e) {
    setText(e.target.value)
    setSaved(false)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      onNoteChange(e.target.value)
      setSaved(true)
      setTimeout(() => setSaved(false), 1500)
    }, 500)
  }

  return (
    <motion.div initial={{ opacity:0, x:24 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:24 }}
      transition={{ type:'spring', damping:28, stiffness:320 }}
      style={{ width:300, flexShrink:0, borderLeft:'1px solid var(--border)',
        background:'var(--bg-0)', display:'flex', flexDirection:'column', height:'100%' }}>

      <div style={{ padding:'18px 18px 14px', borderBottom:'1px solid var(--border)',
        display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
        <div>
          <div style={{ fontSize:10, fontWeight:700, color:'var(--text-3)',
            textTransform:'uppercase', letterSpacing:1, marginBottom:3 }}>
            {DAYS[date.getDay()]}
          </div>
          <div style={{ fontSize:28, fontWeight:800, color:'var(--text-1)',
            fontFamily:'var(--font-serif)', fontStyle:'italic', lineHeight:1 }}>
            {date.getDate()}
          </div>
          <div style={{ fontSize:12, color:'var(--text-3)', marginTop:2 }}>
            {MONTHS[date.getMonth()]} {date.getFullYear()}
          </div>
          {isToday && (
            <span style={{ fontSize:9, fontWeight:700, color:'var(--accent)',
              background:'var(--accent-light)', padding:'2px 8px', borderRadius:100,
              marginTop:5, display:'inline-block', letterSpacing:0.5 }}>TODAY</span>
          )}
        </div>
        <button onClick={onClose} style={{ background:'none', border:'none',
          cursor:'pointer', color:'var(--text-3)', fontSize:18 }}>✕</button>
      </div>

      <div style={{ flex:1, overflowY:'auto', padding:14, display:'flex',
        flexDirection:'column', gap:14 }}>

        {/* Tasks */}
        <div>
          <div style={{ display:'flex', justifyContent:'space-between',
            alignItems:'center', marginBottom:8 }}>
            <span style={{ fontSize:10, fontWeight:700, color:'var(--text-3)',
              textTransform:'uppercase', letterSpacing:0.8 }}>
              Tasks · {dayTasks.length}
            </span>
            <button onClick={() => onAddTask(date)}
              style={{ fontSize:11, fontWeight:700, color:'var(--accent)',
                background:'var(--accent-light)', border:'none', cursor:'pointer',
                padding:'3px 10px', borderRadius:100 }}>+ Add</button>
          </div>

          {dayTasks.length === 0 ? (
            <div style={{ textAlign:'center', padding:'16px 0', color:'var(--text-3)',
              fontSize:12, fontStyle:'italic' }}>
              {isPast ? 'No tasks that day' : 'Nothing scheduled yet'}
            </div>
          ) : (
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {dayTasks.map(task => (
                <motion.div key={task.id} whileHover={{ x:2 }}
                  onClick={() => onEditTask(task)}
                  style={{ padding:'9px 12px', borderRadius:10, cursor:'pointer',
                    background: task.completed ? 'var(--bg-2)' : PB[task.priority],
                    border:`1px solid ${task.completed ? 'var(--border)' : PC[task.priority]+'44'}`,
                    opacity: task.completed ? 0.65 : 1, transition:'all 0.12s' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                    <div style={{ width:7, height:7, borderRadius:'50%', flexShrink:0,
                      background: task.completed ? 'var(--text-3)' : PC[task.priority] }}/>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:12, fontWeight:600, color:'var(--text-1)',
                        overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap',
                        textDecoration: task.completed ? 'line-through' : 'none' }}>
                        {task.title}
                      </div>
                      <div style={{ fontSize:10, color:'var(--text-3)', marginTop:1,
                        display:'flex', gap:5 }}>
                        <span>{fmtTime(task.time)}</span>
                        <span>·</span>
                        <span>{task.duration||30}m</span>
                        {task.repeatDays?.length > 0 && <span>🔁</span>}
                        {task.reminderMins > 0        && <span>🔔</span>}
                        {task.dependsOn?.length > 0   && <span>🔗</span>}
                      </div>
                    </div>
                    {task.completed && <span style={{ color:'#4ade80', fontSize:11 }}>✓</span>}
                  </div>
                  {task.notes && (
                    <div style={{ fontSize:10, color:'var(--text-3)', marginTop:5,
                      marginLeft:15, fontStyle:'italic', lineHeight:1.4,
                      overflow:'hidden', textOverflow:'ellipsis', display:'-webkit-box',
                      WebkitLineClamp:2, WebkitBoxOrient:'vertical' }}>
                      "{task.notes}"
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Day note — persisted to DB */}
        <div>
          <div style={{ display:'flex', justifyContent:'space-between',
            alignItems:'center', marginBottom:7 }}>
            <span style={{ fontSize:10, fontWeight:700, color:'var(--text-3)',
              textTransform:'uppercase', letterSpacing:0.8 }}>📝 Day Note</span>
            <AnimatePresence>
              {saved && (
                <motion.span initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
                  style={{ fontSize:10, color:'#4ade80', fontWeight:600 }}>✓ Saved</motion.span>
              )}
            </AnimatePresence>
          </div>
          <textarea value={text} onChange={onChange}
            placeholder={`Add a note for ${MONTHS[date.getMonth()]} ${date.getDate()}…`}
            style={{ width:'100%', minHeight:110, padding:'10px 12px', borderRadius:10,
              fontSize:12, lineHeight:1.6, background:'var(--bg-1)',
              border:'1px solid var(--border)', color:'var(--text-1)',
              resize:'vertical', outline:'none', fontFamily:'var(--font-sans)',
              transition:'border-color 0.15s', boxSizing:'border-box' }}
            onFocus={e => e.target.style.borderColor = 'var(--accent)'}
            onBlur={e  => e.target.style.borderColor = 'var(--border)'}
          />
        </div>
      </div>
    </motion.div>
  )
}

// ── Calendar Cell ─────────────────────────────────────────────────────────
function CalCell({ cell, cellTasks, isToday, isSelected, note, onClick }) {
  const isPast   = !isToday && cell.date < new Date()
  const noteSnip = note ? note.slice(0, 38) + (note.length > 38 ? '…' : '') : ''

  return (
    <div onClick={onClick}
      style={{ position:'relative', border:'1px solid var(--border)',
        borderColor: isSelected ? 'var(--accent)' : isToday ? 'rgba(139,111,71,0.3)' : 'var(--border)',
        background: isSelected ? 'var(--accent-light)'
          : isToday ? 'rgba(139,111,71,0.06)' : 'transparent',
        cursor:'pointer', transition:'background 0.12s, border-color 0.12s',
        display:'flex', flexDirection:'column', padding:'6px 7px 5px',
        overflow:'hidden', minHeight:0 }}>

      {/* Date number */}
      <div style={{ width:22, height:22, borderRadius:'50%', flexShrink:0,
        display:'flex', alignItems:'center', justifyContent:'center',
        fontSize:11, fontWeight: isToday ? 800 : cell.current ? 500 : 400,
        color: isToday ? '#fff'
          : isSelected ? 'var(--accent)'
          : cell.current ? (isPast ? 'var(--text-3)' : 'var(--text-1)')
          : 'var(--border)',
        background: isToday ? 'var(--accent)' : 'transparent',
        boxShadow: isToday ? '0 2px 6px rgba(139,111,71,0.4)' : 'none',
        marginBottom:3, alignSelf:'flex-start' }}>
        {cell.date.getDate()}
      </div>

      {/* Task titles */}
      <div style={{ display:'flex', flexDirection:'column', gap:2, flex:1, minHeight:0 }}>
        {cellTasks.slice(0, 2).map(t => (
          <div key={t.id} style={{ display:'flex', alignItems:'center', gap:3,
            borderRadius:4, padding:'1px 4px',
            background: t.completed ? 'var(--bg-3)' : PC[t.priority]+'22',
            minWidth:0 }}>
            <div style={{ width:5, height:5, borderRadius:'50%', flexShrink:0,
              background: t.completed ? 'var(--text-3)' : PC[t.priority],
              opacity: t.completed ? 0.5 : 1 }}/>
            <span style={{ fontSize:9, fontWeight:600,
              color: t.completed ? 'var(--text-3)' : 'var(--text-1)',
              overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', flex:1,
              textDecoration: t.completed ? 'line-through' : 'none' }}>
              {t.title}
            </span>
          </div>
        ))}
        {cellTasks.length > 2 && (
          <div style={{ fontSize:9, color:'var(--text-3)', fontWeight:600, padding:'1px 4px' }}>
            +{cellTasks.length - 2} more
          </div>
        )}

        {/* Note snippet */}
        {noteSnip && (
          <div style={{ marginTop:'auto', fontSize:8, color:'#60a5fa',
            overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap',
            padding:'2px 4px', borderRadius:3,
            background:'rgba(96,165,250,0.08)', borderLeft:'2px solid #60a5fa',
            lineHeight:1.4 }}>
            {noteSnip}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Main Calendar ─────────────────────────────────────────────────────────
export function Calendar({ onClose, onAddTask, onEditTask }) {
  const tasks = useSelector(s => s.tasks.items)
  const today = new Date()

  const [viewDate, setViewDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1))
  const [selected, setSelected] = useState(today)
  const [notes,    setNotes]    = useState({})
  const [loading,  setLoading]  = useState(true)

  const year  = viewDate.getFullYear()
  const month = viewDate.getMonth()

  // Load persisted notes from DB on mount
  useEffect(() => {
    async function load() {
      try {
        const n = await window.api?.getAllNotes?.()
        if (n) setNotes(n)
      } catch (e) {
        console.error('[Calendar] failed to load notes:', e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  // Build 6-row grid
  const cells = []
  const firstDay    = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month+1, 0).getDate()
  const daysInPrev  = new Date(year, month, 0).getDate()
  for (let i = firstDay-1; i >= 0; i--)
    cells.push({ date: new Date(year, month-1, daysInPrev-i), current: false })
  for (let d = 1; d <= daysInMonth; d++)
    cells.push({ date: new Date(year, month, d), current: true })
  while (cells.length < 42)
    cells.push({ date: new Date(year, month+1, cells.length - firstDay - daysInMonth + 1), current: false })

  function getDateTasks(date) {
    const s = localStr(date)
    return tasks
      .filter(t => { try { return localStr(new Date(t.time)) === s } catch { return false } })
      .sort((a, b) => new Date(a.time) - new Date(b.time))
  }

  async function handleNoteChange(date, val) {
    const key = localStr(date)
    try {
      if (val?.trim()) {
        await window.api?.saveNote?.(key, val)
        setNotes(n => ({ ...n, [key]: val }))
      } else {
        await window.api?.deleteNote?.(key)
        setNotes(n => { const c = { ...n }; delete c[key]; return c })
      }
    } catch (e) {
      console.error('[Calendar] note save error:', e)
    }
  }

  const monthTasks = tasks.filter(t => {
    const d = new Date(t.time)
    return d.getFullYear() === year && d.getMonth() === month
  })

  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
      style={{ width:'100%', height:'100%', background:'var(--bg-0)',
        display:'flex', flexDirection:'column', overflow:'hidden' }}>

      {/* Top bar */}
      <div style={{ height:52, borderBottom:'1px solid var(--border)',
        display:'flex', alignItems:'center', padding:'0 20px', gap:12,
        background:'var(--bg-0)', flexShrink:0 }}>

        <h2 style={{ fontFamily:'var(--font-serif)', fontStyle:'italic',
          fontSize:18, fontWeight:600, color:'var(--text-1)', marginRight:4 }}>
          📅 Calendar
        </h2>

        <button onClick={() => setViewDate(new Date(year, month-1, 1))}
          style={{ width:28, height:28, borderRadius:'50%', border:'1px solid var(--border)',
            background:'var(--bg-2)', cursor:'pointer', color:'var(--text-2)',
            fontSize:13, display:'flex', alignItems:'center', justifyContent:'center' }}>‹</button>

        <span style={{ fontSize:14, fontWeight:700, color:'var(--text-1)',
          minWidth:150, textAlign:'center' }}>
          {MONTHS[month]} {year}
        </span>

        <button onClick={() => setViewDate(new Date(year, month+1, 1))}
          style={{ width:28, height:28, borderRadius:'50%', border:'1px solid var(--border)',
            background:'var(--bg-2)', cursor:'pointer', color:'var(--text-2)',
            fontSize:13, display:'flex', alignItems:'center', justifyContent:'center' }}>›</button>

        <button onClick={() => {
          setViewDate(new Date(today.getFullYear(), today.getMonth(), 1))
          setSelected(today)
        }} style={{ padding:'4px 12px', borderRadius:100, fontSize:11, fontWeight:600,
          border:'1px solid var(--border)', background:'var(--bg-2)',
          color:'var(--text-2)', cursor:'pointer' }}>Today</button>

        {/* Stats */}
        <div style={{ marginLeft:'auto', display:'flex', gap:18, alignItems:'center' }}>
          {[
            { l:'This Month', v: monthTasks.length,                     c:'var(--text-2)' },
            { l:'Completed',  v: monthTasks.filter(t=>t.completed).length,  c:'#4ade80'   },
            { l:'Remaining',  v: monthTasks.filter(t=>!t.completed).length, c:'var(--accent)' },
          ].map(s => (
            <div key={s.l} style={{ textAlign:'center' }}>
              <div style={{ fontSize:16, fontWeight:800, color:s.c, lineHeight:1 }}>{s.v}</div>
              <div style={{ fontSize:9, color:'var(--text-3)', fontWeight:600,
                textTransform:'uppercase', letterSpacing:0.5, marginTop:1 }}>{s.l}</div>
            </div>
          ))}
        </div>

        {/* Legend */}
        <div style={{ display:'flex', gap:8, alignItems:'center', marginLeft:12,
          padding:'4px 10px', borderRadius:8, background:'var(--bg-2)',
          border:'1px solid var(--border)' }}>
          {Object.entries(PC).map(([p, c]) => (
            <div key={p} style={{ display:'flex', alignItems:'center', gap:3 }}>
              <div style={{ width:7, height:7, borderRadius:'50%', background:c }}/>
              <span style={{ fontSize:9, color:'var(--text-3)', fontWeight:500 }}>{p}</span>
            </div>
          ))}
          <div style={{ display:'flex', alignItems:'center', gap:3, marginLeft:4 }}>
            <div style={{ width:7, height:7, borderRadius:'50%', background:'#60a5fa' }}/>
            <span style={{ fontSize:9, color:'var(--text-3)', fontWeight:500 }}>note</span>
          </div>
        </div>

        <button onClick={onClose}
          style={{ width:30, height:30, borderRadius:'50%', border:'1px solid var(--border)',
            background:'var(--bg-2)', cursor:'pointer', color:'var(--text-3)',
            fontSize:14, display:'flex', alignItems:'center', justifyContent:'center',
            marginLeft:4 }}>✕</button>
      </div>

      {/* Body */}
      <div style={{ flex:1, overflow:'hidden', display:'flex' }}>
        <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden' }}>

          {/* Day headers */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)',
            borderBottom:'1px solid var(--border)', background:'var(--bg-1)', flexShrink:0 }}>
            {DAYS.map(d => (
              <div key={d} style={{ padding:'8px 0', textAlign:'center', fontSize:10,
                fontWeight:700, color:'var(--text-3)', textTransform:'uppercase',
                letterSpacing:0.8 }}>{d}</div>
            ))}
          </div>

          {/* Cells */}
          <div style={{ flex:1, display:'grid', gridTemplateColumns:'repeat(7,1fr)',
            gridTemplateRows:'repeat(6,1fr)', overflow:'hidden' }}>
            {cells.map((cell, i) => (
              <CalCell key={i}
                cell={cell}
                cellTasks={getDateTasks(cell.date)}
                isToday={sameDay(cell.date, today)}
                isSelected={selected && sameDay(cell.date, selected)}
                note={notes[localStr(cell.date)] || ''}
                onClick={() => setSelected(new Date(cell.date))}
              />
            ))}
          </div>
        </div>

        {/* Day panel */}
        <AnimatePresence>
          {selected && (
            <DayPanel
              key={selected.toDateString()}
              date={selected}
              tasks={tasks}
              note={notes[localStr(selected)] || ''}
              onNoteChange={v => handleNoteChange(selected, v)}
              onAddTask={onAddTask}
              onEditTask={onEditTask}
              onClose={() => setSelected(null)}
            />
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
