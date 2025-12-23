import { useState, useCallback, Suspense, useRef, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import Scene from './components/Scene'
import UI from './components/UI'
import HandTracking from './components/HandTracking'
import GiftReveal from './components/GiftReveal'
import SnowEffect from './components/SnowEffect'

function App() {
  const [gesture, setGesture] = useState('none') // none, open, fist
  const [showGift, setShowGift] = useState(false)
  const [luckyNumber, setLuckyNumber] = useState(null)
  const [isSpinning, setIsSpinning] = useState(false)
  const [spinProgress, setSpinProgress] = useState(0)
  const [phase, setPhase] = useState('idle') // idle, spinning, exploding, gift
  const [numberRange, setNumberRange] = useState({ min: 1, max: 100 })
  const spinAnimationRef = useRef(null)

  const generateLuckyNumber = useCallback(() => {
    const { min, max } = numberRange
    return Math.floor(Math.random() * (max - min + 1)) + min
  }, [numberRange])

  const handleSpin = useCallback(() => {
    if (isSpinning) return
    
    setIsSpinning(true)
    setShowGift(false)
    setLuckyNumber(null)
    setSpinProgress(0)
    setPhase('spinning')

    // Phase 1: Spin for 3 seconds
    const spinDuration = 3000
    const startTime = Date.now()
    
    const animateSpin = () => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / spinDuration, 1)
      setSpinProgress(progress)
      
      if (progress < 1) {
        spinAnimationRef.current = requestAnimationFrame(animateSpin)
      } else {
        // Phase 2: Explode
        setPhase('exploding')
        
        // Phase 3: After explosion, show gift
        setTimeout(() => {
          setPhase('gift')
          setShowGift(true)
          
          // Reveal number after gift animation
          setTimeout(() => {
            const number = generateLuckyNumber()
            setLuckyNumber(number)
            setIsSpinning(false)
          }, 1500)
        }, 1500) // Explosion duration
      }
    }
    
    spinAnimationRef.current = requestAnimationFrame(animateSpin)
  }, [isSpinning, generateLuckyNumber])

  useEffect(() => {
    return () => {
      if (spinAnimationRef.current) {
        cancelAnimationFrame(spinAnimationRef.current)
      }
    }
  }, [])

  const handleGestureChange = useCallback((newGesture) => {
    setGesture(newGesture)
    
    // Trigger spin on fist gesture
    if (newGesture === 'fist' && !isSpinning) {
      handleSpin()
    }
  }, [handleSpin, isSpinning])

  const handleReset = useCallback(() => {
    setShowGift(false)
    setLuckyNumber(null)
    setPhase('idle')
    setIsSpinning(false)
    setSpinProgress(0)
  }, [])

  return (
    <div className="w-full h-full relative bg-black">
      {/* 3D Canvas */}
      <Canvas
        camera={{ position: [0, 2, 8], fov: 60 }}
        gl={{ antialias: true, alpha: false }}
        dpr={[1, 2]}
      >
        <color attach="background" args={['#000000']} />
        <Suspense fallback={null}>
          <Scene 
            gesture={gesture} 
            isSpinning={isSpinning}
            spinProgress={spinProgress}
            phase={phase}
          />
        </Suspense>
        <OrbitControls 
          enablePan={false}
          enableZoom={true}
          minDistance={5}
          maxDistance={15}
          maxPolarAngle={Math.PI / 2}
        />
      </Canvas>

      {/* Snow Effect */}
      <SnowEffect />

      {/* UI Overlay */}
      <UI 
        onSpin={handleSpin}
        onReset={handleReset}
        isSpinning={isSpinning}
        gesture={gesture}
        numberRange={numberRange}
        setNumberRange={setNumberRange}
      />

      {/* Gift Reveal */}
      <GiftReveal 
        show={showGift}
        number={luckyNumber}
        onClose={handleReset}
      />

      {/* Hand Tracking */}
      <HandTracking 
        onGestureChange={handleGestureChange}
        currentGesture={gesture}
      />
    </div>
  )
}

export default App
