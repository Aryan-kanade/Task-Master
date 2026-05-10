import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text, RoundedBox } from '@react-three/drei'
import { useSpring, animated } from '@react-spring/three'

const GOLD   = '#c4956a'
const GREEN  = '#4ade80'
const RED    = '#f87171'
const PURPLE = '#a78bfa'
const BLUE   = '#60a5fa'
const BG     = '#0d1117'
const PANEL  = '#161b22'

// Animated glowing bar
function Bar3D({ value, maxVal, x, z, color, delay, label }) {
  const h = maxVal > 0 ? Math.max((value / maxVal) * 2.8, value > 0 ? 0.12 : 0) : 0
  const { sy, py } = useSpring({
    from: { sy: 0.001, py: -1.4 },
    to:   { sy: Math.max(h, 0.001), py: -1.4 + h / 2 },
    delay,
    config: { mass: 1, tension: 100, friction: 22 },
  })
  return (
    <animated.group position-x={x} position-y={py} position-z={z || 0}>
      <animated.mesh scale-y={sy}>
        <boxGeometry args={[0.38, 1, 0.38]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} metalness={0.3} roughness={0.4} />
      </animated.mesh>
      <Text position={[0, h / 2 + 0.22, 0.22]} fontSize={0.17} color="#e2e8f0" anchorX="center">{value}</Text>
      {label && <Text position={[0, -h / 2 - 0.35, 0.22]} fontSize={0.14} color="#64748b" anchorX="center">{label}</Text>}
    </animated.group>
  )
}

// Donut ring for completion rate
function DonutRing({ pct, radius, color }) {
  const ref = useRef()
  useFrame((s) => { if (ref.current) ref.current.rotation.z = s.clock.elapsedTime * 0.4 })
  const segments = 64
  const filled = Math.round(pct * segments)
  return (
    <group ref={ref}>
      {Array.from({ length: segments }).map((_, i) => {
        const angle = (i / segments) * Math.PI * 2
        const active = i < filled
        return (
          <mesh key={i} position={[Math.cos(angle) * radius, Math.sin(angle) * radius, 0]}>
            <boxGeometry args={[0.08, 0.22, 0.08]} />
            <meshStandardMaterial
              color={active ? color : '#1e293b'}
              emissive={active ? color : '#0f172a'}
              emissiveIntensity={active ? 0.6 : 0.1}
            />
          </mesh>
        )
      })}
    </group>
  )
}

// Floating stat card
function StatCard({ x, y, z, label, value, color, sub }) {
  return (
    <group position={[x, y, z || 0]}>
      <mesh>
        <boxGeometry args={[1.8, 1.0, 0.06]} />
        <meshStandardMaterial color={PANEL} metalness={0.2} roughness={0.8} />
      </mesh>
      {/* accent line */}
      <mesh position={[-0.86, 0, 0.04]}>
        <boxGeometry args={[0.06, 0.9, 0.04]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} />
      </mesh>
      <Text position={[0.1, 0.2, 0.06]} fontSize={0.32} color={color} anchorX="center" fontWeight={800}>{value}</Text>
      <Text position={[0.1, -0.18, 0.06]} fontSize={0.13} color="#64748b" anchorX="center">{label}</Text>
      {sub && <Text position={[0.1, -0.35, 0.06]} fontSize={0.11} color="#334155" anchorX="center">{sub}</Text>}
    </group>
  )
}

