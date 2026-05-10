import React, { useState, useEffect, useRef } from 'react'
import ReactDOM from 'react-dom/client'
import { v4 as uuidv4 } from 'uuid'
import './styles/global.css'

const PRIORITY_COLORS = { low:'#5a8a5a', medium:'#c4a028', high:'#c47028', critical:'#b84040' }

function localNow() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0,16)
}

function QuickCaptureApp() {
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState('medium')
  const [time, setTime] = useState(localNow())
  const [saved, setSaved] = useState(false)
  const inputRef = useRef()

  useEffect(() => {
    inputRef.current?.focus()
    // Apply saved theme
    const theme = (() => { try { return localStorage.getItem('tm_theme') || 'light' } catch { return 'light' } })()
    document.documentElement.setAttribute('data-theme', theme)
  }, [])

  async function handleSubmit(e) {
    e?.preventDefault()
    if (!title.trim()) return
    const task = {
      id: uuidv4(), title: title.trim(),
      time: new Date(time).toISOString(),
      completed: false, notified: false,
      priority, duration: 30, repeatDays: [], notes: '',
    }
    await window.api?.createTask(task)
    setSaved(true)
    setTimeout(() => window.api?.closeQuickCapture?.(), 800)
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') window.api?.closeQuickCapture?.()
    if (e.key === 'Enter' && !e.shiftKey) handleSubmit()
  }

  return (
    <div style={{
      width:'100%', height:'100%',
      background:'var(--bg-0)',
      border:'1px solid var(--border-hover)',
      borderRadius:16,
      padding:20,
      display:'flex', flexDirection:'column', gap:12,
      fontFamily:"'Inter',system-ui,sans-serif",
    }}>
      {saved ? (
        <div style={{ flex:1, display:'flex', flexDirection:'column',
          alignItems:'center', justifyContent:'center', gap:8 }}>
          <div style={{ fontSize:32 }}>✓</div>
          <p style={{ fontSize:14, color:'var(--text-2)', fontWeight:500 }}>Task captured!</p>
        </div>
      ) : (
        <>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
            <span style={{
              fontFamily:"'Playfair Display',Georgia,serif",
              fontStyle:'italic', fontSize:15, color:'var(--accent)',
            }}>Quick Capture</span>
            <button onClick={() => window.api?.closeQuickCapture?.()}
              style={{ fontSize:13, color:'var(--text-3)', width:24, height:24,
                borderRadius:6, background:'var(--bg-2)',
                display:'flex', alignItems:'center', justifyContent:'center' }}>✕</button>
          </div>

          <input
            ref={inputRef}
            value={title}
            onChange={e => setTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="What do you need to do?"
            style={{
              width:'100%', padding:'10px 12px', borderRadius:10,
              background:'var(--bg-2)', border:'1px solid var(--border)',
              color:'var(--text-1)', fontSize:14,
            }}
          />

          <input
            type="datetime-local"
            value={time}
            onChange={e => setTime(e.target.value)}
            style={{
              width:'100%', padding:'8px 12px', borderRadius:10,
              background:'var(--bg-2)', border:'1px solid var(--border)',
              color:'var(--text-1)', fontSize:12, colorScheme:'light dark',
            }}
          />

          {/* Priority dots */}
          <div style={{ display:'flex', gap:8, alignItems:'center' }}>
            <span style={{ fontSize:11, color:'var(--text-3)', fontWeight:600,
              textTransform:'uppercase', letterSpacing:0.5 }}>Priority</span>
            {Object.entries(PRIORITY_COLORS).map(([p,c]) => (
              <button key={p} onClick={() => setPriority(p)}
                style={{
                  width:20, height:20, borderRadius:'50%', background:c,
                  border:'none', cursor:'pointer',
                  opacity: priority===p ? 1 : 0.3,
                  transform: priority===p ? 'scale(1.2)' : 'scale(1)',
                  transition:'all 0.15s',
                  outline: priority===p ? `2px solid ${c}` : 'none',
                  outlineOffset:2,
                }}
                title={p}
              />
            ))}
          </div>

          <button onClick={handleSubmit}
            disabled={!title.trim()}
            style={{
              padding:'10px', borderRadius:100, fontSize:13, fontWeight:600,
              background:'var(--accent)', color:'#fff',
              opacity: title.trim() ? 1 : 0.4,
              boxShadow:'0 3px 12px rgba(139,111,71,0.3)',
              transition:'all 0.15s',
            }}>
            Capture Task ↵
          </button>

          <p style={{ fontSize:10, color:'var(--text-3)', textAlign:'center' }}>
            Press Esc to close · Enter to save
          </p>
        </>
      )}
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(<QuickCaptureApp/>)
