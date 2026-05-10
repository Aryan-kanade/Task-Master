import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSelector, useDispatch } from 'react-redux'
import { startFocusMode } from '../store/tasksSlice'
import { playDing } from '../utils/sound'

const PRIORITY_COLORS = { low:'#5a8a5a', medium:'#c4a028', high:'#c47028', critical:'#b84040' }

function playSlotSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    // Rapid clicks like a slot machine
    for (let i = 0; i < 12; i++) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = ctx.currentTime + i * 0.08
      osc.frequency.setValueAtTime(200 + Math.random() * 300, t)
      gain.gain.setValueAtTime(0.15, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
      osc.connect(gain); gain.connect(ctx.destination)
      osc.start(t); osc.stop(t + 0.05)
    }
    // Final reveal sound
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const t = ctx.currentTime + 12 * 0.08
    osc.type = 'sine'
    osc.frequency.setValueAtTime(440, t)
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.3)
    gain.gain.setValueAtTime(0.3, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6)
    osc.connect(gain); gain.connect(ctx.destination)
    osc.start(t); osc.stop(t + 0.6)
  } catch(e) {}
}

export function TaskRoulette({ onClose }) {
  const dispatch = useDispatch()
  const tasks = useSelector(s => s.tasks.items).filter(t => !t.completed)
  const [count,       setCount]       = useState(Math.min(tasks.length, 3))
  const [spinning,    setSpinning]    = useState(false)
  const [spinIndex,   setSpinIndex]   = useState(0)
  const [picked,      setPicked]      = useState(null)
  const [phase,       setPhase]       = useState('idle') // idle | spinning | reveal
  const spinRef = useRef(null)

  function spin() {
    if (tasks.length === 0 || spinning) return
    setPhase('spinning')
    setSpinning(true)
    setPicked(null)
    playSlotSound()

    const total = 40
    let i = 0
    spinRef.current = setInterval(() => {
      setSpinIndex(Math.floor(Math.random() * tasks.length))
      i++
      if (i >= total) {
        clearInterval(spinRef.current)
        // Pick random from top N tasks by priority
        const pool = [...tasks]
          .sort((a,b) => {
            const order = { critical:0, high:1, medium:2, low:3 }
            return order[a.priority] - order[b.priority]
          })
          .slice(0, count || tasks.length)
        const winner = pool[Math.floor(Math.random() * pool.length)]
        setSpinIndex(tasks.indexOf(winner))
        setPicked(winner)
        setPhase('reveal')
        setSpinning(false)
      }
    }, 80)
  }

  useEffect(() => () => clearInterval(spinRef.current), [])

  const displayTask = phase === 'spinning'
    ? tasks[spinIndex % tasks.length]
    : picked

  return (
    <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
      onClick={onClose}
      style={{
        position:'fixed', inset:0, zIndex:700,
        background:'rgba(15,14,12,0.7)', backdropFilter:'blur(8px)',
        display:'flex', alignItems:'center', justifyContent:'center',
      }}
    >
      <motion.div initial={{scale:0.88,y:20}} animate={{scale:1,y:0}} exit={{scale:0.88,y:20}}
        onClick={e=>e.stopPropagation()}
        style={{
          width:480, background:'var(--bg-0)',
          border:'1px solid var(--border-hover)',
          borderRadius:28, overflow:'hidden',
          boxShadow:'var(--shadow-lg)',
        }}
      >
        {/* Header */}
        <div style={{
          background:'linear-gradient(135deg, var(--accent), var(--accent-2))',
          padding:'24px 28px 20px', position:'relative',
        }}>
          <button onClick={onClose}
            style={{ position:'absolute', top:14, right:16, fontSize:14,
              color:'rgba(255,255,255,0.7)', background:'none', border:'none', cursor:'pointer' }}>✕</button>
          <div style={{ fontSize:36, marginBottom:8 }}>🎰</div>
          <h2 style={{ fontFamily:'var(--font-serif)', fontStyle:'italic',
            fontSize:22, color:'#fff', margin:0 }}>Task Roulette</h2>
          <p style={{ fontSize:13, color:'rgba(255,255,255,0.75)', marginTop:4 }}>
            Can't decide? Let fate choose for you.
          </p>
        </div>

        <div style={{ padding:'24px 28px 28px' }}>
          {tasks.length === 0 ? (
            <div style={{ textAlign:'center', padding:'32px 0', color:'var(--text-3)' }}>
              <div style={{ fontSize:40, marginBottom:12 }}>🎉</div>
              <p style={{ fontSize:15, fontWeight:500 }}>No tasks left! You're all done.</p>
            </div>
          ) : (
            <>
              {/* Count selector */}
              <div style={{ marginBottom:20 }}>
                <p style={{ fontSize:11, fontWeight:700, color:'var(--text-3)',
                  textTransform:'uppercase', letterSpacing:0.8, marginBottom:10 }}>
                  Pick from top
                </p>
                <div style={{ display:'flex', gap:6 }}>
                  {[1,2,3,5,'All'].map(n => {
                    const val = n === 'All' ? tasks.length : Math.min(n, tasks.length)
                    return (
                      <button key={n} onClick={() => setCount(val)}
                        style={{
                          flex:1, padding:'7px 0', borderRadius:100,
                          fontSize:13, fontWeight:600,
                          background: count===val ? 'var(--accent)' : 'var(--bg-2)',
                          color: count===val ? '#fff' : 'var(--text-2)',
                          border:`1px solid ${count===val?'var(--accent)':'var(--border)'}`,
                          transition:'all 0.15s',
                        }}>
                        {n}
                      </button>
                    )
                  })}
                </div>
                <p style={{ fontSize:11, color:'var(--text-3)', marginTop:6 }}>
                  tasks by priority ({tasks.length} active total)
                </p>
              </div>

              {/* Slot window */}
              <div style={{
                height:110, borderRadius:16, overflow:'hidden',
                background:'var(--bg-2)', border:'2px solid var(--border)',
                position:'relative', marginBottom:20,
              }}>
                {/* Slot lines */}
                <div style={{ position:'absolute', top:'33%', left:0, right:0,
                  height:1, background:'var(--border)', zIndex:2 }}/>
                <div style={{ position:'absolute', top:'66%', left:0, right:0,
                  height:1, background:'var(--border)', zIndex:2 }}/>

                <AnimatePresence mode="wait">
                  {displayTask ? (
                    <motion.div
                      key={phase==='spinning' ? spinIndex : 'picked'}
                      initial={{ y: phase==='spinning' ? -40 : 20, opacity:0 }}
                      animate={{ y:0, opacity:1 }}
                      exit={{ y: phase==='spinning' ? 40 : -20, opacity:0 }}
                      transition={{ duration: phase==='spinning' ? 0.06 : 0.4 }}
                      style={{
                        height:'100%', display:'flex', flexDirection:'column',
                        alignItems:'center', justifyContent:'center', padding:'0 20px',
                        gap:6,
                      }}
                    >
                      <div style={{
                        display:'flex', alignItems:'center', gap:8,
                      }}>
                        <div style={{
                          width:10, height:10, borderRadius:'50%',
                          background: PRIORITY_COLORS[displayTask.priority],
                          boxShadow:`0 0 8px ${PRIORITY_COLORS[displayTask.priority]}`,
                          flexShrink:0,
                        }}/>
                        <span style={{
                          fontSize: phase==='reveal' ? 18 : 15,
                          fontWeight:700, color:'var(--text-1)',
                          textAlign:'center', transition:'font-size 0.3s',
                        }}>
                          {displayTask.title}
                        </span>
                      </div>
                      <div style={{ display:'flex', gap:10, fontSize:12, color:'var(--text-3)' }}>
                        <span>{new Date(displayTask.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</span>
                        <span>·</span>
                        <span>{displayTask.duration||30}m</span>
                        <span>·</span>
                        <span style={{ color:PRIORITY_COLORS[displayTask.priority], fontWeight:600 }}>
                          {displayTask.priority}
                        </span>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div key="empty"
                      style={{ height:'100%', display:'flex', alignItems:'center',
                        justifyContent:'center', color:'var(--text-3)', fontSize:14 }}>
                      Hit spin to pick a task
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Glow on reveal */}
                {phase==='reveal' && (
                  <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
                    style={{
                      position:'absolute', inset:0, borderRadius:14,
                      border:`2px solid ${PRIORITY_COLORS[picked?.priority||'medium']}`,
                      boxShadow:`inset 0 0 20px ${PRIORITY_COLORS[picked?.priority||'medium']}22`,
                      pointerEvents:'none',
                    }}/>
                )}
              </div>

              {/* Actions */}
              {phase !== 'reveal' ? (
                <button onClick={spin} disabled={spinning}
                  style={{
                    width:'100%', padding:'13px', borderRadius:100,
                    background: spinning
                      ? 'var(--bg-3)'
                      : 'linear-gradient(135deg, var(--accent), var(--accent-2))',
                    color: spinning ? 'var(--text-3)' : '#fff',
                    fontSize:15, fontWeight:700,
                    boxShadow: spinning ? 'none' : '0 4px 20px rgba(139,111,71,0.35)',
                    transition:'all 0.2s',
                    letterSpacing:0.3,
                  }}>
                  {spinning ? '🎰 Spinning…' : '🎰 Spin!'}
                </button>
              ) : (
                <div style={{ display:'flex', gap:10 }}>
                  <button onClick={() => { dispatch(startFocusMode(picked.id)); window.api?.startFocus(picked.id); onClose() }}
                    style={{
                      flex:2, padding:'12px', borderRadius:100,
                      background:'var(--green)', color:'#fff',
                      fontSize:14, fontWeight:700,
                      boxShadow:'0 4px 16px rgba(90,138,90,0.35)',
                    }}>
                    ▶ Focus on this!
                  </button>
                  <button onClick={() => setPhase('idle')}
                    style={{
                      flex:1, padding:'12px', borderRadius:100,
                      background:'var(--bg-2)', color:'var(--text-2)',
                      border:'1px solid var(--border)', fontSize:14, fontWeight:600,
                    }}>
                    🎰 Respin
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
