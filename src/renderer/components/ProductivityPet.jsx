import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSelector } from 'react-redux'

const STORAGE_KEY = 'tm_pet_v1'

let _petCache = null
function loadPet() { return _petCache }
function savePet(p) { _petCache = p }
function createPet() {
  return {
    name: 'Buddy',
    happiness: 80, energy: 80,
    level: 1, xp: 0,
    totalCompleted: 0,
    lastSeen: Date.now(),
  }
}

// ── Emoji expression sets by mood ──────────────────────────────────────────
const MOOD_EMOJIS = {
  excited: ['🤩', '😆', '🥳', '🎉'],
  happy:   ['😊', '😄', '🙂', '😁'],
  neutral: ['😐', '🤔', '😶', '🫤'],
  sad:     ['😢', '😟', '🥺', '😔'],
  sleepy:  ['😴', '🥱', '💤', '😪'],
}

// Action sequences: each step is { emoji, label, dur(ms) }
const ACTIONS = {
  dance: [
    { emoji: '🕺', label: 'Dancing!',   dur: 500 },
    { emoji: '💃', label: 'Boogie!',    dur: 500 },
    { emoji: '🎵', label: '♪ ♫',        dur: 500 },
    { emoji: '🕺', label: 'Grooving!',  dur: 500 },
    { emoji: '🎶', label: '♩ ♪ ♫',      dur: 500 },
    { emoji: '🥳', label: 'Woohoo!',    dur: 600 },
  ],
  wave: [
    { emoji: '👋', label: 'Heyy!',      dur: 600 },
    { emoji: '🤗', label: 'Hug time!',  dur: 700 },
    { emoji: '😊', label: 'Hi there!',  dur: 500 },
    { emoji: '👋', label: 'Bye!',       dur: 500 },
  ],
  sleep: [
    { emoji: '😴', label: 'Zzz...',     dur: 800 },
    { emoji: '💤', label: 'Zzzzz...',   dur: 900 },
    { emoji: '😴', label: 'Snoozing',   dur: 800 },
    { emoji: '💤', label: 'Deep sleep', dur: 900 },
    { emoji: '🥱', label: 'Waking up!', dur: 700 },
    { emoji: '😊', label: 'Refreshed!', dur: 600 },
  ],
  celebrate: [
    { emoji: '🎉', label: 'Yay!!',      dur: 400 },
    { emoji: '🥳', label: 'Woohoo!',    dur: 400 },
    { emoji: '🎊', label: 'Amazing!',   dur: 400 },
    { emoji: '⭐', label: 'Star!',      dur: 400 },
    { emoji: '🏆', label: 'Champion!',  dur: 500 },
    { emoji: '🎉', label: "Let's go!",  dur: 500 },
  ],
  exercise: [
    { emoji: '🏃', label: 'Running!',   dur: 400 },
    { emoji: '💪', label: 'Strong!',    dur: 500 },
    { emoji: '🏋️', label: 'Lifting!',   dur: 500 },
    { emoji: '🤸', label: 'Stretch!',   dur: 500 },
    { emoji: '😤', label: 'Push it!',   dur: 400 },
    { emoji: '💪', label: 'Done!',      dur: 600 },
  ],
  think: [
    { emoji: '🤔', label: 'Hmm...',     dur: 700 },
    { emoji: '💭', label: 'Thinking..', dur: 800 },
    { emoji: '🧠', label: 'Big brain!', dur: 700 },
    { emoji: '💡', label: 'Idea!',      dur: 600 },
    { emoji: '😄', label: 'Got it!',    dur: 600 },
  ],
  eat: [
    { emoji: '😋', label: 'Hungry!',    dur: 500 },
    { emoji: '🍕', label: 'Nom nom!',   dur: 600 },
    { emoji: '😋', label: 'So good!',   dur: 500 },
    { emoji: '🍖', label: 'Munching!',  dur: 600 },
    { emoji: '😊', label: 'Full!',      dur: 600 },
  ],
  love: [
    { emoji: '🥰', label: 'Aww!',       dur: 600 },
    { emoji: '💕', label: 'Love ya!',   dur: 600 },
    { emoji: '💖', label: '❤️',          dur: 600 },
    { emoji: '🤗', label: 'Hugs!',      dur: 700 },
  ],
}

