import { Suspense, useRef, useState, useMemo } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Stars, Environment } from '@react-three/drei'
import { useSelector, useDispatch } from 'react-redux'
import { TaskCard } from './TaskCard'
import { AnalyticsChart } from './AnalyticsChart'
import { setTasks } from '../../store/tasksSlice'
import { toggleComplete } from '../../store/tasksSlice'

function SceneLights() {
  const lightRef = useRef()
  useFrame((state) => {
    if (lightRef.current) {
      lightRef.current.position.x = Math.sin(state.clock.elapsedTime * 0.3) * 8
      lightRef.current.position.z = Math.cos(state.clock.elapsedTime * 0.3) * 8
    }
  })
  return (
    <>
      <ambientLight intensity={0.15} />
      <pointLight ref={lightRef} intensity={2} color="#c4956a" position={[5, 5, 5]} />
      <pointLight position={[-5, 3, -5]} intensity={1} color="#8b6f47" />
      <pointLight position={[0, -3, 3]} intensity={0.5} color="#d4b06a" />
      <directionalLight position={[0, 10, 5]} intensity={0.3} color="#f5f0e8" />
    </>
  )
}

function TaskBoard({ tasks, selectedId, onSelect, showAnalytics, analyticsData }) {
  const dispatch = useDispatch()
  const { camera } = useThree()

  const tasksByStatus = useMemo(() => {
    const now = new Date()
    return tasks.map((t) => {
      const taskTime = new Date(t.time)
      const diff = now - taskTime
      if (t.completed) return { ...t, _status: 'completed' }
      if (diff >= 0 && diff < 30 * 60 * 1000) return { ...t, _status: 'current' }
      return { ...t, _status: 'upcoming' }
    })
  }, [tasks])

  const current = tasksByStatus.filter((t) => t._status === 'current')
  const upcoming = tasksByStatus.filter((t) => t._status === 'upcoming')
  const completed = tasksByStatus.filter((t) => t._status === 'completed')

  // Layout: current center, upcoming forward, completed back
  const cardPositions = useMemo(() => {
    const positions = []
    const cols = 3
    const xSpacing = 3.8
    const ySpacing = 2.2

    current.forEach((t, i) => {
      positions.push({
        task: t,
        pos: [(i % cols - Math.min(current.length - 1, 1)) * xSpacing, 1, 0],
      })
    })
    upcoming.forEach((t, i) => {
      positions.push({
        task: t,
        pos: [(i % cols - Math.min(upcoming.length - 1, cols / 2)) * xSpacing,
              -Math.floor(i / cols) * ySpacing, -2.5],
      })
    })
    completed.slice(0, 6).forEach((t, i) => {
      positions.push({
        task: t,
        pos: [(i % cols - Math.min(completed.length - 1, cols / 2)) * xSpacing,
              -Math.floor(i / cols) * ySpacing + 1, -7],
      })
    })
    return positions
  }, [tasksByStatus])

  if (showAnalytics) {
    return <AnalyticsChart data={analyticsData} tasks={tasks} />
  }

  return (
    <group>
      {cardPositions.map(({ task, pos }) => (
        <TaskCard
          key={task.id}
          task={task}
          position={pos}
          isSelected={selectedId === task.id}
          onClick={() => onSelect(task)}
        />
      ))}
      {tasks.length === 0 && (
        <group>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.5, 32, 32]} />
            <meshStandardMaterial color="#1e293b" emissive="#6366f1" emissiveIntensity={0.3} />
          </mesh>
        </group>
      )}
    </group>
  )
}

export function Scene3D({ selectedId, onSelect, showAnalytics, analyticsData }) {
  const rawTasks = useSelector((s) => s.tasks.items)
  const tasks = rawTasks.map(t => ({
    ...t,
    completed: t.completed === true || t.completed === 1,
  }))

  return (
    <div style={{ width: '100%', height: '100%', background: 'transparent', pointerEvents: 'auto' }}>
      <Canvas
        camera={{ position: [0, 2, 10], fov: 60 }}
        dpr={[1, 1.5]}
        performance={{ min: 0.5 }}
        gl={{ antialias: true, alpha: true }}
      >
        <SceneLights />
        
        <Suspense fallback={null}>
          <Environment preset="dawn" />
          <TaskBoard
            tasks={tasks}
            selectedId={selectedId}
            onSelect={onSelect}
            showAnalytics={showAnalytics}
            analyticsData={analyticsData}
          />
        </Suspense>
        <OrbitControls
          enablePan={true}
          enableZoom={true}
          enableRotate={true}
          maxDistance={25}
          minDistance={3}
          target={[0, 0, 0]}
          autoRotate={tasks.length === 0}
          autoRotateSpeed={0.5}
        />
      </Canvas>
    </div>
  )
}
