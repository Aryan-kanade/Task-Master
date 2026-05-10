import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSelector } from 'react-redux'

const STORAGE_KEY = 'tm_blocked_sites'
const POPULAR = [
  { label:'YouTube',   host:'youtube.com' },
  { label:'Twitter/X', host:'twitter.com' },
  { label:'Instagram', host:'instagram.com' },
  { label:'Reddit',    host:'reddit.com' },
  { label:'TikTok',    host:'tiktok.com' },
  { label:'Facebook',  host:'facebook.com' },
  { label:'Netflix',   host:'netflix.com' },
  { label:'Discord',   host:'discord.com' },
]

export function DistractionBlocker({ open, onClose }) {
  const [sites, setSites] = useState([])
  const [loadedSites, setLoadedSites] = useState(false)

  // Load persisted sites on first open
  useEffect(() => {
    if (!open || loadedSites) return
    window.api?.getSetting?.('blocked_sites').then(v => {
      if (v) { try { setSites(JSON.parse(v)) } catch {} }
      setLoadedSites(true)
    }).catch(() => setLoadedSites(true))
  }, [open])

  function saveSites(updated) {
    window.api?.saveSetting?.('blocked_sites', JSON.stringify(updated)).catch(() => {})
  }
  const [newSite, setNewSite] = useState('')
  const [blocking, setBlocking] = useState(false)
  const focusMode = useSelector(s => s.tasks.focusMode)

  // Auto-activate when focus mode starts
  useEffect(() => {
    if (focusMode && sites.length > 0) {
      activateBlocking()
    } else if (!focusMode) {
      deactivateBlocking()
    }
  }, [focusMode])

  function activateBlocking() {
    setBlocking(true)
    // Send to main process
    window.api?.setBlockedSites?.(sites)
  }

  function deactivateBlocking() {
    setBlocking(false)
    window.api?.setBlockedSites?.([])
  }

  function toggleSite(host) {
    const updated = sites.includes(host)
      ? sites.filter(s => s !== host)
      : [...sites, host]
    setSites(updated); saveSites(updated)
    if (blocking) window.api?.setBlockedSites?.(updated)
  }

  function addCustom() {
    const s = newSite.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase()
    if (!s || sites.includes(s)) return
    const updated = [...sites, s]
    setSites(updated); saveSites(updated)
    setNewSite('')
    if (blocking) window.api?.setBlockedSites?.(updated)
  }

  function removeSite(host) {
    const updated = sites.filter(s => s !== host)
    setSites(updated); saveSites(updated)
    if (blocking) window.api?.setBlockedSites?.(updated)
  }

  if (!open) return null

  return (
    <motion.div
      initial={{ opacity:0 }}
      animate={{ opacity:1 }}
      exit={{ opacity:0 }}
      onClick={onClose}
      style={{
        position:'fixed', inset:0, zIndex:300,
        background:'rgba(15,14,12,0.5)',
        backdropFilter:'blur(6px)',
        display:'flex', alignItems:'center', justifyContent:'center',
      }}
    >
      <motion.div
        initial={{ scale:0.92, opacity:0, y:16 }}
        animate={{ scale:1, opacity:1, y:0 }}
        exit={{ scale:0.92, opacity:0, y:16 }}
        onClick={e => e.stopPropagation()}
        style={{
          width:480, maxHeight:'80vh',
          background:'var(--bg-0)',
          border:'1px solid var(--border-hover)',
          borderRadius:22, overflow:'hidden',
          boxShadow:'var(--shadow-lg)',
          display:'flex', flexDirection:'column',
        }}
      >
        {/* Header */}
        <div style={{
          padding:'20px 24px 16px',
          borderBottom:'1px solid var(--border)',
          display:'flex', alignItems:'center', justifyContent:'space-between',
        }}>
          <div>
            <h3 style={{ fontFamily:'var(--font-serif)', fontStyle:'italic', fontSize:18, color:'var(--text-1)' }}>
              Distraction Blocker
            </h3>
            <p style={{ fontSize:12, color:'var(--text-3)', marginTop:3 }}>
              Blocked sites activate automatically during Focus Mode
            </p>
          </div>
          <button onClick={onClose}
            style={{ fontSize:14, color:'var(--text-3)', width:28, height:28,
              borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center',
              background:'var(--bg-2)' }}>✕</button>
        </div>

        <div style={{ flex:1, overflowY:'auto', padding:'16px 24px' }}>
          {/* Status */}
          <div style={{
            padding:'10px 14px', borderRadius:12, marginBottom:16,
            background: blocking
              ? 'rgba(184,64,64,0.08)'
              : focusMode ? 'rgba(90,138,90,0.08)' : 'var(--bg-2)',
            border:`1px solid ${blocking ? 'rgba(184,64,64,0.25)' : 'var(--border)'}`,
            display:'flex', alignItems:'center', gap:10,
          }}>
            <div style={{
              width:8, height:8, borderRadius:'50%',
              background: blocking ? 'var(--red)' : 'var(--text-3)',
              boxShadow: blocking ? '0 0 8px var(--red)' : 'none',
            }}/>
            <span style={{ fontSize:12, fontWeight:600, color:'var(--text-2)' }}>
              {blocking
                ? `Blocking ${sites.length} site${sites.length!==1?'s':''} — Focus mode active`
                : sites.length > 0
                ? `${sites.length} site${sites.length!==1?'s':''} queued — will block during Focus Mode`
                : 'No sites blocked — select sites below'}
            </span>
            {blocking && (
              <button onClick={deactivateBlocking}
                style={{ marginLeft:'auto', padding:'3px 10px', borderRadius:100,
                  fontSize:11, fontWeight:600, color:'var(--red)',
                  background:'rgba(184,64,64,0.1)', border:'1px solid rgba(184,64,64,0.2)' }}>
                Stop
              </button>
            )}
            {!blocking && sites.length > 0 && (
              <button onClick={activateBlocking}
                style={{ marginLeft:'auto', padding:'3px 10px', borderRadius:100,
                  fontSize:11, fontWeight:600, color:'var(--green)',
                  background:'rgba(90,138,90,0.1)', border:'1px solid rgba(90,138,90,0.2)' }}>
                Block Now
              </button>
            )}
          </div>

          {/* Popular sites grid */}
          <p style={{ fontSize:11, fontWeight:700, color:'var(--text-3)',
            textTransform:'uppercase', letterSpacing:0.8, marginBottom:10 }}>
            Common distractions
          </p>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:7, marginBottom:18 }}>
            {POPULAR.map(s => (
              <button key={s.host} onClick={() => toggleSite(s.host)}
                style={{
                  padding:'8px 12px', borderRadius:10, fontSize:12, fontWeight:500,
                  textAlign:'left', cursor:'pointer', transition:'all 0.13s',
                  background: sites.includes(s.host) ? 'rgba(184,64,64,0.1)' : 'var(--bg-2)',
                  color: sites.includes(s.host) ? 'var(--red)' : 'var(--text-2)',
                  border:`1px solid ${sites.includes(s.host) ? 'rgba(184,64,64,0.3)' : 'var(--border)'}`,
                  display:'flex', alignItems:'center', gap:8,
                }}>
                <span style={{ fontSize:14 }}>
                  {sites.includes(s.host) ? '🚫' : '○'}
                </span>
                {s.label}
              </button>
            ))}
          </div>

          {/* Custom sites */}
          <p style={{ fontSize:11, fontWeight:700, color:'var(--text-3)',
            textTransform:'uppercase', letterSpacing:0.8, marginBottom:10 }}>
            Custom sites
          </p>
          <div style={{ display:'flex', gap:8, marginBottom:10 }}>
            <input
              value={newSite}
              onChange={e => setNewSite(e.target.value)}
              onKeyDown={e => e.key==='Enter' && addCustom()}
              placeholder="e.g. linkedin.com"
              style={{
                flex:1, padding:'8px 12px', borderRadius:10,
                background:'var(--bg-2)', border:'1px solid var(--border)',
                color:'var(--text-1)', fontSize:13,
              }}
            />
            <button onClick={addCustom}
              style={{
                padding:'8px 16px', borderRadius:10, fontSize:12, fontWeight:600,
                background:'var(--accent)', color:'#fff',
              }}>
              Add
            </button>
          </div>

          {/* Custom site tags */}
          <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
            {sites.filter(s => !POPULAR.map(p=>p.host).includes(s)).map(s => (
              <div key={s} style={{
                display:'flex', alignItems:'center', gap:5,
                padding:'4px 10px', borderRadius:100,
                background:'rgba(184,64,64,0.1)', border:'1px solid rgba(184,64,64,0.2)',
                fontSize:12, color:'var(--red)',
              }}>
                🚫 {s}
                <button onClick={() => removeSite(s)}
                  style={{ fontSize:13, color:'var(--red)', opacity:0.6, marginLeft:2 }}>×</button>
              </div>
            ))}
          </div>
        </div>

        <div style={{
          padding:'14px 24px', borderTop:'1px solid var(--border)',
          fontSize:11, color:'var(--text-3)',
        }}>
          💡 Sites are blocked automatically when you start Focus Mode in the app
        </div>
      </motion.div>
    </motion.div>
  )
}
