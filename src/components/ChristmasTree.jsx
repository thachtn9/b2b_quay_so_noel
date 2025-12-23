import { useRef, useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const PARTICLE_COUNT = 12000
const SPARKLE_PERCENTAGE = 0.02

function ChristmasTree({ gesture, isSpinning, phase }) {
  const meshRef = useRef()
  const particlesRef = useRef({
    positions: new Float32Array(PARTICLE_COUNT * 3),
    targetPositions: new Float32Array(PARTICLE_COUNT * 3),
    velocities: new Float32Array(PARTICLE_COUNT * 3),
    colors: new Float32Array(PARTICLE_COUNT * 3),
    scales: new Float32Array(PARTICLE_COUNT),
    sparkleTimers: new Float32Array(PARTICLE_COUNT),
    originalColors: new Float32Array(PARTICLE_COUNT * 3),
    explosionVelocities: new Float32Array(PARTICLE_COUNT * 3),
  })

  // Christmas colors - balanced, softer greens
  const christmasColors = useMemo(() => [
    new THREE.Color('#2E7D32'), // Medium Green
    new THREE.Color('#388E3C'), // Forest Green  
    new THREE.Color('#1B5E20'), // Dark Green
    new THREE.Color('#FF0000').multiplyScalar(1.2), // Red
    new THREE.Color('#FFD700').multiplyScalar(1.5), // Gold
    new THREE.Color('#FFFAF0'), // Soft White
    new THREE.Color('#FF69B4').multiplyScalar(0.8), // Soft Pink
    new THREE.Color('#FFA500'), // Orange
  ], [])

  // Generate tree shape positions - improved cone shape
  const generateTreePosition = (index, total) => {
    const t = index / total
    
    // Tree parameters
    const treeHeight = 5.5
    const baseY = -2
    
    // Height distribution - more particles at bottom
    const heightFactor = Math.pow(t, 0.7)
    const y = baseY + heightFactor * treeHeight
    
    // Cone shape - radius decreases exponentially as y increases
    const normalizedY = (y - baseY) / treeHeight
    const baseRadius = 2.8
    const maxRadius = baseRadius * Math.pow(1 - normalizedY, 1.2)
    
    // Create layered spiral effect
    const layers = 12
    const layer = Math.floor(normalizedY * layers)
    const layerOffset = (layer % 2) * 0.1
    
    // Spiral pattern with variation
    const spiralTurns = 10
    const angle = t * Math.PI * 2 * spiralTurns + layerOffset
    
    // Add natural variation
    const radiusVariation = 0.3 + Math.random() * 0.7
    const radius = maxRadius * radiusVariation
    
    // Position with slight noise
    const noise = (Math.random() - 0.5) * 0.15
    const x = Math.cos(angle) * radius + noise
    const z = Math.sin(angle) * radius + noise
    const yNoise = (Math.random() - 0.5) * 0.1
    
    return { x, y: y + yNoise, z }
  }

  // Generate explosion positions
  const generateExplosionPosition = () => {
    const radius = 3 + Math.random() * 5
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    
    return {
      x: radius * Math.sin(phi) * Math.cos(theta),
      y: radius * Math.sin(phi) * Math.sin(theta),
      z: radius * Math.cos(phi)
    }
  }

  // Initialize particles
  useEffect(() => {
    const { positions, targetPositions, colors, scales, sparkleTimers, originalColors } = particlesRef.current

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3
      
      // Generate tree position
      const treePos = generateTreePosition(i, PARTICLE_COUNT)
      positions[i3] = treePos.x
      positions[i3 + 1] = treePos.y
      positions[i3 + 2] = treePos.z
      
      targetPositions[i3] = treePos.x
      targetPositions[i3 + 1] = treePos.y
      targetPositions[i3 + 2] = treePos.z

      // Color distribution - mostly green with decorations
      let color
      const colorRoll = Math.random()
      if (colorRoll < 0.65) {
        // Green tones (65%)
        color = christmasColors[Math.floor(Math.random() * 3)]
      } else if (colorRoll < 0.80) {
        // Gold/Yellow (15%)
        color = christmasColors[4]
      } else if (colorRoll < 0.90) {
        // Red (10%)
        color = christmasColors[3]
      } else {
        // White/Pink/Blue decorations (10%)
        color = christmasColors[5 + Math.floor(Math.random() * 3)]
      }
      
      colors[i3] = color.r
      colors[i3 + 1] = color.g
      colors[i3 + 2] = color.b
      
      originalColors[i3] = color.r
      originalColors[i3 + 1] = color.g
      originalColors[i3 + 2] = color.b

      // Random scales - smaller particles
      scales[i] = 0.015 + Math.random() * 0.025

      // Sparkle timers
      sparkleTimers[i] = Math.random() * 100
    }

    if (meshRef.current) {
      meshRef.current.instanceMatrix.needsUpdate = true
    }
  }, [christmasColors])

  // Update particles based on phase
  useEffect(() => {
    const { targetPositions, explosionVelocities, positions } = particlesRef.current

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3
      
      if (phase === 'exploding' || phase === 'gift') {
        // Generate explosion velocities - outward from center
        const x = positions[i3]
        const y = positions[i3 + 1]
        const z = positions[i3 + 2]
        
        // Direction from center
        const dist = Math.sqrt(x * x + y * y + z * z) || 1
        const speed = 5 + Math.random() * 10
        
        explosionVelocities[i3] = (x / dist) * speed + (Math.random() - 0.5) * 3
        explosionVelocities[i3 + 1] = (y / dist) * speed + Math.random() * 5 // More upward
        explosionVelocities[i3 + 2] = (z / dist) * speed + (Math.random() - 0.5) * 3
      } else if (phase === 'idle') {
        // Reset to tree shape
        const treePos = generateTreePosition(i, PARTICLE_COUNT)
        targetPositions[i3] = treePos.x
        targetPositions[i3 + 1] = treePos.y
        targetPositions[i3 + 2] = treePos.z
        
        // Reset velocities
        explosionVelocities[i3] = 0
        explosionVelocities[i3 + 1] = 0
        explosionVelocities[i3 + 2] = 0
      }
    }
  }, [phase])

  // Animation frame
  useFrame((state, delta) => {
    if (!meshRef.current) return

    const { positions, targetPositions, explosionVelocities, colors, scales, sparkleTimers, originalColors } = particlesRef.current
    const time = state.clock.elapsedTime
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3

      if (phase === 'exploding' || phase === 'gift') {
        // Apply explosion physics
        positions[i3] += explosionVelocities[i3] * delta
        positions[i3 + 1] += explosionVelocities[i3 + 1] * delta
        positions[i3 + 2] += explosionVelocities[i3 + 2] * delta
        
        // Apply gravity
        explosionVelocities[i3 + 1] -= 15 * delta
        
        // Air resistance
        explosionVelocities[i3] *= 0.99
        explosionVelocities[i3 + 1] *= 0.99
        explosionVelocities[i3 + 2] *= 0.99
        
        // Fade out particles that fall below ground
        if (positions[i3 + 1] < -5) {
          scales[i] *= 0.95
        }
      } else if (phase === 'idle') {
        // Smooth interpolation back to tree shape
        const lerpSpeed = 0.03
        positions[i3] += (targetPositions[i3] - positions[i3]) * lerpSpeed
        positions[i3 + 1] += (targetPositions[i3 + 1] - positions[i3 + 1]) * lerpSpeed
        positions[i3 + 2] += (targetPositions[i3 + 2] - positions[i3 + 2]) * lerpSpeed
        
        // Restore scale
        scales[i] += (0.015 + Math.random() * 0.025 - scales[i]) * 0.05
      } else {
        // During spinning - stay in tree shape
        const lerpSpeed = 0.05
        positions[i3] += (targetPositions[i3] - positions[i3]) * lerpSpeed
        positions[i3 + 1] += (targetPositions[i3 + 1] - positions[i3 + 1]) * lerpSpeed
        positions[i3 + 2] += (targetPositions[i3 + 2] - positions[i3 + 2]) * lerpSpeed
      }

      // Update position
      dummy.position.set(
        positions[i3],
        positions[i3 + 1],
        positions[i3 + 2]
      )

      // Sparkle effect - enhanced during spinning and explosion
      sparkleTimers[i] += delta * 10
      const sparkleChance = (phase === 'spinning' || phase === 'exploding') 
        ? SPARKLE_PERCENTAGE * 5 
        : SPARKLE_PERCENTAGE
      const isSparkle = Math.random() < sparkleChance * delta * 10

      if (isSparkle || sparkleTimers[i] > 100) {
        // HDR intensity burst
        const baseIntensity = phase === 'exploding' ? 4 : (phase === 'spinning' ? 3 : 2)
        const intensity = baseIntensity + Math.random() * 4
        colors[i3] = Math.min(originalColors[i3] * intensity, 1)
        colors[i3 + 1] = Math.min(originalColors[i3 + 1] * intensity, 1)
        colors[i3 + 2] = Math.min(originalColors[i3 + 2] * intensity, 1)
        if (phase !== 'exploding' && phase !== 'gift') {
          scales[i] = (0.015 + Math.random() * 0.025) * 2
        }
        sparkleTimers[i] = 0
      } else {
        // Fade back to original
        colors[i3] += (originalColors[i3] - colors[i3]) * 0.1
        colors[i3 + 1] += (originalColors[i3 + 1] - colors[i3 + 1]) * 0.1
        colors[i3 + 2] += (originalColors[i3 + 2] - colors[i3 + 2]) * 0.1
        if (phase !== 'exploding' && phase !== 'gift') {
          scales[i] += ((0.015 + Math.random() * 0.025) - scales[i]) * 0.1
        }
      }

      // Apply scale with animation
      const pulseSpeed = phase === 'spinning' ? 5 : 2
      const animatedScale = Math.max(scales[i] * (1 + Math.sin(time * pulseSpeed + i) * 0.15), 0.001)
      dummy.scale.setScalar(animatedScale)
      
      dummy.updateMatrix()
      meshRef.current.setMatrixAt(i, dummy.matrix)

      // Update color
      color.setRGB(colors[i3], colors[i3 + 1], colors[i3 + 2])
      meshRef.current.setColorAt(i, color)
    }

    meshRef.current.instanceMatrix.needsUpdate = true
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true
    }
  })

  return (
    <instancedMesh ref={meshRef} args={[null, null, PARTICLE_COUNT]}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial 
        toneMapped={false}
        transparent
        opacity={0.9}
      />
    </instancedMesh>
  )
}

export default ChristmasTree
