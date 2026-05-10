import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDispatch, useSelector } from 'react-redux'
import { runAISchedule, runAIAnalysis, clearAIScheduled, clearAIError } from '../store/analyticsSlice'
import { createTask, fetchTasks } from '../store/tasksSlice'
import { v4 as uuidv4 } from 'uuid'

// ── Provider Setup ─────────────────────────────────────────────────────────
function ProviderSetup({ onDone }) {
  const [providers,   setProviders]   = useState([])
  const [selected,    setSelected]    = useState('anthropic')
  const [key,         setKey]         = useState('')
  const [showKey,     setShowKey]     = useState(false)
  const [status,      setStatus]      = useState('idle') // idle|saving|ok|error
  const [errMsg,      setErrMsg]      = useState('')

  useEffect(() => {
    window.api.getAIProviders().then(list => {
      setProviders(list)
    })
  }, [])

  const current = providers.find(p => p.id === selected)

  async function handleSave() {
    const k = key.replace(/\s/g, '')
    if (!k) return
    setStatus('saving'); setErrMsg('')
    const res = await window.api.saveAIProvider({
      provider: selected,
      key: k,
      model: current?.defaultModel,
    })
    if (res?.ok) {
      setStatus('ok')
      setTimeout(() => onDone(res), 700)
    } else {
      setStatus('error')
      setErrMsg(res?.msg || 'Invalid key — check and try again')
    }
  }

  const borderColor = status === 'ok' ? '#4ade80' : status === 'error' ? '#f87171' : 'rgba(139,111,71,0.2)'

  return (
    <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}
      style={{ padding:18, borderRadius:16, border:`1.5px solid ${borderColor}`,
        background:'rgba(139,111,71,0.04)', marginBottom:16, transition:'border-color 0.2s' }}>

      <div style={{ fontSize:13, fontWeight:700, color:'var(--text-1)', marginBottom:14 }}>
        🤖 Connect AI Provider
      </div>

      {/* Provider pills */}
      <div style={{ display:'flex', flexWrap:'wrap', gap:7, marginBottom:16 }}>
        {providers.map(p => (
          <button key={p.id} onClick={() => { setSelected(p.id); setKey(''); setStatus('idle'); setErrMsg('') }}
            style={{
              padding:'6px 14px', borderRadius:100, fontSize:12, fontWeight:600,
              background: selected===p.id ? 'var(--accent)' : 'var(--bg-2)',
              color: selected===p.id ? '#fff' : 'var(--text-2)',
              border: selected===p.id ? 'none' : '1px solid var(--border)',
              cursor:'pointer', transition:'all 0.15s',
            }}>
            {p.name}
          </button>
        ))}
      </div>

      {/* Steps */}
      {current && (
        <div style={{ marginBottom:14, padding:'10px 12px', borderRadius:10,
          background:'var(--bg-2)', border:'1px solid var(--border)' }}>
          <div style={{ fontSize:10, fontWeight:700, color:'var(--text-3)',
            textTransform:'uppercase', letterSpacing:0.8, marginBottom:8 }}>
            How to get your key
          </div>
          {current.steps.map((step, i) => (
            <div key={i} style={{ display:'flex', gap:8, alignItems:'flex-start', marginBottom:5 }}>
              <span style={{ width:18, height:18, borderRadius:'50%', background:'var(--accent)',
                color:'#fff', fontSize:10, fontWeight:700, flexShrink:0,
                display:'flex', alignItems:'center', justifyContent:'center' }}>
                {i+1}
              </span>
              <span style={{ fontSize:11, color:'var(--text-2)', lineHeight:1.5 }}>{step}</span>
            </div>
          ))}
        </div>
      )}

      {/* Key input */}
      <div style={{ display:'flex', gap:8, marginBottom:8 }}>
        <div style={{ flex:1, position:'relative' }}>
          <input
            type={showKey ? 'text' : 'password'}
            value={key}
            onChange={e => { setKey(e.target.value); setStatus('idle'); setErrMsg('') }}
            onKeyDown={e => e.key==='Enter' && handleSave()}
            placeholder={current?.keyHint || 'Paste your API key…'}
            style={{ width:'100%', padding:'10px 38px 10px 12px',
              borderRadius:10, fontSize:12, fontFamily:'monospace',
              background:'var(--bg-0)', border:'1px solid var(--border)',
              color:'var(--text-1)', outline:'none' }}
          />
          <button onClick={() => setShowKey(s=>!s)} style={{
            position:'absolute', right:10, top:'50%', transform:'translateY(-50%)',
            background:'none', border:'none', cursor:'pointer', fontSize:13,
            color:'var(--text-3)', padding:0 }}>
            {showKey ? '🙈' : '👁'}
          </button>
        </div>
        <button onClick={handleSave} disabled={!key.trim() || status==='saving'}
          style={{
            padding:'0 18px', borderRadius:10, fontSize:12, fontWeight:700,
            background: status==='ok' ? '#4ade80' : 'var(--accent)',
            color:'#fff', border:'none', cursor:'pointer',
            opacity: !key.trim()||status==='saving' ? 0.5 : 1,
            whiteSpace:'nowrap', minWidth:90, transition:'all 0.2s',
          }}>
          {status==='saving' ? '⏳ Testing…' : status==='ok' ? '✓ Connected!' : 'Connect'}
        </button>
      </div>

      {errMsg && (
        <motion.p initial={{opacity:0}} animate={{opacity:1}}
          style={{ fontSize:11, color:'#f87171', fontWeight:500 }}>⚠️ {errMsg}</motion.p>
      )}
      {status==='ok' && (
        <motion.p initial={{opacity:0}} animate={{opacity:1}}
          style={{ fontSize:11, color:'#4ade80', fontWeight:600 }}>✓ Connected and verified!</motion.p>
      )}
    </motion.div>
  )
}

