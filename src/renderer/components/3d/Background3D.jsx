import { Suspense, useRef, useState, useEffect } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Text, OrbitControls, Stars, Float, MeshDistortMaterial } from '@react-three/drei'
import { useSpring, animated } from '@react-spring/three'
import * as THREE from 'three'

const STORAGE_KEY = 'taskmaster_bg3d_v2'

function loadObjects() {
  try { const s=localStorage.getItem(STORAGE_KEY); return s?JSON.parse(s):getDefaults() }
  catch { return getDefaults() }
}
function saveObjects(o) { try{localStorage.setItem(STORAGE_KEY,JSON.stringify(o))}catch{} }

function getDefaults() {
  return [
    { id:'t1', type:'text', x:-4.5, y:2.2,  z:-1, text:'Focus. Build. Ship.', size:0.45, color:'#8b6f47', rotY:0.05, floatSpeed:1.2 },
    { id:'t2', type:'text', x:3.2,  y:-0.8, z:-2, text:'I think, then I build', size:0.28, color:'#c4956a', rotY:-0.04, floatSpeed:0.8 },
    { id:'t3', type:'text', x:-2.5, y:-2.8, z:0,  text:'deep work ✦', size:0.22, color:'#9e8a6e', rotY:0.07, floatSpeed:1.5 },
    { id:'t4', type:'text', x:1.2,  y:3.2,  z:-3, text:'one task at a time', size:0.2, color:'#6b5a3e', rotY:-0.1, floatSpeed:0.6 },
    { id:'s1', type:'shape', x:5.5,  y:1.2,  z:-4, shape:'torus',       color:'#c4956a', scale:0.7, rotSpeed:0.007 },
    { id:'s2', type:'shape', x:-5.5, y:-0.8, z:-3, shape:'octahedron',  color:'#8b6f47', scale:0.6, rotSpeed:0.01 },
    { id:'s3', type:'shape', x:0.5,  y:-3.5, z:-5, shape:'icosahedron', color:'#d4b090', scale:0.5, rotSpeed:0.005 },
    { id:'s4', type:'shape', x:-3,   y:3.8,  z:-4, shape:'dodecahedron',color:'#a08060', scale:0.4, rotSpeed:0.012, wireframe:true },
  ]
}

// Warm ambient particles
function Particles() {
  const ref = useRef()
  const count = 80
  const pos = useRef(new Float32Array(count*3))
  const sizes = useRef(new Float32Array(count))

  useEffect(() => {
    for (let i=0;i<count;i++) {
      pos.current[i*3]   = (Math.random()-0.5)*24
      pos.current[i*3+1] = (Math.random()-0.5)*14
      pos.current[i*3+2] = (Math.random()-0.5)*12 - 2
      sizes.current[i]   = Math.random()*0.06 + 0.02
    }
  },[])

  useFrame(state => {
    if(ref.current) {
      ref.current.rotation.y = state.clock.elapsedTime * 0.015
      ref.current.rotation.x = Math.sin(state.clock.elapsedTime*0.01)*0.05
    }
  })

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={pos.current} itemSize={3}/>
      </bufferGeometry>
      <pointsMaterial size={0.05} color="#c4956a" transparent opacity={0.4} sizeAttenuation/>
    </points>
  )
}

// Floating warm orbs in background
function WarmOrbs() {
  const orbs = useRef([
    { x:-6, y:4, z:-8, r:1.2, speed:0.003, phase:0 },
    { x:7,  y:-3, z:-7, r:0.8, speed:0.005, phase:2 },
    { x:0,  y:5,  z:-9, r:1.5, speed:0.002, phase:4 },
  ])
  const refs = [useRef(), useRef(), useRef()]

  useFrame(state => {
    orbs.current.forEach((orb,i) => {
      if(refs[i].current) {
        refs[i].current.position.y = orb.y + Math.sin(state.clock.elapsedTime*orb.speed + orb.phase)*0.5
        refs[i].current.material.opacity = 0.06 + Math.sin(state.clock.elapsedTime*0.5+orb.phase)*0.02
      }
    })
  })

  return (
    <>
      {orbs.current.map((orb,i) => (
        <mesh key={i} ref={refs[i]} position={[orb.x, orb.y, orb.z]}>
          <sphereGeometry args={[orb.r, 32, 32]}/>
          <meshStandardMaterial color="#c4956a" transparent opacity={0.06}
            emissive="#c4956a" emissiveIntensity={0.3}/>
        </mesh>
      ))}
    </>
  )
}

