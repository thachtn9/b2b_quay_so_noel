import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

function StarTopper({ position, visible = true }) {
  const starRef = useRef()
  const glowRef = useRef()

  useFrame((state) => {
    if (starRef.current) {
      starRef.current.rotation.y += 0.02
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 3) * 0.1
      starRef.current.scale.setScalar(pulse)
    }
    if (glowRef.current) {
      const glowPulse = 1.5 + Math.sin(state.clock.elapsedTime * 2) * 0.3
      glowRef.current.scale.setScalar(glowPulse)
    }
  })

  if (!visible) return null

  // Create star shape
  const starShape = new THREE.Shape()
  const outerRadius = 0.4
  const innerRadius = 0.15
  const spikes = 5

  for (let i = 0; i < spikes * 2; i++) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius
    const angle = (i * Math.PI) / spikes - Math.PI / 2
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    
    if (i === 0) {
      starShape.moveTo(x, y)
    } else {
      starShape.lineTo(x, y)
    }
  }
  starShape.closePath()

  return (
    <group position={position}>
      {/* Glow sphere behind star */}
      <mesh ref={glowRef}>
        <sphereGeometry args={[0.5, 32, 32]} />
        <meshBasicMaterial 
          color="#FFD700" 
          transparent 
          opacity={0.3}
          toneMapped={false}
        />
      </mesh>

      {/* Main star */}
      <mesh ref={starRef}>
        <extrudeGeometry 
          args={[
            starShape, 
            { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 }
          ]} 
        />
        <meshStandardMaterial 
          color="#FFD700"
          emissive="#FFD700"
          emissiveIntensity={2}
          metalness={0.8}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>

      {/* Point light from star */}
      <pointLight 
        color="#FFD700" 
        intensity={2} 
        distance={5}
        decay={2}
      />
    </group>
  )
}

export default StarTopper