// ── Score Ring ─────────────────────────────────────────────────────────────
function ScoreRing({ score }) {
  const r = 36, c = 2 * Math.PI * r
  const color = score >= 75 ? '#4ade80' : score >= 50 ? '#c4a028' : '#f87171'
  return (
    <div style={{ textAlign:'center', padding:'16px 0 8px', position:'relative' }}>
      <svg width={100} height={100} style={{ transform:'rotate(-90deg)' }}>
        <circle cx={50} cy={50} r={r} fill="none" stroke="var(--bg-3)" strokeWidth={7}/>
        <motion.circle cx={50} cy={50} r={r} fill="none" stroke={color} strokeWidth={7}
          strokeLinecap="round"
          initial={{ strokeDasharray:`0 ${c}` }}
          animate={{ strokeDasharray:`${(score/100)*c} ${c}` }}
          transition={{ duration:1.2, ease:'easeOut' }}/>
      </svg>
      <div style={{ position:'absolute', top:'50%', left:'50%',
        transform:'translate(-50%,-50%)', textAlign:'center' }}>
        <div style={{ fontSize:22, fontWeight:800, color, lineHeight:1 }}>{score}</div>
        <div style={{ fontSize:9, color:'var(--text-3)', fontWeight:600, letterSpacing:0.5 }}>SCORE</div>
      </div>
    </div>
  )
}

function ErrorBox({ error, onDismiss }) {
  if (!error) return null
  return (
    <motion.div initial={{opacity:0,y:4}} animate={{opacity:1,y:0}}
      style={{ marginTop:10, padding:'10px 14px', borderRadius:10,
        background:'rgba(248,113,113,0.08)', border:'1px solid rgba(248,113,113,0.2)',
        display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:8 }}>
      <p style={{ fontSize:12, color:'var(--red)', fontWeight:500, flex:1 }}>⚠️ {error}</p>
      <button onClick={onDismiss} style={{ background:'none', border:'none',
        color:'var(--text-3)', cursor:'pointer', fontSize:14, flexShrink:0 }}>✕</button>
    </motion.div>
  )
}