function ShapeObj({ obj, selected, onSelect }) {
  const ref = useRef()
  const [hovered, setHovered] = useState(false)

  const { scale } = useSpring({
    scale: hovered ? (obj.scale||0.5)*1.18 : selected ? (obj.scale||0.5)*1.08 : obj.scale||0.5,
    config: { tension:300, friction:50 },
  })

  useFrame(() => {
    if(ref.current) {
      ref.current.rotation.x += (obj.rotSpeed||0.008)
      ref.current.rotation.y += (obj.rotSpeed||0.008)*0.7
    }
  })

  const geo = {
    torus:        <torusGeometry args={[1,0.35,16,64]}/>,
    octahedron:   <octahedronGeometry args={[1]}/>,
    icosahedron:  <icosahedronGeometry args={[1]}/>,
    dodecahedron: <dodecahedronGeometry args={[1]}/>,
    cone:         <coneGeometry args={[0.8,1.8,8]}/>,
    sphere:       <sphereGeometry args={[1,32,32]}/>,
  }[obj.shape] || <sphereGeometry args={[1,32,32]}/>

  return (
    <animated.mesh ref={ref} position={[obj.x,obj.y,obj.z]} scale={scale}
      onClick={onSelect}
      onPointerEnter={()=>{setHovered(true);document.body.style.cursor='pointer'}}
      onPointerLeave={()=>{setHovered(false);document.body.style.cursor='auto'}}>
      {geo}
      <meshStandardMaterial color={obj.color||'#c4956a'} emissive={obj.color||'#c4956a'}
        emissiveIntensity={hovered?0.5:selected?0.3:0.1}
        roughness={0.4} metalness={0.25} transparent opacity={0.88}
        wireframe={obj.wireframe||false}/>
    </animated.mesh>
  )
}

function TextObj({ obj, selected, onSelect }) {
  const [hovered, setHovered] = useState(false)
  const groupRef = useRef()

  useFrame(state => {
    if(groupRef.current) {
      groupRef.current.position.y = obj.y + Math.sin(state.clock.elapsedTime*(obj.floatSpeed||1)+obj.x)*0.15
    }
  })

  return (
    <group ref={groupRef} position={[obj.x,obj.y,obj.z]}
      onClick={onSelect}
      onPointerEnter={()=>{setHovered(true);document.body.style.cursor='pointer'}}
      onPointerLeave={()=>{setHovered(false);document.body.style.cursor='auto'}}>
      <Text fontSize={obj.size||0.3} color={hovered?'#8b6f47':obj.color||'#2c2416'}
        anchorX="center" anchorY="middle" maxWidth={7} textAlign="center"
        outlineWidth={selected?0.012:0} outlineColor="#8b6f47">
        {obj.text}
      </Text>
      {(hovered||selected) && (
        <mesh position={[0,0,-0.05]}>
          <planeGeometry args={[obj.text.length*(obj.size||0.3)*0.58+0.5,(obj.size||0.3)+0.35]}/>
          <meshStandardMaterial color="#faf6ee" transparent opacity={0.55}/>
        </mesh>
      )}
    </group>
  )
}

function ImageObj({ obj, selected, onSelect }) {
  const [hovered,setHovered]=useState(false)
  const {scale}=useSpring({scale:hovered?1.06:selected?1.03:1,config:{tension:300,friction:50}})
  return (
    <animated.group position={[obj.x,obj.y,obj.z]} scale={scale} onClick={onSelect}
      onPointerEnter={()=>{setHovered(true);document.body.style.cursor='pointer'}}
      onPointerLeave={()=>{setHovered(false);document.body.style.cursor='auto'}}>
      <mesh position={[0,0,-0.05]}>
        <boxGeometry args={[2.2,2.6,0.04]}/>
        <meshStandardMaterial color="#fff" roughness={0.9}/>
      </mesh>
      {obj.caption&&(
        <Text position={[0,-1.0,0.06]} fontSize={0.13} color="#6b5a3e" anchorX="center" maxWidth={2}>
          {obj.caption}
        </Text>
      )}
    </animated.group>
  )
}

