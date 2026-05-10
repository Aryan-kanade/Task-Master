import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSelector } from 'react-redux'

// in-memory fortune cache
let _fortuneCache = {}
const FALLBACK = [
  "Your tasks await, but so does a great cup of coffee. Prioritize accordingly.",
  "The best time to start was yesterday. The second best time is right now.",
  "A focused hour beats a distracted day. Choose your window wisely.",
  "Complete one hard thing before noon and the afternoon takes care of itself.",
  "Your future self is watching. Make them proud today.",
  "Ship something imperfect today. Perfect ships never sail.",
  "The task you're avoiding is usually the one that matters most.",
  "Progress, not perfection. One step forward is still forward.",
  "Clarity comes from action, not thought. Start before you're ready.",
  "Energy follows attention. Put your attention where it matters most.",
  "Done is better than perfect — but done well beats both.",
  "Momentum is everything. Keep the streak alive.",
  "The hardest part is starting. You've already done it before.",
  "Small wins compound. Celebrate every checkmark.",
  "Protect your focus like it's your most valuable asset — because it is.",
]
const FALLBACK_REST = [
  "Rest is not wasted time. It's the fuel for tomorrow's fire.",
  "An empty schedule is full of possibility. Use it wisely.",
  "Planning today makes tomorrow effortless. Think ahead.",
  "The best productivity hack is knowing when to stop.",
  "Recharge now so you can sprint when it matters.",
  "Empty space on your calendar is not failure — it's breathing room.",
  "Great work starts with great rest. Honour the pause.",
]

function todayKey() { return new Date().toISOString().split('T')[0] }

export function DailyFortune({ show, onClose }) {
  const tasks = useSelector(s => s.tasks.items)
  const [fortune, setFortune] = useState('')
  const [loading, setLoading] = useState(false)
  const [flipped, setFlipped] = useState(false)

  useEffect(() => {
    if (!show) return
    setFlipped(false)
    // Check cache
    try {
      const cached = _fortuneCache
      if (cached.date === todayKey() && cached.text) {
        setFortune(cached.text)
        return
      }
    } catch {}
    generateFortune()
  }, [show])

  async function generateFortune() {
    setLoading(true)
    const today = tasks.filter(t => {
      const d = new Date(t.time)
      const n = new Date()
      return d.toDateString() === n.toDateString()
    })

    // Pick fortune based on today's date + task count for variety
    const pool = today.length === 0 ? FALLBACK_REST : FALLBACK
    const idx = (new Date().getDate() * 3 + today.length * 7 + Math.floor(Math.random() * pool.length)) % pool.length
    const text = pool[idx]
    setFortune(text)
    _fortuneCache = { date: todayKey(), text }
    setLoading(false)
  }

  if (!show) return null

  return (
    <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
      onClick={onClose}
      style={{
        position:'fixed', inset:0, zIndex:700,
        background:'rgba(15,14,12,0.65)', backdropFilter:'blur(10px)',
        display:'flex', alignItems:'center', justifyContent:'center',
      }}
    >
      <motion.div initial={{scale:0.85,y:20,rotateX:15}} animate={{scale:1,y:0,rotateX:0}}
        exit={{scale:0.85,y:20}} transition={{type:'spring',damping:22,stiffness:300}}
        onClick={e=>e.stopPropagation()}
        style={{ perspective:1000 }}
      >
        {/* Fortune card */}
        <div style={{
          width:400, background:'var(--bg-0)',
          border:'1px solid var(--border-hover)',
          borderRadius:24, overflow:'hidden',
          boxShadow:'var(--shadow-lg), 0 0 60px rgba(196,149,106,0.1)',
        }}>
          {/* Top decoration */}
          <div style={{
            background:'linear-gradient(135deg, var(--accent), var(--accent-2))',
            padding:'28px 32px 24px', textAlign:'center', position:'relative',
          }}>
            <div style={{ fontSize:44, marginBottom:8 }}>🔮</div>
            <h2 style={{ fontFamily:'var(--font-serif)', fontStyle:'italic',
              fontSize:20, color:'#fff', margin:0 }}>Daily Fortune</h2>
            <p style={{ fontSize:11, color:'rgba(255,255,255,0.7)', marginTop:4 }}>
              {new Date().toLocaleDateString([], { weekday:'long', month:'long', day:'numeric' })}
            </p>
            <button onClick={onClose}
              style={{ position:'absolute', top:14, right:16, fontSize:16,
                color:'rgba(255,255,255,0.6)', background:'none', border:'none', cursor:'pointer' }}>
              ✕
            </button>
          </div>

          <div style={{ padding:'28px 32px 32px', textAlign:'center' }}>
            {loading ? (
              <div style={{ padding:'20px 0' }}>
                <motion.div
                  animate={{ rotate:360 }}
                  transition={{ repeat:Infinity, duration:1.5, ease:'linear' }}
                  style={{ fontSize:32, display:'inline-block', marginBottom:12 }}>
                  ✨
                </motion.div>
                <p style={{ fontSize:13, color:'var(--text-3)' }}>Reading your fortune…</p>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div key={fortune}
                  initial={{ opacity:0, y:10 }}
                  animate={{ opacity:1, y:0 }}
                  exit={{ opacity:0, y:-10 }}
                >
                  {/* Decorative quote marks */}
                  <div style={{ fontSize:48, color:'var(--accent)', opacity:0.2,
                    lineHeight:1, marginBottom:-8, fontFamily:'Georgia,serif' }}>"</div>
                  <p style={{
                    fontFamily:'var(--font-serif)', fontStyle:'italic',
                    fontSize:17, color:'var(--text-1)', lineHeight:1.7,
                    margin:'0 0 8px',
                  }}>
                    {fortune}
                  </p>
                  <div style={{ fontSize:48, color:'var(--accent)', opacity:0.2,
                    lineHeight:1, marginTop:-8, fontFamily:'Georgia,serif',
                    transform:'rotate(180deg)', display:'block' }}>"</div>
                </motion.div>
              </AnimatePresence>
            )}

            <div style={{ marginTop:24, display:'flex', gap:10, justifyContent:'center' }}>
              <button onClick={generateFortune} disabled={loading}
                style={{
                  padding:'9px 20px', borderRadius:100, fontSize:12, fontWeight:600,
                  background:'var(--accent-light)', color:'var(--accent)',
                  border:'1px solid rgba(139,111,71,0.25)',
                }}>
                ✨ New Fortune
              </button>
              <button onClick={onClose}
                style={{
                  padding:'9px 20px', borderRadius:100, fontSize:12, fontWeight:600,
                  background:'var(--bg-2)', color:'var(--text-2)',
                  border:'1px solid var(--border)',
                }}>
                Go conquer the day →
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
