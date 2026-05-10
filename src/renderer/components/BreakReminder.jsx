import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { playDing, playComplete } from '../utils/sound'

const PRESETS = [
  { label:'15m', value:15 },
  { label:'20m', value:20 },
  { label:'25m', value:25 },
  { label:'30m', value:30 },
  { label:'45m', value:45 },
  { label:'1h',  value:60 },
]

export function BreakReminder() {
  const [open,      setOpen]      = useState(false)
  const [minutes,   setMinutes]   = useState(25)
  const [active,    setActive]    = useState(false)
  const [remaining, setRemaining] = useState(0)
  const [breakTime, setBreakTime] = useState(false)
  const intervalRef = useRef(null)
  const panelRef    = useRef(null)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    function handler(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  // Countdown tick
  useEffect(() => {
    if (!active) { clearInterval(intervalRef.current); return }
    intervalRef.current = setInterval(() => {
      setRemaining(r => {
        if (r <= 1) {
          clearInterval(intervalRef.current)
          setActive(false)
          setBreakTime(true)
          playDing()
          window.api?.breakNotify?.()
          return 0
        }
        return r - 1
      })
    }, 1000)
    return () => clearInterval(intervalRef.current)
  }, [active])

  function start(mins) {
    const m = mins || minutes
    clearInterval(intervalRef.current)
    setRemaining(m * 60)
    setBreakTime(false)
    setActive(true)
    setOpen(false)
  }

  function stop() {
    clearInterval(intervalRef.current)
    setActive(false)
    setBreakTime(false)
    setRemaining(0)
  }

  function fmt(s) {
    const m = Math.floor(s/60), sec = s % 60
    return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`
  }

  const pct = (active && minutes > 0)
    ? Math.min(100, ((minutes*60 - remaining) / (minutes*60)) * 100)
    : 0

  return (
    <>
      <div ref={panelRef} style={{ position:'relative' }}>
        {/* Trigger button */}
        <button
          onClick={() => { if (active) stop(); else setOpen(o => !o) }}
          className="nav-btn"
          style={{
            color: active ? 'var(--green)' : breakTime ? 'var(--red)' : undefined,
            borderColor: active ? 'rgba(90,138,90,0.4)' : breakTime ? 'rgba(184,64,64,0.3)' : undefined,
            background: active ? 'rgba(90,138,90,0.08)' : breakTime ? 'rgba(184,64,64,0.08)' : undefined,
            position:'relative', overflow:'hidden', minWidth: active ? 88 : undefined,
          }}
        >
          {active && (
            <div style={{
              position:'absolute', bottom:0, left:0, height:2,
              width:`${pct}%`, background:'var(--green)', transition:'width 1s linear',
            }}/>
          )}
          {breakTime ? '⏸ Break!' : active ? `⏱ ${fmt(remaining)}` : '⏱ Break'}
        </button>

        {/* Dropdown */}
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity:0, y:-6, scale:0.97 }}
              animate={{ opacity:1, y:0, scale:1 }}
              exit={{ opacity:0, y:-6, scale:0.97 }}
              style={{
                position:'fixed', top:64, right:16,
                width:240, background:'var(--bg-0)',
                border:'1px solid var(--border-hover)',
                borderRadius:16, boxShadow:'var(--shadow-lg)',
                padding:'14px 14px 16px', zIndex:1000,
              }}
            >
              <p style={{ fontSize:11, fontWeight:700, color:'var(--text-3)',
                textTransform:'uppercase', letterSpacing:0.8, marginBottom:10 }}>
                ⏱ Break Reminder
              </p>
              <div style={{ display:'flex', flexWrap:'wrap', gap:5, marginBottom:12 }}>
                {PRESETS.map(p => (
                  <button key={p.value} onClick={() => setMinutes(p.value)}
                    style={{
                      padding:'5px 9px', borderRadius:100, fontSize:11, fontWeight:600,
                      background: minutes===p.value ? 'var(--accent)' : 'var(--bg-2)',
                      color: minutes===p.value ? '#fff' : 'var(--text-2)',
                      border:'1px solid var(--border)', transition:'all 0.12s',
                    }}>
                    {p.label}
                  </button>
                ))}
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:14 }}>
                <input type="number" value={minutes} min={1} max={240}
                  onChange={e => setMinutes(Math.max(1,Number(e.target.value)||25))}
                  style={{
                    width:56, padding:'6px 10px', borderRadius:9,
                    background:'var(--bg-2)', border:'1px solid var(--border)',
                    color:'var(--text-1)', fontSize:13, textAlign:'center',
                  }}
                />
                <span style={{ fontSize:12, color:'var(--text-3)' }}>custom min</span>
              </div>
              <button onClick={() => start()}
                style={{
                  width:'100%', padding:'9px', borderRadius:100,
                  background:'var(--accent)', color:'#fff',
                  fontSize:13, fontWeight:600,
                  boxShadow:'0 3px 12px rgba(139,111,71,0.3)',
                }}>
                ▶ Start {minutes}m timer
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Break overlay */}
      <AnimatePresence>
        {breakTime && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
            style={{
              position:'fixed', inset:0, zIndex:600,
              background:'rgba(15,14,12,0.75)', backdropFilter:'blur(12px)',
              display:'flex', alignItems:'center', justifyContent:'center',
            }}
          >
            <motion.div initial={{scale:0.85}} animate={{scale:1}} exit={{scale:0.85}}
              style={{
                textAlign:'center', padding:'52px 64px',
                background:'var(--bg-0)', border:'1px solid var(--border-hover)',
                borderRadius:28, boxShadow:'var(--shadow-lg)',
              }}
            >
              <div style={{ fontSize:64, marginBottom:12 }}>☕</div>
              <h2 style={{ fontFamily:'var(--font-serif)', fontSize:26, fontStyle:'italic',
                color:'var(--text-1)', marginBottom:8 }}>Break Time!</h2>
              <p style={{ fontSize:14, color:'var(--text-3)', marginBottom:32, lineHeight:1.7 }}>
                You worked for {minutes} minutes.<br/>Step away, stretch, drink some water.
              </p>
              <div style={{ display:'flex', gap:10, justifyContent:'center' }}>
                <button onClick={() => { setBreakTime(false); start(5) }}
                  style={{ padding:'10px 22px', borderRadius:100,
                    background:'var(--green)', color:'#fff',
                    fontSize:13, fontWeight:600 }}>
                  ▶ 5 min break timer
                </button>
                <button onClick={stop}
                  style={{ padding:'10px 22px', borderRadius:100,
                    background:'var(--bg-2)', color:'var(--text-2)',
                    border:'1px solid var(--border)', fontSize:13, fontWeight:600 }}>
                  ✕ Dismiss
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