const MOOD_COLORS = {
  happy: '#5a8a5a', excited: '#c4a028',
  neutral: '#8b6f47', sad: '#b84040', sleepy: '#6366f1',
}

function getMood(pet) {
  if (pet.happiness < 20) return 'sad'
  if (pet.energy < 20)    return 'sleepy'
  if (pet.happiness > 85) return 'excited'
  if (pet.happiness > 60) return 'happy'
  return 'neutral'
}

function getMoodEmoji(pet, tick) {
  const mood = getMood(pet)
  const arr = MOOD_EMOJIS[mood]
  return arr[tick % arr.length]
}

function xpForLevel(lvl) { return lvl * 5 }

function petSound(action) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const t = ctx.currentTime
    if (action === 'click') {
      const osc = ctx.createOscillator(), gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(520, t)
      osc.frequency.exponentialRampToValueAtTime(780, t + 0.08)
      osc.frequency.exponentialRampToValueAtTime(480, t + 0.22)
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.25, t + 0.04)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32)
      osc.connect(gain); gain.connect(ctx.destination)
      osc.start(t); osc.stop(t + 0.35)
    } else if (action === 'pet') {
      for (let i = 0; i < 4; i++) {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.type = 'sine'; o.frequency.value = 28 + i * 4
        g.gain.setValueAtTime(0.1, t + i * 0.07)
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.22)
        o.connect(g); g.connect(ctx.destination)
        o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.25)
      }
    } else if (action === 'feed') {
      for (let i = 0; i < 3; i++) {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.type = 'sine'; o.frequency.value = 400 + i * 60
        g.gain.setValueAtTime(0.12, t + i * 0.13)
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.13 + 0.09)
        o.connect(g); g.connect(ctx.destination)
        o.start(t + i * 0.13); o.stop(t + i * 0.13 + 0.1)
      }
    } else if (action === 'level') {
      const notes = [523, 659, 784, 1047]
      notes.forEach((freq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.type = 'sine'; o.frequency.value = freq
        g.gain.setValueAtTime(0.22, t + i * 0.13)
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.13 + 0.28)
        o.connect(g); g.connect(ctx.destination)
        o.start(t + i * 0.13); o.stop(t + i * 0.13 + 0.32)
      })
    } else if (action === 'dance') {
      const notes = [392, 440, 523, 440, 392]
      notes.forEach((freq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.type = 'square'; o.frequency.value = freq
        g.gain.setValueAtTime(0.08, t + i * 0.1)
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.1 + 0.12)
        o.connect(g); g.connect(ctx.destination)
        o.start(t + i * 0.1); o.stop(t + i * 0.1 + 0.14)
      })
    }
  } catch (e) {}
}

