import { useState, useEffect, useRef, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSelector, useDispatch } from 'react-redux'
import { toggleComplete, deleteTask, startFocusMode, fetchTasks } from '../store/tasksSlice'
import { toggleTheme } from '../store/themeSlice'

export function CommandPalette({ onClose, onNewTask, onEditTask, onSetFilter, onShowAI, onShowAnalytics }) {
  const dispatch = useDispatch()
  const tasks = useSelector(s => s.tasks.items)
  const theme = useSelector(s => s.theme.mode)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const inputRef = useRef()
  const listRef = useRef()

  useEffect(() => { inputRef.current?.focus() }, [])

  // Build command list
  const staticCommands = [
    { id:'new',       icon:'＋', label:'New Task',           desc:'Create a new task',            action:() => { onClose(); onNewTask() }},
    { id:'today',     icon:'📅', label:'Today View',         desc:'Show today\'s tasks',           action:() => { onClose(); onSetFilter('today') }},
    { id:'active',    icon:'⚡', label:'Active Tasks',       desc:'Show active tasks',             action:() => { onClose(); onSetFilter('active') }},
    { id:'all',       icon:'☰',  label:'All Tasks',          desc:'Show all tasks',                action:() => { onClose(); onSetFilter('all') }},
    { id:'ai',        icon:'🤖', label:'Open AI Assistant',  desc:'Schedule or analyze with AI',  action:() => { onClose(); onShowAI() }},
    { id:'analytics', icon:'📊', label:'Analytics',          desc:'View productivity stats',       action:() => { onClose(); onShowAnalytics() }},
    { id:'theme',     icon: theme==='dark'?'☀️':'🌙',
                                 label: theme==='dark'?'Light Mode':'Dark Mode',
                                 desc:'Toggle theme',                                               action:() => { dispatch(toggleTheme()); onClose() }},
  ]

  const taskCommands = tasks
    .filter(t => !t.completed)
    .map(t => ({
      id: 'task-' + t.id,
      icon: '○',
      label: t.title,
      desc: new Date(t.time).toLocaleString([], { dateStyle:'short', timeStyle:'short' }) + ' · ' + (t.duration||30) + 'm',
      group: 'Tasks',
      task: t,
      subCommands: [
        { label:'Focus',    action:() => { dispatch(startFocusMode(t.id)); window.api?.startFocus(t.id); onClose() }},
        { label:'Edit',     action:() => { onClose(); onEditTask(t) }},
        { label:'Complete', action:() => { dispatch(toggleComplete(t)); setTimeout(()=>dispatch(fetchTasks()),300); onClose() }},
        { label:'Delete',   action:() => { dispatch(deleteTask(t.id)); onClose() }},
      ],
    }))

  const all = [...staticCommands, ...taskCommands]

  const filtered = useMemo(() => {
    if (!query) return all
    const q = query.toLowerCase()
    return all.filter(c =>
      c.label.toLowerCase().includes(q) ||
      (c.desc||'').toLowerCase().includes(q)
    )
  }, [query, tasks, theme])

  const [expandedTask, setExpandedTask] = useState(null)

  useEffect(() => { setSelected(0) }, [query])

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => Math.min(s+1, filtered.length-1)) }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setSelected(s => Math.max(s-1, 0)) }
    if (e.key === 'Escape')    { onClose() }
    if (e.key === 'Enter') {
      e.preventDefault()
      const cmd = filtered[selected]
      if (!cmd) return
      if (cmd.subCommands) {
        setExpandedTask(expandedTask === cmd.id ? null : cmd.id)
      } else {
        cmd.action()
      }
    }
  }

  // Scroll selected into view
  useEffect(() => {
    const el = listRef.current?.children[selected]
    el?.scrollIntoView({ block:'nearest' })
  }, [selected])

  return (
    <motion.div
      initial={{ opacity:0 }}
      animate={{ opacity:1 }}
      exit={{ opacity:0 }}
      onClick={onClose}
      style={{
        position:'fixed', inset:0, zIndex:2000,
        background:'rgba(15,14,12,0.55)',
        backdropFilter:'blur(6px)',
        display:'flex', alignItems:'flex-start', justifyContent:'center',
        paddingTop:'15vh',
      }}
    >
      <motion.div
        initial={{ scale:0.94, opacity:0, y:-12 }}
        animate={{ scale:1, opacity:1, y:0 }}
        exit={{ scale:0.94, opacity:0, y:-12 }}
        transition={{ type:'spring', damping:28, stiffness:380 }}
        onClick={e => e.stopPropagation()}
        style={{
          width:560, maxHeight:'60vh',
          background:'var(--bg-0)',
          border:'1px solid var(--border-hover)',
          borderRadius:18,
          boxShadow:'0 24px 80px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.06) inset',
          overflow:'hidden',
          display:'flex', flexDirection:'column',
        }}
      >
        {/* Input */}
        <div style={{
          display:'flex', alignItems:'center', gap:10,
          padding:'14px 18px',
          borderBottom:'1px solid var(--border)',
        }}>
          <span style={{ fontSize:18, opacity:0.5 }}>⌘</span>
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Type a command or search tasks…"
            style={{
              flex:1, fontSize:15, color:'var(--text-1)',
              background:'transparent',
            }}
          />
          {query && (
            <button onClick={() => setQuery('')}
              style={{ fontSize:13, color:'var(--text-3)', padding:'2px 6px',
                borderRadius:6, background:'var(--bg-2)' }}>
              Clear
            </button>
          )}
          <kbd style={{ fontSize:10, padding:'2px 6px', borderRadius:5,
            background:'var(--bg-2)', border:'1px solid var(--border)',
            color:'var(--text-3)' }}>Esc</kbd>
        </div>

        {/* Results */}
        <div ref={listRef} style={{ overflowY:'auto', padding:'6px 0', flex:1 }}>
          {filtered.length === 0 && (
            <div style={{ textAlign:'center', padding:'28px', color:'var(--text-3)', fontSize:13 }}>
              No results for "{query}"
            </div>
          )}

          {filtered.map((cmd, i) => (
            <div key={cmd.id}>
              <div
                onClick={() => cmd.subCommands ? setExpandedTask(expandedTask===cmd.id?null:cmd.id) : cmd.action()}
                onMouseEnter={() => setSelected(i)}
                style={{
                  display:'flex', alignItems:'center', gap:12,
                  padding:'9px 16px', cursor:'pointer',
                  background: i===selected ? 'var(--accent-light)' : 'transparent',
                  borderLeft: i===selected ? '2px solid var(--accent)' : '2px solid transparent',
                  transition:'all 0.1s',
                }}
              >
                <span style={{ fontSize:15, width:22, textAlign:'center', flexShrink:0 }}>{cmd.icon}</span>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:500, color:'var(--text-1)' }}>{cmd.label}</div>
                  {cmd.desc && (
                    <div style={{ fontSize:11, color:'var(--text-3)', marginTop:1 }}>{cmd.desc}</div>
                  )}
                </div>
                {cmd.subCommands && (
                  <span style={{ fontSize:11, color:'var(--text-3)', marginLeft:'auto' }}>
                    {expandedTask===cmd.id ? '▾' : '▸'} actions
                  </span>
                )}
                {i===selected && !cmd.subCommands && (
                  <kbd style={{ fontSize:9, padding:'1px 5px', borderRadius:4,
                    background:'var(--bg-2)', border:'1px solid var(--border)',
                    color:'var(--text-3)', flexShrink:0 }}>↵</kbd>
                )}
              </div>

              {/* Sub-commands for tasks */}
              <AnimatePresence>
                {cmd.subCommands && expandedTask === cmd.id && (
                  <motion.div
                    initial={{ height:0, opacity:0 }}
                    animate={{ height:'auto', opacity:1 }}
                    exit={{ height:0, opacity:0 }}
                    style={{ overflow:'hidden', background:'var(--bg-1)' }}
                  >
                    <div style={{ display:'flex', gap:6, padding:'8px 16px 8px 50px', flexWrap:'wrap' }}>
                      {cmd.subCommands.map(sub => (
                        <button key={sub.label} onClick={sub.action}
                          style={{
                            padding:'5px 14px', borderRadius:100, fontSize:12, fontWeight:500,
                            background:'var(--bg-0)', color:'var(--text-2)',
                            border:'1px solid var(--border)', transition:'all 0.12s',
                          }}
                          onMouseEnter={e => e.target.style.borderColor='var(--accent)'}
                          onMouseLeave={e => e.target.style.borderColor='var(--border)'}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>

        {/* Footer hint */}
        <div style={{
          padding:'8px 16px', borderTop:'1px solid var(--border)',
          display:'flex', gap:12, fontSize:10, color:'var(--text-3)',
        }}>
          <span><kbd style={kbdSm}>↑↓</kbd> navigate</span>
          <span><kbd style={kbdSm}>↵</kbd> select</span>
          <span><kbd style={kbdSm}>Esc</kbd> close</span>
        </div>
      </motion.div>
    </motion.div>
  )
}

const kbdSm = {
  fontSize:9, padding:'1px 4px', borderRadius:3,
  background:'var(--bg-2)', border:'1px solid var(--border)',
  color:'var(--text-3)', marginRight:3,
}
