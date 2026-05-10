import { useState, useRef, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const DB_KEY = 'moodboard_items'
const COLORS = ['#fef08a','#bbf7d0','#fecdd3','#bfdbfe','#e9d5ff','#fed7aa','#d1fae5']
const TAG_COLORS = ['#8b6f47','#5a8a5a','#c4a028','#c47028','#b84040','#6366f1','#0891b2']

let Z = 200

function uid() { return Date.now() + '-' + Math.random().toString(36).slice(2) }

function defaults() {
  return [
    { id:uid(), type:'sticky', x:80,  y:80,  w:180, rotate:-2, color:'#fef08a', text:'Double-click to edit ✏️', z:1 },
    { id:uid(), type:'sticky', x:320, y:60,  w:170, rotate:1.5,color:'#bbf7d0', text:'One task at a time ✓',   z:2 },
    { id:uid(), type:'sticky', x:560, y:90,  w:175, rotate:-1, color:'#fecdd3', text:'Deep work = real work',   z:3 },
    { id:uid(), type:'text',   x:180, y:320, w:300, rotate:0,  text:'I think, then I build', fontSize:28, color:'#2c2416', z:4 },
    { id:uid(), type:'tag',    x:120, y:440, rotate:-1, text:'focus', color:'#8b6f47', z:5 },
    { id:uid(), type:'tag',    x:230, y:440, rotate:2,  text:'deep work', color:'#5a8a5a', z:6 },
    { id:uid(), type:'tag',    x:370, y:438, rotate:-1, text:'ship it', color:'#c47028', z:7 },
  ]
}

// ── Persist to SQLite via settings API — survives app restarts ────────────
async function saveToDb(items) {
  try {
    await window.api?.saveSetting?.(DB_KEY, JSON.stringify(items))
  } catch {}
}

async function loadFromDb() {
  try {
    const raw = await window.api?.getSetting?.(DB_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return null
}

// ─── Draggable item wrapper ────────────────────────────────────────────────
function DragItem({ item, selected, onSelect, onUpdate, children }) {
  const ref = useRef()
  const dragging = useRef(false)
  const start = useRef({ mx:0, my:0, ix:0, iy:0 })

  function onMouseDown(e) {
    if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return
    e.stopPropagation()
    onSelect()
    dragging.current = true
    start.current = { mx: e.clientX, my: e.clientY, ix: item.x, iy: item.y }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  function onMove(e) {
    if (!dragging.current) return
    const dx = e.clientX - start.current.mx
    const dy = e.clientY - start.current.my
    onUpdate({ ...item, x: start.current.ix + dx, y: start.current.iy + dy })
  }

  function onUp() {
    dragging.current = false
    window.removeEventListener('mousemove', onMove)
    window.removeEventListener('mouseup', onUp)
  }

  useEffect(() => () => {
    window.removeEventListener('mousemove', onMove)
    window.removeEventListener('mouseup', onUp)
  }, [])

  return (
    <div
      ref={ref}
      onMouseDown={onMouseDown}
      style={{
        position: 'absolute',
        left: item.x,
        top: item.y,
        transform: `rotate(${item.rotate || 0}deg)`,
        zIndex: selected ? 9999 : (item.z || 1),
        cursor: 'grab',
        userSelect: 'none',
        transition: 'box-shadow 0.15s',
      }}
    >
      {children}
    </div>
  )
}

// ─── Sticky Note ──────────────────────────────────────────────────────────
function StickyNote({ item, selected, onSelect, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(item.text)
  const taRef = useRef()

  useEffect(() => { setText(item.text) }, [item.text])

  function startEdit(e) {
    e.stopPropagation()
    setEditing(true)
    setTimeout(() => taRef.current?.focus(), 50)
  }

  function commitEdit() {
    setEditing(false)
    onUpdate({ ...item, text })
  }

  return (
    <DragItem item={item} selected={selected} onSelect={onSelect} onUpdate={onUpdate}>
      <div style={{
        width: item.w || 180,
        background: item.color || '#fef08a',
        borderRadius: 3,
        padding: '28px 14px 18px',
        boxShadow: selected
          ? '0 8px 32px rgba(0,0,0,0.22), 0 0 0 2px rgba(139,111,71,0.5)'
          : '2px 4px 16px rgba(0,0,0,0.14), 0 1px 0 rgba(255,255,255,0.5) inset',
        minHeight: 110,
        position: 'relative',
        cursor: 'grab',
      }}>
        {/* tape */}
        <div style={{
          position:'absolute', top:-9, left:'50%', transform:'translateX(-50%)',
          width:52, height:16, background:'rgba(255,253,210,0.75)',
          borderRadius:2, boxShadow:'0 1px 4px rgba(0,0,0,0.1)',
        }}/>

        {/* resize handle */}
        <div
          onMouseDown={e => {
            e.stopPropagation()
            const startX = e.clientX, startW = item.w || 180
            function mv(e) { onUpdate({ ...item, w: Math.max(120, startW + e.clientX - startX) }) }
            function up() { window.removeEventListener('mousemove',mv); window.removeEventListener('mouseup',up) }
            window.addEventListener('mousemove',mv); window.addEventListener('mouseup',up)
          }}
          style={{
            position:'absolute', bottom:0, right:0,
            width:14, height:14, cursor:'se-resize',
            background:'rgba(0,0,0,0.06)',
            borderRadius:'3px 0 3px 0',
          }}
        />

        {editing ? (
          <textarea
            ref={taRef}
            value={text}
            onChange={e => setText(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={e => { if (e.key==='Escape') commitEdit() }}
            style={{
              width:'100%', background:'transparent', border:'none', outline:'none',
              fontSize: item.fontSize || 13, fontFamily:'inherit',
              color:'#2c2416', resize:'none', lineHeight:1.55,
              minHeight:70, cursor:'text',
            }}
          />
        ) : (
          <p
            onDoubleClick={startEdit}
            style={{
              fontSize: item.fontSize || 13, color:'#2c2416',
              lineHeight:1.55, margin:0, whiteSpace:'pre-wrap', wordBreak:'break-word',
              cursor:'grab',
            }}
          >
            {item.text || <span style={{color:'#b4a08a',fontStyle:'italic'}}>Double-click to edit</span>}
          </p>
        )}

        <button
          onMouseDown={e => e.stopPropagation()}
          onClick={onDelete}
          style={{
            position:'absolute', top:5, right:7, fontSize:13, lineHeight:1,
            color:'rgba(0,0,0,0.25)', background:'none', border:'none',
            cursor:'pointer', padding:2, borderRadius:4,
          }}
        >×</button>

        {/* color picker dots */}
        {selected && (
          <div style={{
            position:'absolute', bottom:-30, left:'50%', transform:'translateX(-50%)',
            display:'flex', gap:5, background:'rgba(250,248,244,0.97)',
            padding:'4px 8px', borderRadius:100,
            boxShadow:'0 2px 10px rgba(0,0,0,0.12)', zIndex:10,
          }}>
            {COLORS.map(c => (
              <div key={c} onMouseDown={e=>{e.stopPropagation(); onUpdate({...item,color:c})}}
                style={{width:14,height:14,borderRadius:'50%',background:c,cursor:'pointer',
                  border:item.color===c?'2px solid #8b6f47':'2px solid transparent',
                  boxShadow:'0 1px 3px rgba(0,0,0,0.15)'}}/>
            ))}
          </div>
        )}
      </div>
    </DragItem>
  )
}

// ─── Text Label ───────────────────────────────────────────────────────────
function TextLabel({ item, selected, onSelect, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(item.text)
  const inRef = useRef()

  useEffect(() => { setText(item.text) }, [item.text])

  function startEdit(e) { e.stopPropagation(); setEditing(true); setTimeout(()=>inRef.current?.focus(),50) }
  function commit() { setEditing(false); onUpdate({...item, text}) }

  const fs = item.fontSize || 26

  return (
    <DragItem item={item} selected={selected} onSelect={onSelect} onUpdate={onUpdate}>
      <div style={{ position:'relative', padding:'4px 2px' }}>
        {editing ? (
          <input
            ref={inRef}
            value={text}
            onChange={e=>setText(e.target.value)}
            onBlur={commit}
            onKeyDown={e=>{ if(e.key==='Enter'||e.key==='Escape') commit() }}
            style={{
              fontSize: fs, fontFamily:"'Playfair Display',Georgia,serif",
              fontStyle: item.italic!==false?'italic':'normal',
              color: item.color||'#2c2416', background:'rgba(250,246,238,0.85)',
              border:'1px dashed rgba(139,111,71,0.4)', borderRadius:4, outline:'none',
              padding:'2px 6px', width: Math.max(120, text.length*fs*0.58+20),
              fontWeight: item.bold ? 700 : 400,
            }}
          />
        ) : (
          <span
            onDoubleClick={startEdit}
            style={{
              fontFamily:"'Playfair Display',Georgia,serif",
              fontSize: fs, fontStyle: item.italic!==false?'italic':'normal',
              color: item.color||'#2c2416', letterSpacing:-0.3,
              fontWeight: item.bold ? 700 : 400,
              display:'block', whiteSpace:'nowrap',
              textShadow: selected ? '0 0 0 rgba(0,0,0,0)' : 'none',
              outline: selected ? '1px dashed rgba(139,111,71,0.4)' : 'none',
              outlineOffset: 4, borderRadius:2, padding:'2px 4px',
            }}
          >
            {item.text}
          </span>
        )}

        <button onMouseDown={e=>e.stopPropagation()} onClick={onDelete}
          style={{position:'absolute',top:-8,right:-16,fontSize:13,color:'rgba(0,0,0,0.22)',
            background:'none',border:'none',cursor:'pointer',padding:2}}>×</button>

        {/* controls bar */}
        {selected && (
          <div style={{
            position:'absolute', bottom:-34, left:'50%', transform:'translateX(-50%)',
            display:'flex', gap:4, background:'rgba(250,248,244,0.97)',
            padding:'4px 8px', borderRadius:100, boxShadow:'0 2px 10px rgba(0,0,0,0.12)',
            whiteSpace:'nowrap', zIndex:10,
          }}>
            <button onMouseDown={e=>{e.stopPropagation();onUpdate({...item,fontSize:(item.fontSize||26)-2})}}
              style={ctrlBtn}>A-</button>
            <button onMouseDown={e=>{e.stopPropagation();onUpdate({...item,fontSize:(item.fontSize||26)+2})}}
              style={ctrlBtn}>A+</button>
            <button onMouseDown={e=>{e.stopPropagation();onUpdate({...item,italic:item.italic===false?true:false})}}
              style={{...ctrlBtn,fontStyle:'italic',fontWeight:item.italic===false?400:700}}>I</button>
            <button onMouseDown={e=>{e.stopPropagation();onUpdate({...item,bold:!item.bold})}}
              style={{...ctrlBtn,fontWeight:item.bold?700:400}}>B</button>
            {['#2c2416','#8b6f47','#5a8a5a','#b84040','#6366f1','#c4a028'].map(c=>(
              <div key={c} onMouseDown={e=>{e.stopPropagation();onUpdate({...item,color:c})}}
                style={{width:14,height:14,borderRadius:'50%',background:c,cursor:'pointer',
                  border:item.color===c?'2px solid #444':'1.5px solid rgba(0,0,0,0.15)'}}/>
            ))}
          </div>
        )}
      </div>
    </DragItem>
  )
}

// ─── Tag ─────────────────────────────────────────────────────────────────
function TagItem({ item, selected, onSelect, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(item.text)
  const inRef = useRef()

  useEffect(() => { setText(item.text) }, [item.text])
  function startEdit(e) { e.stopPropagation(); setEditing(true); setTimeout(()=>inRef.current?.focus(),50) }
  function commit() { setEditing(false); onUpdate({...item,text}) }

  return (
    <DragItem item={item} selected={selected} onSelect={onSelect} onUpdate={onUpdate}>
      <div style={{position:'relative'}}>
        <div style={{
          display:'inline-flex', alignItems:'center', gap:4,
          padding: '5px 14px', borderRadius:100,
          border:`2px solid ${item.color||'#8b6f47'}`,
          background: selected ? `${item.color||'#8b6f47'}18` : 'rgba(255,255,255,0.75)',
          boxShadow: selected ? `0 0 0 2px ${item.color||'#8b6f47'}33` : '1px 2px 6px rgba(0,0,0,0.08)',
        }}>
          <span style={{color:item.color||'#8b6f47',fontSize:12,fontWeight:700,opacity:0.6}}>#</span>
          {editing ? (
            <input ref={inRef} value={text} onChange={e=>setText(e.target.value)}
              onBlur={commit} onKeyDown={e=>{if(e.key==='Enter'||e.key==='Escape')commit()}}
              style={{fontSize:12,fontWeight:600,color:item.color||'#8b6f47',
                background:'transparent',border:'none',outline:'none',
                width:Math.max(40,text.length*8)}}/>
          ) : (
            <span onDoubleClick={startEdit}
              style={{fontSize:12,fontWeight:600,color:item.color||'#8b6f47',letterSpacing:0.3}}>
              {item.text}
            </span>
          )}
        </div>

        <button onMouseDown={e=>e.stopPropagation()} onClick={onDelete}
          style={{position:'absolute',top:-7,right:-12,fontSize:12,color:'rgba(0,0,0,0.22)',
            background:'none',border:'none',cursor:'pointer',padding:2}}>×</button>

        {selected && (
          <div style={{
            position:'absolute', bottom:-30, left:'50%', transform:'translateX(-50%)',
            display:'flex', gap:4, background:'rgba(250,248,244,0.97)',
            padding:'4px 8px', borderRadius:100, boxShadow:'0 2px 10px rgba(0,0,0,0.12)', zIndex:10,
          }}>
            {TAG_COLORS.map(c=>(
              <div key={c} onMouseDown={e=>{e.stopPropagation();onUpdate({...item,color:c})}}
                style={{width:14,height:14,borderRadius:'50%',background:c,cursor:'pointer',
                  border:item.color===c?'2px solid #444':'1.5px solid rgba(0,0,0,0.15)'}}/>
            ))}
          </div>
        )}
      </div>
    </DragItem>
  )
}

// ─── Image Card ───────────────────────────────────────────────────────────
function ImageCard({ item, selected, onSelect, onUpdate, onDelete }) {
  const [editCap, setEditCap] = useState(false)
  const [cap, setCap] = useState(item.caption||'')
  const inRef = useRef()

  function commitCap() { setEditCap(false); onUpdate({...item,caption:cap}) }

  return (
    <DragItem item={item} selected={selected} onSelect={onSelect} onUpdate={onUpdate}>
      <div style={{
        background:'#fff',
        padding:'8px 8px 30px',
        boxShadow: selected
          ? '0 12px 40px rgba(0,0,0,0.22), 0 0 0 2px rgba(139,111,71,0.5)'
          : '2px 4px 18px rgba(0,0,0,0.15)',
        borderRadius:2, position:'relative',
      }}>
        <img src={item.src} alt="" style={{
          width: item.w||150, height: item.h||150,
          objectFit:'cover', display:'block', borderRadius:1,
        }}/>

        {/* resize */}
        <div onMouseDown={e=>{
          e.stopPropagation()
          const sx=e.clientX, sw=item.w||150, sh=item.h||150
          function mv(e){
            const d=e.clientX-sx
            onUpdate({...item,w:Math.max(80,sw+d),h:Math.max(80,sh+d)})
          }
          function up(){window.removeEventListener('mousemove',mv);window.removeEventListener('mouseup',up)}
          window.addEventListener('mousemove',mv);window.addEventListener('mouseup',up)
        }} style={{
          position:'absolute',bottom:24,right:0,width:22,height:22,
          cursor:'se-resize',
          background:'rgba(139,111,71,0.18)',
          borderRadius:'4px 0 0 0',
          display:'flex',alignItems:'center',justifyContent:'center',
          fontSize:12, color:'rgba(139,111,71,0.8)',
          userSelect:'none',
          transition:'background 0.15s',
        }}
        onMouseEnter={e=>e.currentTarget.style.background='rgba(139,111,71,0.38)'}
        onMouseLeave={e=>e.currentTarget.style.background='rgba(139,111,71,0.18)'}
        title="Drag to resize"
        >⤡</div>

        {/* caption */}
        {editCap ? (
          <input ref={inRef} value={cap} onChange={e=>setCap(e.target.value)}
            onBlur={commitCap} onKeyDown={e=>{if(e.key==='Enter')commitCap()}}
            style={{
              width:'100%',textAlign:'center',fontSize:11,
              fontFamily:"'Playfair Display',serif",fontStyle:'italic',
              color:'#6b5a3e',background:'transparent',border:'none',
              outline:'none',marginTop:6,
            }}
            autoFocus
          />
        ) : (
          <p onDoubleClick={e=>{e.stopPropagation();setEditCap(true)}}
            style={{
              fontFamily:"'Playfair Display',serif",fontSize:11,fontStyle:'italic',
              color: item.caption?'#6b5a3e':'#c4b090',textAlign:'center',marginTop:6,
              cursor:'text',
            }}>
            {item.caption || 'double-click for caption'}
          </p>
        )}

        <button onMouseDown={e=>e.stopPropagation()} onClick={onDelete}
          style={{position:'absolute',top:3,right:4,fontSize:13,color:'rgba(0,0,0,0.25)',
            background:'none',border:'none',cursor:'pointer',padding:2}}>×</button>
      </div>
    </DragItem>
  )
}

const ctrlBtn = {
  fontSize:11, fontWeight:600, padding:'1px 5px', borderRadius:4,
  background:'rgba(139,111,71,0.1)', border:'1px solid rgba(139,111,71,0.2)',
  color:'#6b5a3e', cursor:'pointer',
}

// ─── Main Moodboard ───────────────────────────────────────────────────────
export function Moodboard({ onClose }) {
  const [items, setItems] = useState(defaults)
  const [loaded, setLoaded] = useState(false)
  const [selected, setSelected] = useState(null)
  const [pan, setPan] = useState({ x:0, y:0 })
  const [zoom, setZoom] = useState(1)
  const fileRef = useRef()
  const boardRef = useRef()
  const panning = useRef(false)
  const panStart = useRef({ mx:0, my:0, px:0, py:0 })

  // Load persisted data on mount
  useEffect(() => {
    loadFromDb().then(data => {
      if (data && data.length) { setItems(data); const mx=data.reduce((a,i)=>Math.max(a,i.z||0),0); if(mx>Z)Z=mx }
      setLoaded(true)
    })
  }, [])

  // Save to DB whenever items change (but only after initial load)
  useEffect(() => {
    if (!loaded) return
    saveToDb(items)
  }, [items, loaded])

  function upd(updated) {
    setItems(prev => prev.map(i=>i.id===updated.id?updated:i))
  }
  function rm(id) {
    setItems(prev => prev.filter(i=>i.id!==id))
    setSelected(null)
  }
  function sel(id) {
    Z++
    setSelected(id)
    setItems(prev => prev.map(i=>i.id===id?{...i,z:Z}:i))
  }

  // Canvas pan with middle mouse or space+drag
  const spaceDown = useRef(false)
  useEffect(() => {
    function kd(e) { if(e.code==='Space'&&e.target.tagName!=='TEXTAREA'&&e.target.tagName!=='INPUT') { spaceDown.current=true; e.preventDefault() } }
    function ku(e) { if(e.code==='Space') spaceDown.current=false }
    function kclick(e) { if(e.key==='Escape') setSelected(null) }
    window.addEventListener('keydown',kd)
    window.addEventListener('keyup',ku)
    window.addEventListener('keydown',kclick)
    return ()=>{ window.removeEventListener('keydown',kd); window.removeEventListener('keyup',ku); window.removeEventListener('keydown',kclick) }
  },[])

  function onBoardMouseDown(e) {
    if (e.button===1 || spaceDown.current) {
      e.preventDefault()
      panning.current=true
      panStart.current={mx:e.clientX,my:e.clientY,px:pan.x,py:pan.y}
      function mv(e){
        if(!panning.current)return
        setPan({x:panStart.current.px+(e.clientX-panStart.current.mx),
                y:panStart.current.py+(e.clientY-panStart.current.my)})
      }
      function up(){panning.current=false;window.removeEventListener('mousemove',mv);window.removeEventListener('mouseup',up)}
      window.addEventListener('mousemove',mv);window.addEventListener('mouseup',up)
    } else {
      setSelected(null)
    }
  }

  function onWheel(e) {
    e.preventDefault()
    if (e.ctrlKey || e.metaKey) {
      setZoom(z=>Math.min(2,Math.max(0.3,z - e.deltaY*0.001)))
    } else {
      setPan(p=>({x:p.x-e.deltaX,y:p.y-e.deltaY}))
    }
  }

  useEffect(()=>{
    const el=boardRef.current
    if(!el)return
    el.addEventListener('wheel',onWheel,{passive:false})
    return()=>el.removeEventListener('wheel',onWheel)
  },[])

  function addSticky() {
    const cx = (window.innerWidth/2 - pan.x) / zoom - 90
    const cy = (window.innerHeight/2 - pan.y) / zoom - 60
    const it = { id:uid(), type:'sticky',
      x:cx+(Math.random()-0.5)*120, y:cy+(Math.random()-0.5)*80,
      w:180, rotate:(Math.random()-0.5)*6,
      color:COLORS[Math.floor(Math.random()*COLORS.length)],
      text:'Double-click to edit', z:++Z }
    setItems(prev=>{const n=[...prev,it];return n})
    setSelected(it.id)
  }

  function addText() {
    const cx = (window.innerWidth/2 - pan.x) / zoom - 100
    const cy = (window.innerHeight/2 - pan.y) / zoom - 20
    const it = { id:uid(), type:'text',
      x:cx+(Math.random()-0.5)*100, y:cy+(Math.random()-0.5)*60,
      rotate:0, text:'Your text here', fontSize:28, color:'#2c2416',
      italic:true, bold:false, z:++Z }
    setItems(prev=>{const n=[...prev,it];return n})
    setSelected(it.id)
  }

  function addTag() {
    const cx = (window.innerWidth/2 - pan.x) / zoom - 40
    const cy = (window.innerHeight/2 - pan.y) / zoom - 15
    const it = { id:uid(), type:'tag',
      x:cx+(Math.random()-0.5)*120, y:cy+(Math.random()-0.5)*80,
      rotate:(Math.random()-0.5)*4,
      text:'new tag', color:TAG_COLORS[Math.floor(Math.random()*TAG_COLORS.length)], z:++Z }
    setItems(prev=>{const n=[...prev,it];return n})
    setSelected(it.id)
  }

  function handleImage(e) {
    const file=e.target.files[0]; if(!file)return
    const reader=new FileReader()
    reader.onload=ev=>{
      const cx=(window.innerWidth/2-pan.x)/zoom-75
      const cy=(window.innerHeight/2-pan.y)/zoom-75
      const it={id:uid(),type:'image',
        x:cx+(Math.random()-0.5)*80,y:cy+(Math.random()-0.5)*80,
        rotate:(Math.random()-0.5)*8,src:ev.target.result,
        w:150,h:150,caption:'',z:++Z}
      setItems(prev=>{const n=[...prev,it];return n})
      setSelected(it.id)
    }
    reader.readAsDataURL(file)
    e.target.value=''
  }

  function resetBoard() {
    if(!confirm('Reset board?'))return
    const d=defaults(); setItems(d); setSelected(null)
    setPan({x:0,y:0}); setZoom(1)
  }

  return (
    <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
      style={{position:'fixed',inset:0,zIndex:800,display:'flex',flexDirection:'column',
        fontFamily:'inherit'}}>

      {/* ── Toolbar ── */}
      <div style={{
        height:50, flexShrink:0,
        background:'rgba(250,248,244,0.98)',
        borderBottom:'1px solid rgba(180,155,110,0.25)',
        backdropFilter:'blur(20px)',
        display:'flex', alignItems:'center', gap:6, padding:'0 16px',
        boxShadow:'0 1px 8px rgba(100,75,35,0.07)',
      }}>
        <span style={{fontFamily:"'Playfair Display',Georgia,serif",fontStyle:'italic',
          fontSize:17,color:'#8b6f47',marginRight:4,letterSpacing:-0.3}}>
          Moodboard
        </span>

        <div style={{width:1,height:24,background:'rgba(180,155,110,0.3)',margin:'0 4px'}}/>

        {[
          {label:'📝 Sticky', fn:addSticky},
          {label:'✍️ Text',   fn:addText},
          {label:'# Tag',    fn:addTag},
          {label:'🖼 Photo',  fn:()=>fileRef.current.click()},
        ].map(b=>(
          <button key={b.label} onClick={b.fn} style={TB_BTN}>{b.label}</button>
        ))}
        <input ref={fileRef} type="file" accept="image/*" style={{display:'none'}} onChange={handleImage}/>

        <div style={{flex:1}}/>

        {/* zoom indicator */}
        <span style={{fontSize:11,color:'#9e8a6e',background:'rgba(139,111,71,0.08)',
          padding:'3px 10px',borderRadius:100,fontWeight:500}}>
          {Math.round(zoom*100)}%
        </span>

        <button onClick={()=>setPan({x:0,y:0})&&setZoom(1)||(setPan({x:0,y:0}),setZoom(1))}
          style={TB_BTN} title="Reset view">⌂</button>

        <div style={{width:1,height:24,background:'rgba(180,155,110,0.3)',margin:'0 4px'}}/>

        <button onClick={resetBoard} style={{...TB_BTN,color:'#b84040'}}>↺ Reset</button>
        <button onClick={onClose} style={{...TB_BTN,background:'rgba(139,111,71,0.12)',
          color:'#8b6f47',fontWeight:600}}>✕ Close</button>
      </div>

      {/* ── Canvas ── */}
      <div
        ref={boardRef}
        onMouseDown={onBoardMouseDown}
        style={{
          flex:1, position:'relative', overflow:'hidden',
          background:'#f2ede4',
          backgroundImage:`
            radial-gradient(ellipse at 20% 30%, rgba(196,149,106,0.09) 0%, transparent 55%),
            radial-gradient(ellipse at 80% 70%, rgba(90,138,90,0.06) 0%, transparent 45%),
            linear-gradient(rgba(180,155,110,0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(180,155,110,0.1) 1px, transparent 1px)
          `,
          backgroundSize:'auto,auto,28px 28px,28px 28px',
          backgroundPosition:`${pan.x%28}px ${pan.y%28}px,${pan.x%28}px ${pan.y%28}px,${pan.x%28}px ${pan.y%28}px,${pan.x%28}px ${pan.y%28}px`,
          cursor: spaceDown.current ? 'grab' : 'default',
        }}
      >
        {/* transformed world */}
        <div style={{
          position:'absolute',
          left:0, top:0,
          width:'100%', height:'100%',
          transformOrigin:'0 0',
          transform:`translate(${pan.x}px,${pan.y}px) scale(${zoom})`,
        }}>
          {items.map(item => {
            const common = {
              key:item.id, item,
              selected:selected===item.id,
              onSelect:()=>sel(item.id),
              onUpdate:upd,
              onDelete:()=>rm(item.id),
            }
            if(item.type==='sticky') return <StickyNote {...common}/>
            if(item.type==='text')   return <TextLabel  {...common}/>
            if(item.type==='tag')    return <TagItem    {...common}/>
            if(item.type==='image')  return <ImageCard  {...common}/>
            return null
          })}
        </div>

        {/* empty state */}
        {items.length===0 && (
          <div style={{position:'absolute',top:'50%',left:'50%',
            transform:'translate(-50%,-50%)',textAlign:'center',
            color:'#b4a08a',pointerEvents:'none'}}>
            <div style={{fontSize:40,marginBottom:12}}>📌</div>
            <p style={{fontFamily:"'Playfair Display',Georgia,serif",
              fontStyle:'italic',fontSize:20,marginBottom:6}}>
              Your board is empty
            </p>
            <p style={{fontSize:13}}>Add stickies, text, tags or photos above</p>
          </div>
        )}

        {/* hint */}
        <div style={{position:'absolute',bottom:12,left:'50%',transform:'translateX(-50%)',
          fontSize:11,color:'#b4a08a',background:'rgba(250,248,244,0.8)',
          padding:'4px 14px',borderRadius:100,pointerEvents:'none',
          backdropFilter:'blur(8px)'}}>
          Scroll to pan · Ctrl+Scroll to zoom · Space+drag to pan · Double-click items to edit
        </div>
      </div>
    </motion.div>
  )
}

const TB_BTN = {
  padding:'5px 13px', borderRadius:100, fontSize:12, fontWeight:500,
  color:'#6b5a3e', background:'rgba(139,111,71,0.07)',
  border:'1px solid rgba(139,111,71,0.18)', cursor:'pointer',
  transition:'all 0.15s', whiteSpace:'nowrap',
}