function StatBar({ label, value, color, display }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-3)', marginBottom: 4 }}>
        <span>{label}</span>
        <span style={{ fontWeight: 600, color: 'var(--text-2)' }}>{display}</span>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: 'var(--bg-3)', overflow: 'hidden' }}>
        <motion.div
          animate={{ width: `${Math.min(100, value)}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          style={{ height: '100%', borderRadius: 3, background: color }}
        />
      </div>
    </div>
  )
}

// ── Roaming sprite ─────────────────────────────────────────────────────────
function RoamingPet({ pet, mood, joyPop, activeEmoji, actionLabel, onClickPet }) {
  const [pos, setPos]       = useState({ x: 160, y: window.innerHeight - 130 })
  const [target, setTarget] = useState(null)
  const [facing, setFacing] = useState(1)
  const [idle, setIdle]     = useState(false)
  const [tick, setTick]     = useState(0)
  const posRef = useRef({ x: 160, y: window.innerHeight - 130 })
  const rafRef = useRef()
  const color  = MOOD_COLORS[mood] || '#8b6f47'
  const speed  = activeEmoji ? 0 : mood === 'excited' ? 2.4 : mood === 'sleepy' ? 0.3 : 1.1

  const pickTarget = useCallback(() => {
    setIdle(false)
    const mx = 70, my = 80
    const nx = mx + Math.random() * (window.innerWidth  - mx * 2)
    const ny = my + Math.random() * (window.innerHeight - my * 2 - 56)
    setFacing(nx >= posRef.current.x ? 1 : -1)
    setTarget({ x: nx, y: ny })
  }, [])

  useEffect(() => { setTimeout(pickTarget, 800) }, [])

  useEffect(() => {
    if (!target || activeEmoji) return
    const step = () => {
      const p = posRef.current
      const dx = target.x - p.x, dy = target.y - p.y
      const dist = Math.sqrt(dx * dx + dy * dy)
      if (dist < 2) {
        setIdle(true)
        setTimeout(pickTarget, 1400 + Math.random() * 3600)
        return
      }
      const nx = p.x + (dx / dist) * speed
      const ny = p.y + (dy / dist) * speed
      posRef.current = { x: nx, y: ny }
      setPos({ x: nx, y: ny })
      rafRef.current = requestAnimationFrame(step)
    }
    rafRef.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafRef.current)
  }, [target, speed, activeEmoji])

  useEffect(() => {
    const iv = setInterval(() => setTick(t => t + 1), 2800)
    return () => clearInterval(iv)
  }, [])

  const displayEmoji = activeEmoji || getMoodEmoji(pet, tick)

  const spriteAnim = activeEmoji
    ? { scale: [1, 1.3, 0.9, 1.2, 1], rotate: [0, -15, 15, -8, 0] }
    : joyPop
    ? { scale: [1, 1.45, 1], rotate: [0, -12, 12, -6, 0] }
    : idle
    ? { y: [0, -6, 0] }
    : { x: [0, facing * 2, -facing * 0.8, 0] }

  const spriteTrans = activeEmoji
    ? { duration: 0.4, repeat: Infinity, ease: 'easeInOut' }
    : joyPop
    ? { duration: 0.55 }
    : idle
    ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
    : { duration: 0.38, repeat: Infinity, ease: 'easeInOut' }

  return (
    <motion.div
      onClick={() => { petSound('click'); onClickPet() }}
      style={{
        position: 'fixed',
        left: pos.x - 40,
        top:  pos.y - 40,
        zIndex: 18,
        cursor: 'pointer',
        userSelect: 'none',
        pointerEvents: 'all',
      }}
      title={`${pet.name} — click to interact`}
    >
      {/* speech bubble */}
      <AnimatePresence>
        {(joyPop || actionLabel) && (
          <motion.div
            key={joyPop || actionLabel}
            initial={{ opacity: 0, y: 4, scale: 0.8 }}
            animate={{ opacity: 1, y: -10, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.7 }}
            style={{
              position: 'absolute', bottom: '100%', left: '50%',
              transform: 'translateX(-50%)',
              background: 'var(--bg-0)', border: `1.5px solid ${color}`,
              borderRadius: 12, padding: '4px 10px',
              fontSize: 11, color, fontWeight: 700,
              whiteSpace: 'nowrap',
              boxShadow: `0 2px 10px ${color}44`,
              marginBottom: 4, pointerEvents: 'none',
            }}
          >{joyPop || actionLabel}</motion.div>
        )}
      </AnimatePresence>

      <motion.div
        animate={spriteAnim}
        transition={spriteTrans}
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}
      >
        <div style={{
          position: 'relative',
          width: 72, height: 72,
          borderRadius: '50%',
          background: `radial-gradient(circle at 38% 35%, ${color}30, ${color}08)`,
          border: `2px solid ${color}55`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: `0 4px 20px ${color}55, 0 0 0 1px ${color}22`,
          backdropFilter: 'blur(4px)',
        }}>
          <span style={{ fontSize: 40, lineHeight: 1, display: 'block',
            filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.18))' }}>
            {displayEmoji}
          </span>
          <div style={{
            position: 'absolute', top: 2, right: 2,
            width: 10, height: 10, borderRadius: '50%',
            background: color, border: '2px solid white',
            boxShadow: `0 0 6px ${color}`,
          }} />
        </div>
        <div style={{
          textAlign: 'center', fontSize: 9, fontWeight: 700,
          color, marginTop: 3, letterSpacing: 0.3,
          textShadow: `0 0 8px ${color}99`,
          background: `${color}18`,
          padding: '1px 6px', borderRadius: 4,
        }}>
          {pet.name}
        </div>
      </motion.div>
    </motion.div>
  )
}

// ── Action button ──────────────────────────────────────────────────────────
function ActionBtn({ icon, label, color, onClick, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        gap: 3, padding: '10px 6px', borderRadius: 14, fontSize: 11,
        fontWeight: 600, cursor: disabled ? 'not-allowed' : 'pointer',
        background: `${color}15`, color,
        border: `1px solid ${color}33`,
        opacity: disabled ? 0.4 : 1,
        transition: 'all 0.15s', flex: 1,
      }}
      onMouseEnter={e => { if (!disabled) e.currentTarget.style.background = `${color}28` }}
      onMouseLeave={e => { e.currentTarget.style.background = `${color}15` }}
    >
      <span style={{ fontSize: 18 }}>{icon}</span>
      <span style={{ fontSize: 9, letterSpacing: 0.3, textTransform: 'uppercase' }}>{label}</span>
    </button>
  )
}

// ── Stats popup ────────────────────────────────────────────────────────────
function PetPopup({ pet, mood, message, onPet, onFeed, onAction, onClose, onReset, isPlaying }) {
  const color    = MOOD_COLORS[mood] || '#8b6f47'
  const xpPct    = (pet.xp / xpForLevel(pet.level)) * 100
  const moodEmoji = MOOD_EMOJIS[mood][0]

  const ref = useRef()
  useEffect(() => {
    function h(e) { if (ref.current && !ref.current.contains(e.target)) onClose() }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [onClose])

  const actionBtns = [
    { key: 'dance',     icon: '🕺', label: 'Dance',    color: '#c4a028' },
    { key: 'wave',      icon: '👋', label: 'Wave',     color: '#5a8a5a' },
    { key: 'celebrate', icon: '🎉', label: 'Party',    color: '#e84393' },
    { key: 'exercise',  icon: '💪', label: 'Exercise', color: '#f97316' },
    { key: 'think',     icon: '💡', label: 'Think',    color: '#6366f1' },
    { key: 'eat',       icon: '🍕', label: 'Eat',      color: '#5a8a5a' },
    { key: 'sleep',     icon: '😴', label: 'Sleep',    color: '#6366f1' },
    { key: 'love',      icon: '💕', label: 'Love',     color: '#e84393' },
  ]

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, scale: 0.88, y: 14 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.88, y: 14 }}
      style={{
        position: 'fixed', bottom: 80, right: 20,
        width: 304,
        background: 'var(--bg-0)',
        border: `1.5px solid ${color}44`,
        borderRadius: 24,
        boxShadow: `0 12px 48px rgba(0,0,0,0.22), 0 0 0 1px ${color}22`,
        padding: '20px 18px 16px',
        zIndex: 9999,
      }}
    >
      <button onClick={onClose} style={{
        position: 'absolute', top: 12, right: 14,
        width: 26, height: 26, borderRadius: '50%',
        background: 'var(--bg-3)', border: 'none',
        color: 'var(--text-3)', fontSize: 15, cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>×</button>

      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            style={{
              fontSize: 11, color,
              background: `${color}18`, border: `1px solid ${color}33`,
              padding: '5px 10px', borderRadius: 8,
              marginBottom: 12, textAlign: 'center', fontWeight: 600,
            }}
          >{message}</motion.div>
        )}
      </AnimatePresence>

      {/* avatar */}
      <div style={{ textAlign: 'center', marginBottom: 14 }}>
        <motion.div
          animate={isPlaying
            ? { scale: [1, 1.2, 0.9, 1.1, 1], rotate: [0, -10, 10, -5, 0] }
            : { y: [0, -5, 0] }
          }
          transition={isPlaying
            ? { duration: 0.5, repeat: Infinity }
            : { duration: 2.5, repeat: Infinity, ease: 'easeInOut' }
          }
          style={{ fontSize: 56, lineHeight: 1, marginBottom: 6 }}
        >
          {moodEmoji}
        </motion.div>
        <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-1)' }}>{pet.name}</div>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 5,
          fontSize: 11, fontWeight: 600, color,
          background: `${color}15`, padding: '3px 12px', borderRadius: 100,
        }}>
          {mood.charAt(0).toUpperCase() + mood.slice(1)}
          <span style={{ opacity: 0.4 }}>·</span>
          Lv.{pet.level}
        </div>
      </div>

      <StatBar label="❤️ Happiness" value={pet.happiness} color="#e84393" display={Math.round(pet.happiness)} />
      <StatBar label="⚡ Energy"    value={pet.energy}    color="#c4a028" display={Math.round(pet.energy)} />
      <StatBar label="✨ XP"        value={xpPct}         color={color}   display={`${pet.xp}/${xpForLevel(pet.level)}`} />

      <div style={{ fontSize: 11, color: 'var(--text-3)', textAlign: 'center', margin: '8px 0 14px' }}>
        🏆 {pet.totalCompleted} tasks completed
      </div>

      {/* Care buttons */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <ActionBtn icon="🤚" label="Pet"  color="#e84393" onClick={onPet}  disabled={isPlaying} />
        <ActionBtn icon="🍖" label="Feed" color="#5a8a5a" onClick={onFeed} disabled={isPlaying} />
      </div>

      {/* Play actions */}
      <div style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 700, letterSpacing: 0.5,
        textTransform: 'uppercase', marginBottom: 8, textAlign: 'center' }}>
        Play with {pet.name}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 12 }}>
        {actionBtns.map(a => (
          <ActionBtn
            key={a.key}
            icon={a.icon}
            label={a.label}
            color={a.color}
            onClick={() => onAction(a.key)}
            disabled={isPlaying}
          />
        ))}
      </div>

      <button onClick={onReset} style={{
        width: '100%', fontSize: 11, color: 'var(--text-3)',
        background: 'none', border: 'none', cursor: 'pointer', padding: '4px',
      }}>↺ Reset pet</button>
    </motion.div>
  )
}

// ── Main ───────────────────────────────────────────────────────────────────
export function ProductivityPet() {
  const completedTasks  = useSelector(s => s.tasks.items.filter(t => t.completed))
  const [pet,           setPet]         = useState(null)
  const [open,          setOpen]        = useState(false)
  const [message,       setMessage]     = useState('')
  const [joyPop,        setJoyPop]      = useState('')
  const [activeEmoji,   setActiveEmoji] = useState('')
  const [actionLabel,   setActionLabel] = useState('')
  const [isPlaying,     setIsPlaying]   = useState(false)
  const [tick,          setTick]        = useState(0)
  const prevCompleted   = useRef(0)
  const actionTimers    = useRef([])

  useEffect(() => {
    const saved = loadPet()
    if (saved) {
      const hoursAway = (Date.now() - saved.lastSeen) / 3600000
      const decay = Math.min(40, hoursAway * 3)
      setPet({ ...saved, happiness: Math.max(0, saved.happiness - decay), lastSeen: Date.now() })
    } else {
      const p = createPet(); setPet(p); savePet(p)
    }
    const iv = setInterval(() => setTick(t => t + 1), 2800)
    return () => clearInterval(iv)
  }, [])

  // Passive decay
  useEffect(() => {
    const iv = setInterval(() => {
      setPet(p => {
        if (!p) return p
        const u = { ...p, happiness: Math.max(0, p.happiness - 0.5), energy: Math.max(0, p.energy - 0.3), lastSeen: Date.now() }
        savePet(u); return u
      })
    }, 60000)
    return () => clearInterval(iv)
  }, [])

  // Task complete reaction
  useEffect(() => {
    if (!pet) { prevCompleted.current = completedTasks.length; return }
    if (completedTasks.length <= prevCompleted.current) { prevCompleted.current = completedTasks.length; return }
    const gained = completedTasks.length - prevCompleted.current
    prevCompleted.current = completedTasks.length
    setPet(p => {
      if (!p) return p
      const newXP = p.xp + gained * 10, needed = xpForLevel(p.level), lvlUp = newXP >= needed
      const u = {
        ...p,
        happiness:      Math.min(100, p.happiness + gained * 15),
        energy:         Math.min(100, p.energy    + gained * 5),
        xp:             lvlUp ? newXP - needed : newXP,
        level:          lvlUp ? p.level + 1 : p.level,
        totalCompleted: p.totalCompleted + gained,
      }
      savePet(u)
      const msg = lvlUp ? `🎉 Level ${u.level}!` : `+${gained * 15} happiness ❤️`
      if (lvlUp) petSound('level')
      flash(msg)
      setTimeout(() => runAction('celebrate'), 400)
      return u
    })
  }, [completedTasks.length])

  function flash(msg) {
    setMessage(msg); setJoyPop(msg)
    setTimeout(() => { setMessage(''); setJoyPop('') }, 2500)
  }

  function clearTimers() {
    actionTimers.current.forEach(clearTimeout)
    actionTimers.current = []
  }

  function runAction(key) {
    if (isPlaying) return
    clearTimers()
    const steps = ACTIONS[key]
    if (!steps) return
    setIsPlaying(true)
    if (key === 'dance') petSound('dance')

    let elapsed = 0
    steps.forEach(step => {
      const t1 = setTimeout(() => {
        setActiveEmoji(step.emoji)
        setActionLabel(step.label)
      }, elapsed)
      elapsed += step.dur
      actionTimers.current.push(t1)
    })

    const tEnd = setTimeout(() => {
      setActiveEmoji(''); setActionLabel(''); setIsPlaying(false)
    }, elapsed + 200)
    actionTimers.current.push(tEnd)

    setPet(p => {
      if (!p) return p
      const u = { ...p, happiness: Math.min(100, p.happiness + 8), energy: Math.max(0, p.energy - 4) }
      savePet(u); return u
    })
  }

  function petAction(action) {
    if (!pet) return
    petSound(action)
    setPet(p => {
      if (!p) return p
      const u = {
        ...p,
        happiness: Math.min(100, p.happiness + (action === 'pet'  ? 10 : 20)),
        energy:    Math.min(100, p.energy    + (action === 'feed' ? 25 :  5)),
      }
      savePet(u)
      flash(action === 'pet' ? `${p.name} loves it! 💕` : `${p.name} is munching! 🍖`)
      return u
    })
    if (action === 'pet')  runAction('love')
    if (action === 'feed') runAction('eat')
  }

  if (!pet) return null
  const mood = getMood(pet)

  return (
    <>
      {/* Nav button */}
      <button
        className="nav-btn"
        onClick={() => { petSound('click'); setOpen(o => !o) }}
        style={{
          color: MOOD_COLORS[mood],
          borderColor: `${MOOD_COLORS[mood]}55`,
          background: `${MOOD_COLORS[mood]}11`,
          fontSize: 14,
        }}
        title={`${pet.name} (${mood})`}
      >
        {MOOD_EMOJIS[mood][tick % MOOD_EMOJIS[mood].length]} {pet.name}
      </button>

      {/* Roaming sprite */}
      <RoamingPet
        pet={pet}
        mood={mood}
        joyPop={joyPop}
        activeEmoji={activeEmoji}
        actionLabel={actionLabel}
        onClickPet={() => setOpen(o => !o)}
      />

      {/* Stats popup */}
      <AnimatePresence>
        {open && (
          <PetPopup
            pet={pet}
            mood={mood}
            message={message}
            isPlaying={isPlaying}
            onPet={() => petAction('pet')}
            onFeed={() => petAction('feed')}
            onAction={runAction}
            onClose={() => setOpen(false)}
            onReset={() => {
              clearTimers(); setIsPlaying(false); setOpen(false)
              const p = createPet(); setPet(p); savePet(p)
            }}
          />
        )}
      </AnimatePresence>
    </>
  )
}