export function AnalyticsChart({ data, tasks }) {
  const groupRef = useRef()

  useFrame((s) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.15) * 0.06
    }
  })

  const stats = useMemo(() => {
    if (!tasks) return { total: 0, done: 0, active: 0, rate: 0, high: 0 }
    const done   = tasks.filter(t => t.completed).length
    const total  = tasks.length
    const active = tasks.filter(t => !t.completed).length
    const high   = tasks.filter(t => !t.completed && (t.priority==='high'||t.priority==='critical')).length
    return { total, done, active, rate: total > 0 ? done / total : 0, high }
  }, [tasks])

  // Build fallback data from tasks if analytics DB is empty
  const chartData = useMemo(() => {
    if (data && Array.isArray(data) && data.length > 0) return data
    if (!tasks || !tasks.length) return []
    // Build last 7 days from task data
    const map = {}
    const now = new Date()
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(d.getDate() - i)
      const key = d.toISOString().split('T')[0]
      map[key] = { date: key, completed: 0, missed: 0, focus_time: 0 }
    }
    tasks.forEach(t => {
      const key = new Date(t.time).toISOString().split('T')[0]
      if (!map[key]) return
      if (t.completed === true || t.completed === 1) map[key].completed++
      else if (new Date(t.time) < now) map[key].missed++
    })
    return Object.values(map).sort((a,b) => a.date.localeCompare(b.date))
  }, [data, tasks])

  if (!chartData || chartData.length === 0) {
    return (
      <group>
        <Text position={[0, 0.5, 0]} fontSize={0.35} color={GOLD} anchorX="center">No data yet</Text>
        <Text position={[0, 0, 0]} fontSize={0.2} color="#475569" anchorX="center">Add and complete tasks to see charts</Text>
      </group>
    )
  }
  const recent = chartData.slice(0, 7).reverse()

  const maxVal  = Math.max(...chartData.map(d => Math.max(d.completed||0, d.missed||0, 1)))
  // recent already defined above from chartData

  return (
    <group ref={groupRef} position={[0, 0.5, 0]}>
      {/* ── Floor ── */}
      <mesh rotation={[-Math.PI/2, 0, 0]} position={[0, -1.8, 0]}>
        <planeGeometry args={[20, 12]} />
        <meshStandardMaterial color="#080c10" metalness={0.05} roughness={0.95} />
      </mesh>
      {/* grid lines */}
      {[...Array(5)].map((_,i) => (
        <mesh key={i} rotation={[-Math.PI/2,0,0]} position={[0, -1.79 + i*0.45, 0]}>
          <planeGeometry args={[18, 0.008]} />
          <meshStandardMaterial color="#1e293b" transparent opacity={0.6}/>
        </mesh>
      ))}

      {/* ── Title ── */}
      <Text position={[-4.5, 2.8, 0]} fontSize={0.38} color={GOLD} anchorX="left" fontStyle="italic">
        Productivity Overview
      </Text>
      <Text position={[-4.5, 2.3, 0]} fontSize={0.16} color="#475569" anchorX="left">
        {new Date().toLocaleDateString([], {weekday:'long',year:'numeric',month:'long',day:'numeric'})}
      </Text>

      {/* ── Donut — completion rate ── */}
      <group position={[5.2, 0.8, 0]}>
        <DonutRing pct={stats.rate} radius={0.9} color={GREEN} />
        <Text position={[0, 0.18, 0]} fontSize={0.38} color={GREEN} anchorX="center" fontWeight={800}>
          {Math.round(stats.rate * 100)}%
        </Text>
        <Text position={[0, -0.2, 0]} fontSize={0.15} color="#64748b" anchorX="center">Completion</Text>
      </group>

      {/* ── Stat cards ── */}
      <StatCard x={-5.2} y={1.8} label="Total Tasks"  value={stats.total}  color={BLUE}   sub="all time" />
      <StatCard x={-3.0} y={1.8} label="Completed"    value={stats.done}   color={GREEN}  sub="finished" />
      <StatCard x={-0.8} y={1.8} label="Active"       value={stats.active} color={GOLD}   sub="pending"  />
      <StatCard x={1.4}  y={1.8} label="High Priority" value={stats.high}  color={RED}    sub="urgent"   />

      {/* ── Bar chart — last 7 days ── */}
      <Text position={[-4.5, 0.6, 0]} fontSize={0.2} color="#475569" anchorX="left">Last 7 Days</Text>
      {recent.map((d, i) => {
        const x    = -3.5 + i * 1.2
        const date = new Date(d.date)
        const lbl  = date.toLocaleDateString([], { weekday: 'short' })
        return (
          <group key={d.date}>
            <Bar3D value={d.completed||0} maxVal={maxVal} x={x-0.22} z={0} color={GREEN}  delay={i*50}     label=""  />
            <Bar3D value={d.missed||0}    maxVal={maxVal} x={x+0.22} z={0} color={RED}    delay={i*50+25}  label={lbl} />
          </group>
        )
      })}

      {/* Focus time bar (if any) */}
      {chartData.some(d => d.focus_time > 0) && (
        <>
          <Text position={[2.2, 0.6, 0]} fontSize={0.2} color="#475569" anchorX="left">Focus Hours</Text>
          {recent.map((d, i) => {
            const hrs = (d.focus_time||0) / 3600
            const maxH = Math.max(...recent.map(r=>(r.focus_time||0)/3600), 1)
            return (
              <Bar3D key={d.date+'f'} value={Math.round(hrs*10)/10} maxVal={maxH}
                x={2.4 + i*0.9} color={PURPLE} delay={i*60+200} label={i===0?new Date(d.date).toLocaleDateString([],{weekday:'short'}):''} />
            )
          })}
        </>
      )}

      {/* ── Legend ── */}
      <group position={[-4.5, -0.9, 0]}>
        <mesh position={[0.1, 0, 0.02]}><boxGeometry args={[0.25, 0.12, 0.06]}/><meshStandardMaterial color={GREEN} emissive={GREEN} emissiveIntensity={0.5}/></mesh>
        <Text position={[0.35, 0, 0.03]} fontSize={0.14} color="#94a3b8" anchorX="left">Completed</Text>
        <mesh position={[1.6, 0, 0.02]}><boxGeometry args={[0.25, 0.12, 0.06]}/><meshStandardMaterial color={RED} emissive={RED} emissiveIntensity={0.5}/></mesh>
        <Text position={[1.85, 0, 0.03]} fontSize={0.14} color="#94a3b8" anchorX="left">Missed</Text>
        <mesh position={[3.1, 0, 0.02]}><boxGeometry args={[0.25, 0.12, 0.06]}/><meshStandardMaterial color={PURPLE} emissive={PURPLE} emissiveIntensity={0.5}/></mesh>
        <Text position={[3.35, 0, 0.03]} fontSize={0.14} color="#94a3b8" anchorX="left">Focus Time</Text>
      </group>
    </group>
  )
}