function BGScene({ objects, selected, onSelect, editMode }) {
  return (
    <>
      <ambientLight intensity={0.7} color="#f5efe8"/>
      <pointLight position={[8,8,5]}  intensity={1.5} color="#c4956a"/>
      <pointLight position={[-8,4,-5]} intensity={0.8} color="#8b6f47"/>
      <pointLight position={[0,-6,4]}  intensity={0.5} color="#d4b090"/>
      <directionalLight position={[5,10,5]} intensity={0.4} color="#ffe8d0"/>
      <WarmOrbs/>
      <Particles/>
      {objects.map(obj => {
        const props={key:obj.id,obj,selected:selected===obj.id,onSelect:()=>onSelect(obj.id)}
        if(obj.type==='text')  return <TextObj  {...props}/>
        if(obj.type==='shape') return <ShapeObj {...props}/>
        if(obj.type==='image') return <ImageObj {...props}/>
        return null
      })}
      <OrbitControls enablePan={editMode} enableZoom={true} enableRotate={true}
        maxDistance={20} minDistance={3}
        autoRotate={!editMode} autoRotateSpeed={0.1} zoomSpeed={0.6}/>
    </>
  )
}

function EditPanel({ selected, objects, onUpdate, onAdd, onDelete, onClose }) {
  const obj = objects.find(o=>o.id===selected)
  const fileRef = useRef()

  function field(label,key,type='text',opts={}) {
    return (
      <div style={{marginBottom:10}}>
        <div style={{fontSize:10,fontWeight:700,color:'var(--text-3)',textTransform:'uppercase',letterSpacing:0.5,marginBottom:4}}>{label}</div>
        <input type={type} value={obj?.[key]??''} onChange={e=>onUpdate({...obj,[key]:type==='number'?parseFloat(e.target.value)||0:e.target.value})}
          style={{width:'100%',padding:'6px 8px',borderRadius:8,background:'var(--bg-3)',
            border:'1px solid var(--border)',color:'var(--text-1)',fontSize:12,fontFamily:'inherit',outline:'none',boxSizing:'border-box'}} {...opts}/>
      </div>
    )
  }

  return (
    <div style={{
      position:'absolute',right:16,top:16,width:220,
      background:'rgba(var(--bg-0-rgb,250,248,244),0.97)',
      backdropFilter:'blur(16px)',
      border:'1px solid var(--border)',borderRadius:16,
      boxShadow:'var(--shadow-md)',zIndex:20,overflow:'hidden',
    }}>
      <div style={{padding:'12px 14px 8px',borderBottom:'1px solid var(--border)',
        display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <span style={{fontFamily:'var(--font-serif)',fontStyle:'italic',fontSize:15,color:'var(--accent)'}}>3D Board</span>
        <button onClick={onClose} style={{fontSize:12,color:'var(--text-3)',background:'none',border:'none',cursor:'pointer'}}>✕</button>
      </div>
      <div style={{padding:'8px 10px',display:'flex',gap:4,borderBottom:'1px solid var(--border)',flexWrap:'wrap'}}>
        {[
          {l:'✍️ Text',  fn:()=>onAdd({id:Date.now()+'',type:'text',x:(Math.random()-0.5)*8,y:(Math.random()-0.5)*4,z:-2,text:'New text',size:0.3,color:'#8b6f47',rotY:0,floatSpeed:1})},
          {l:'◈ Shape', fn:()=>onAdd({id:Date.now()+'',type:'shape',x:(Math.random()-0.5)*8,y:(Math.random()-0.5)*4,z:-3,shape:['torus','octahedron','icosahedron','dodecahedron','cone'][Math.floor(Math.random()*5)],color:'#c4956a',scale:0.5,rotSpeed:0.01})},
          {l:'🖼 Image', fn:()=>fileRef.current.click()},
        ].map(b=>(
          <button key={b.l} onClick={b.fn} style={{padding:'4px 8px',borderRadius:8,fontSize:10,fontWeight:600,
            color:'var(--accent)',background:'var(--accent-light)',border:'1px solid rgba(139,111,71,0.2)',cursor:'pointer'}}>
            {b.l}
          </button>
        ))}
        <input ref={fileRef} type="file" accept="image/*" style={{display:'none'}} onChange={e=>{
          const file=e.target.files[0];if(!file)return
          const r=new FileReader();r.onload=ev=>onAdd({id:Date.now()+'',type:'image',x:(Math.random()-0.5)*6,y:(Math.random()-0.5)*3,z:-2,src:ev.target.result,caption:'',scale:1})
          r.readAsDataURL(file);e.target.value=''
        }}/>
      </div>
      {obj?(
        <div style={{padding:'12px 14px',maxHeight:360,overflowY:'auto'}}>
          <div style={{fontSize:9,fontWeight:700,color:'var(--text-3)',textTransform:'uppercase',letterSpacing:1,marginBottom:10}}>
            Edit · {obj.type}
          </div>
          {obj.type==='text'&&<>{field('Text','text')}{field('Font Size','size','number',{step:0.05,min:0.1,max:2})}{field('Color','color','color')}{field('X','x','number',{step:0.5})}{field('Y','y','number',{step:0.5})}{field('Z Depth','z','number',{step:0.5})}</>}
          {obj.type==='shape'&&(
            <>
              <div style={{marginBottom:10}}>
                <div style={{fontSize:10,fontWeight:700,color:'var(--text-3)',textTransform:'uppercase',letterSpacing:0.5,marginBottom:4}}>Shape</div>
                <select value={obj.shape} onChange={e=>onUpdate({...obj,shape:e.target.value})}
                  style={{width:'100%',padding:'6px 8px',borderRadius:8,background:'var(--bg-3)',border:'1px solid var(--border)',color:'var(--text-1)',fontSize:12,outline:'none'}}>
                  {['torus','octahedron','icosahedron','dodecahedron','cone','sphere'].map(s=><option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              {field('Color','color','color')}{field('Scale','scale','number',{step:0.1,min:0.1,max:3})}{field('Spin Speed','rotSpeed','number',{step:0.002,min:0,max:0.05})}
              {field('X','x','number',{step:0.5})}{field('Y','y','number',{step:0.5})}{field('Z Depth','z','number',{step:0.5})}
              <label style={{display:'flex',alignItems:'center',gap:6,fontSize:12,color:'var(--text-2)',cursor:'pointer',marginBottom:10}}>
                <input type="checkbox" checked={!!obj.wireframe} onChange={e=>onUpdate({...obj,wireframe:e.target.checked})}/>Wireframe
              </label>
            </>
          )}
          {obj.type==='image'&&<>{field('Caption','caption')}{field('X','x','number',{step:0.5})}{field('Y','y','number',{step:0.5})}{field('Z Depth','z','number',{step:0.5})}</>}
          <button onClick={()=>onDelete(obj.id)} style={{width:'100%',padding:'7px',borderRadius:100,fontSize:11,fontWeight:600,
            background:'rgba(184,64,64,0.08)',color:'var(--red)',border:'1px solid rgba(184,64,64,0.2)',cursor:'pointer',marginTop:4}}>
            🗑 Delete
          </button>
        </div>
      ):(
        <div style={{padding:'16px 14px',textAlign:'center',color:'var(--text-3)',fontSize:12}}>
          Click any object to edit
        </div>
      )}
    </div>
  )
}

export function Background3D() {
  const [objects,  setObjects]  = useState(loadObjects)
  const [selected, setSelected] = useState(null)
  const [editMode, setEditMode] = useState(false)

  function update(u) { setObjects(prev=>{const n=prev.map(o=>o.id===u.id?u:o);saveObjects(n);return n}) }
  function add(obj)  { setObjects(prev=>{const n=[...prev,obj];saveObjects(n);setSelected(obj.id);return n}); setEditMode(true) }
  function del(id)   { setObjects(prev=>{const n=prev.filter(o=>o.id!==id);saveObjects(n);return n}); setSelected(null) }

  return (
    <div style={{width:'100%',height:'100%',position:'relative'}}>
      <Canvas
        camera={{position:[0,0,9],fov:55}}
        dpr={[1,1.5]}
        gl={{antialias:true,alpha:false}}
        style={{
          background:'linear-gradient(160deg, #fdf8f0 0%, #f5ede0 35%, #ede0d0 65%, #e5d8c8 100%)',
        }}
      >
        <Suspense fallback={null}>
          <BGScene objects={objects} selected={selected} onSelect={setSelected} editMode={editMode}/>
        </Suspense>
      </Canvas>

      <button onClick={()=>setEditMode(s=>!s)}
        style={{
          position:'absolute',bottom:72,right:16,
          padding:'7px 16px',borderRadius:100,fontSize:12,fontWeight:600,
          background:editMode?'var(--accent)':'rgba(250,246,238,0.92)',
          color:editMode?'#fff':'var(--accent)',
          border:'1px solid rgba(139,111,71,0.3)',
          backdropFilter:'blur(8px)',cursor:'pointer',
          boxShadow:'var(--shadow-sm)',transition:'all 0.2s',
          zIndex:30, pointerEvents:'auto',
        }}>
        {editMode?'✓ Done Editing':'✏️ Edit 3D Board'}
      </button>

      {editMode&&(
        <div style={{position:'absolute',top:0,right:0,bottom:0,zIndex:30,pointerEvents:'auto'}}>
          <EditPanel selected={selected} objects={objects}
            onUpdate={update} onAdd={add} onDelete={del} onClose={()=>setEditMode(false)}/>
        </div>
      )}
    </div>
  )
}