// ── Main Panel ─────────────────────────────────────────────────────────────
export function AIPanel({ onClose }) {
  const dispatch = useDispatch()
  const { aiInsights, aiLoading, aiScheduledTasks, aiError } = useSelector(s => s.analytics)
  const tasks = useSelector(s => s.tasks.items)

  const [text,      setText]      = useState('')
  const [tab,       setTab]       = useState('schedule')
  const [hasKey,    setHasKey]    = useState(null)
  const [current,   setCurrent]   = useState(null)
  const [showEdit,  setShowEdit]  = useState(false)

  useEffect(() => {
    async function load() {
      const has = await window.api.hasApiKey()
      setHasKey(has)
      if (has) {
        const cur = await window.api.getAICurrent()
        setCurrent(cur)
      }
    }
    load()
  }, [])

  function onProviderSet(res) {
    setHasKey(true)
    setCurrent(res)
    setShowEdit(false)
  }

  async function handleDeleteKey() {
    await window.api.deleteApiKey()
    setHasKey(false); setCurrent(null); setShowEdit(false)
  }

  async function handleSchedule() {
    if (!text.trim()) return
    dispatch(clearAIError())
    const r = await dispatch(runAISchedule(text))
    if (!r.error) setText('')
  }

  async function handleAnalyze() {
    dispatch(clearAIError())
    await dispatch(runAIAnalysis())
  }

  const [accepting, setAccepting] = useState(false)

  async function acceptAll() {
    if (accepting) return
    setAccepting(true)
    const tasks = [...aiScheduledTasks]   // snapshot before clearing
    dispatch(clearAIScheduled())           // clear list immediately — prevents double click
    for (const t of tasks) {
      await dispatch(createTask({ ...t, id: uuidv4() }))
    }
    await dispatch(fetchTasks())
    setAccepting(false)
  }

  const today     = tasks.filter(t => new Date(t.time).toDateString() === new Date().toDateString())
  const todayDone = today.filter(t => t.completed).length
  const stats = [
    { label:'Total',      value:tasks.length,                                                              icon:'📋' },
    { label:'Completed',  value:tasks.filter(t=>t.completed).length,                                      icon:'✅', color:'var(--green)'  },
    { label:'Active',     value:tasks.filter(t=>!t.completed).length,                                     icon:'⚡', color:'var(--yellow)' },
    { label:'High Pri',   value:tasks.filter(t=>!t.completed&&(t.priority==='high'||t.priority==='critical')).length, icon:'🔴', color:'var(--red)' },
    { label:'Today',      value:today.length,                                                              icon:'📅' },
    { label:'Done Today', value:todayDone,                                                                 icon:'🎯', color:'var(--green)'  },
  ]

  return (
    <motion.div initial={{x:400,opacity:0}} animate={{x:0,opacity:1}} exit={{x:400,opacity:0}}
      className="ai-panel">

      {/* Header */}
      <div className="ai-header">
        <h3>🤖 AI Assistant</h3>
        <div style={{ display:'flex', gap:6, alignItems:'center' }}>
          {hasKey && !showEdit && current && (
            <button onClick={() => setShowEdit(true)}
              style={{ fontSize:10, padding:'3px 9px', borderRadius:6,
                background:'var(--bg-2)', border:'1px solid var(--border)',
                color:'var(--text-3)', cursor:'pointer', maxWidth:130,
                overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
              🔌 {current.providerName} · {current.masked}
            </button>
          )}
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
      </div>

      <div className="ai-content" style={{ paddingTop:14 }}>

        {/* Provider setup */}
        {(hasKey === false || showEdit) && (
          <>
            <ProviderSetup onDone={onProviderSet} />
            {showEdit && (
              <div style={{ display:'flex', gap:8, marginBottom:16 }}>
                <button onClick={() => setShowEdit(false)}
                  style={{ flex:1, padding:8, borderRadius:9, fontSize:12,
                    background:'var(--bg-2)', border:'1px solid var(--border)',
                    color:'var(--text-2)', cursor:'pointer' }}>
                  Cancel
                </button>
                <button onClick={handleDeleteKey}
                  style={{ flex:1, padding:8, borderRadius:9, fontSize:12,
                    background:'rgba(248,113,113,0.08)', border:'1px solid rgba(248,113,113,0.2)',
                    color:'var(--red)', cursor:'pointer' }}>
                  Disconnect
                </button>
              </div>
            )}
          </>
        )}

        {hasKey === null && (
          <div style={{ textAlign:'center', color:'var(--text-3)', padding:20 }}>Loading…</div>
        )}

        {/* Main UI */}
        {hasKey && !showEdit && (
          <>
            <div className="ai-tabs" style={{ marginBottom:14 }}>
              <button className={tab==='schedule'?'active':''} onClick={()=>{setTab('schedule');dispatch(clearAIError())}}>✨ Schedule</button>
              <button className={tab==='analyze'?'active':''} onClick={()=>{setTab('analyze');dispatch(clearAIError())}}>📊 Analyze</button>
            </div>

            {/* Schedule */}
            {tab==='schedule' && (
              <div>
                <p className="ai-desc">Describe tasks in plain language — AI schedules them automatically.</p>
                <textarea value={text} onChange={e=>setText(e.target.value)}
                  placeholder="e.g. Team meeting tomorrow at 2pm, gym at 6pm, review report in the morning…"
                  rows={4}/>
                <button className="ai-btn" onClick={handleSchedule} disabled={aiLoading||!text.trim()}>
                  {aiLoading ? '⏳ Scheduling…' : '✨ Schedule with AI'}
                </button>
                <ErrorBox error={aiError} onDismiss={()=>dispatch(clearAIError())}/>
                <AnimatePresence>
                  {aiScheduledTasks.length > 0 && (
                    <motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}>
                      <div className="ai-results-header">
                        <span>{aiScheduledTasks.length} task{aiScheduledTasks.length>1?'s':''} found</span>
                        <button className="accept-all-btn" onClick={acceptAll} disabled={accepting}>
                          {accepting ? '⏳ Adding…' : '✓ Accept All'}
                        </button>
                      </div>
                      {aiScheduledTasks.map((task,i) => (
                        <motion.div key={i} className="ai-task-card"
                          initial={{opacity:0,x:-10}} animate={{opacity:1,x:0}} transition={{delay:i*0.05}}>
                          <div>
                            <strong>{task.title}</strong>
                            <span className="ai-task-time">
                              {new Date(task.time).toLocaleString([],{dateStyle:'short',timeStyle:'short'})}
                            </span>
                            <span className={`priority-tag ${task.priority}`}>{task.priority}</span>
                          </div>
                          <button className="accept-btn"
                            onClick={async(e)=>{
                              e.currentTarget.disabled = true
                              const id = uuidv4()
                              await dispatch(createTask({...task, id}))
                              // Remove this task from the scheduled list
                              dispatch({ type:'analytics/removeScheduledTask', payload: i })
                              dispatch(fetchTasks())
                            }}>+</button>
                        </motion.div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Analyze */}
            {tab==='analyze' && (
              <div>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:14 }}>
                  {stats.map(s => (
                    <div key={s.label} style={{ padding:'10px 12px', borderRadius:12,
                      background:'var(--bg-2)', border:'1px solid var(--border)' }}>
                      <div style={{ fontSize:16, marginBottom:4 }}>{s.icon}</div>
                      <div style={{ fontSize:18, fontWeight:800, color:s.color||'var(--text-1)', lineHeight:1 }}>{s.value}</div>
                      <div style={{ fontSize:10, color:'var(--text-3)', marginTop:2, fontWeight:500 }}>{s.label}</div>
                    </div>
                  ))}
                </div>
                {today.length > 0 && (
                  <div style={{ marginBottom:14 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', fontSize:11, color:'var(--text-3)', marginBottom:5 }}>
                      <span>Today's progress</span>
                      <span style={{ fontWeight:600, color:'var(--text-2)' }}>{todayDone}/{today.length}</span>
                    </div>
                    <div style={{ height:6, borderRadius:3, background:'var(--bg-3)', overflow:'hidden' }}>
                      <motion.div initial={{width:0}}
                        animate={{width:`${today.length?(todayDone/today.length)*100:0}%`}}
                        transition={{duration:0.8}}
                        style={{ height:'100%', borderRadius:3, background:'var(--green)' }}/>
                    </div>
                  </div>
                )}
                <button className="ai-btn" onClick={handleAnalyze} disabled={aiLoading}>
                  {aiLoading ? '⏳ Analyzing…' : '🧠 Get AI Insights'}
                </button>
                <ErrorBox error={aiError} onDismiss={()=>dispatch(clearAIError())}/>
                <AnimatePresence>
                  {aiInsights && !aiError && (
                    <motion.div initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} className="ai-insights">
                      <ScoreRing score={aiInsights.score || 0}/>

                      {/* Score label */}
                      <div style={{textAlign:'center',fontSize:11,color:'var(--text-3)',marginBottom:14}}>
                        {aiInsights.score >= 80 ? '🌟 Excellent productivity!'
                         : aiInsights.score >= 60 ? '👍 Good momentum'
                         : aiInsights.score >= 40 ? '📈 Room to improve'
                         : '💪 Let&apos;s get on track'}
                      </div>

                      {[
                        {title:'💡 Insights',         items: aiInsights.insights     || []},
                        {title:'🚀 Improvements',      items: aiInsights.improvements || []},
                        {title:'⏰ Best Focus Hours',  items: aiInsights.focusHours   || []},
                      ].map(s => (
                        <div key={s.title} className="insight-section">
                          <h4>{s.title}</h4>
                          {s.items.length === 0 ? (
                            <p className="insight-item" style={{opacity:0.5,fontStyle:'italic'}}>No data yet</p>
                          ) : s.items.map((item, i) => (
                            <motion.p key={i} className="insight-item"
                              initial={{opacity:0,x:-6}} animate={{opacity:1,x:0}} transition={{delay:i*0.08}}>
                              • {item}
                            </motion.p>
                          ))}
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </>
        )}
      </div>
    </motion.div>
  )
}
