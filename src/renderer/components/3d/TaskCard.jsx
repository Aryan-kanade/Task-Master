import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text, RoundedBox } from '@react-three/drei'
import { useSpring, animated } from '@react-spring/three'

const PRIORITY_COLORS = { low:'#5a8a5a', medium:'#c4a028', high:'#c47028', critical:'#b84040' }
const STATUS_Z = { current:0, upcoming:-2.5, completed:-7 }

export function TaskCard({ task, position, onClick, isSelected }) {
  const meshRef = useRef()
  const [hovered, setHovered] = useState(false)
  const now = new Date()
  const taskTime = new Date(task.time)
  const diff = now - taskTime
  let status = 'upcoming'
  const isCompleted = task.completed === true || task.completed === 1
  if (isCompleted) status = 'completed'
  else if (diff >= 0 && diff < (task.duration||30)*60*1000) status = 'current'

  const priorityColor = PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.medium

  const { scale, posZ } = useSpring({
    scale: hovered ? 1.06 : isSelected ? 1.03 : 1,
    posZ: STATUS_Z[status] + (hovered ? 0.4 : 0),
    config: { mass:1, tension:300, friction:60 },
  })

  useFrame((state) => {
    if (meshRef.current && status === 'current') {
      meshRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.4) * 0.015
    }
  })

  const cardColor = isCompleted ? '#ede8df' : status === 'current' ? '#faf6ee' : '#f7f3eb'
  const timeStr = new Date(task.time).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })

  return (
    <animated.group
      position-x={position[0]}
      position-y={position[1]}
      position-z={posZ}
      scale={scale}
      onClick={onClick}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      ref={meshRef}
    >
      {/* Card body */}
      <RoundedBox args={[3.4, 1.9, 0.1]} radius={0.1} smoothness={4}>
        <meshStandardMaterial
          color={cardColor}
          roughness={0.85}
          metalness={0.05}
          transparent
          opacity={isCompleted ? 0.55 : 0.96}
        />
      </RoundedBox>

      {/* Border glow on hover/current */}
      {(hovered || isSelected || status === 'current') && (
        <RoundedBox args={[3.45, 1.95, 0.08]} radius={0.11} smoothness={4}>
          <meshStandardMaterial
            color={priorityColor}
            emissive={priorityColor}
            emissiveIntensity={hovered ? 0.8 : 0.4}
            transparent opacity={0.25}
          />
        </RoundedBox>
      )}

      {/* Left accent bar */}
      <mesh position={[-1.6, 0, 0.06]}>
        <boxGeometry args={[0.06, 1.6, 0.02]} />
        <meshStandardMaterial color={priorityColor} emissive={priorityColor} emissiveIntensity={0.5} />
      </mesh>

      {/* Priority dot */}
      <mesh position={[-1.35, 0.65, 0.07]}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshStandardMaterial color={priorityColor} emissive={priorityColor} emissiveIntensity={1.5} />
      </mesh>

      {/* Title */}
      <Text position={[-0.9, 0.52, 0.07]} fontSize={0.2} color={task.completed ? '#9e8a6e' : '#2c2416'} anchorX="left" maxWidth={2.7}>
  {isCompleted ? `✓ ${task.title.slice(0,28)}${task.title.length>28?'…':''}` : task.title.slice(0,28)+(task.title.length>28?'…':'')}
      </Text>

      {/* Time */}
      <Text position={[-0.9, 0.15, 0.07]} fontSize={0.15} color={status === 'current' ? priorityColor : '#9e8a6e'} anchorX="left">
        {status === 'current' ? `▶ ${timeStr}` : timeStr}
      </Text>

      {/* Duration + repeat */}
      <Text position={[-0.9, -0.15, 0.07]} fontSize={0.13} color="#b4a08a" anchorX="left">
        {task.duration || 30}min · {task.priority}{task.repeatDays?.length > 0 ? ' · ↻' : ''}
      </Text>

      {/* Status badge */}
      <Text position={[1.4, -0.65, 0.07]} fontSize={0.11} color="#c4b090" anchorX="right">
        {status}
      </Text>

      {/* Current ring */}
      {status === 'current' && (
        <mesh position={[0, 0, -0.07]}>
          <torusGeometry args={[1.8, 0.012, 8, 64]} />
          <meshStandardMaterial color={priorityColor} emissive={priorityColor} emissiveIntensity={4} transparent opacity={0.6} />
        </mesh>
      )}
    </animated.group>
  )
}
