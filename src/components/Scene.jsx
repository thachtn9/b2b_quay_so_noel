import { useRef, useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import ChristmasTree from './ChristmasTree'
import StarTopper from './StarTopper'

function Scene({ gesture, isSpinning, spinProgress, phase }) {
  const groupRef = useRef()
  const spinRef = useRef({ rotation: 0, targetRotation: 0, velocity: 0 })

  // Handle spinning animation
  useFrame((state, delta) => {
    if (!groupRef.current) return

    if (phase === 'spinning') {
      // Accelerate then decelerate spinning
      const totalSpins = 8 // Số vòng quay
      const targetRotation = Math.PI * 2 * totalSpins
      
      // Easing function for smooth spin
      const progress = spinProgress
      let easedProgress
      
      if (progress < 0.3) {
        // Accelerate phase
        easedProgress = progress / 0.3
        spinRef.current.velocity = easedProgress * 20
      } else if (progress < 0.8) {
        // Full speed phase
        spinRef.current.velocity = 20
      } else {
        // Decelerate phase before explosion
        const decelProgress = (progress - 0.8) / 0.2
        spinRef.current.velocity = 20 * (1 - decelProgress * 0.5)
      }
      
      spinRef.current.rotation += delta * spinRef.current.velocity
      groupRef.current.rotation.y = spinRef.current.rotation
    } else if (phase === 'exploding') {
      // Continue spinning slowly during explosion
      spinRef.current.velocity *= 0.95
      spinRef.current.rotation += delta * spinRef.current.velocity
      groupRef.current.rotation.y = spinRef.current.rotation
    } else {
      // Slow down naturally when idle
      spinRef.current.velocity *= 0.95
      if (spinRef.current.velocity > 0.01) {
        spinRef.current.rotation += delta * spinRef.current.velocity
        groupRef.current.rotation.y = spinRef.current.rotation
      }
    }
  })

  return (
    <>
      {/* Ambient Light */}
      <ambientLight intensity={0.1} />
      
      {/* Point Lights */}
      <pointLight position={[10, 10, 10]} intensity={0.5} color="#FFD700" />
      <pointLight position={[-10, 10, -10]} intensity={0.3} color="#C41E3A" />
      <pointLight position={[0, -5, 5]} intensity={0.2} color="#228B22" />

      {/* Main Group */}
      <group ref={groupRef}>
        {/* Christmas Tree Particles */}
        <ChristmasTree 
          gesture={gesture} 
          isSpinning={isSpinning}
          phase={phase}
        />
        
        {/* Star on top */}
        <StarTopper position={[0, 4.5, 0]} visible={phase !== 'exploding' && phase !== 'gift'} />
      </group>

      {/* Ground reflection */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.5, 0]}>
        <circleGeometry args={[10, 64]} />
        <meshStandardMaterial 
          color="#0a0a0a" 
          metalness={0.8} 
          roughness={0.2}
        />
      </mesh>

      {/* Post Processing */}
      <EffectComposer>
        <Bloom 
          intensity={2}
          luminanceThreshold={0.1}
          luminanceSmoothing={0.9}
          mipmapBlur
        />
      </EffectComposer>
    </>
  )
}

export default Scene
