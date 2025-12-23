import { useState, useRef, useEffect, useCallback } from 'react'
import { Hands } from '@mediapipe/hands'
import { Camera } from '@mediapipe/camera_utils'

function HandTracking({ onGestureChange, currentGesture }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const [isEnabled, setIsEnabled] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const handsRef = useRef(null)
  const cameraRef = useRef(null)

  const detectGesture = useCallback((landmarks) => {
    if (!landmarks || landmarks.length === 0) return 'none'

    const hand = landmarks[0]
    
    // Finger tip and base landmarks
    const fingerTips = [8, 12, 16, 20] // Index, Middle, Ring, Pinky
    const fingerBases = [6, 10, 14, 18]
    const thumbTip = 4
    const thumbBase = 2

    // Count extended fingers
    let extendedFingers = 0

    // Check each finger
    fingerTips.forEach((tipIdx, i) => {
      const tip = hand[tipIdx]
      const base = hand[fingerBases[i]]
      if (tip.y < base.y) {
        extendedFingers++
      }
    })

    // Check thumb (horizontal movement)
    const thumb = hand[thumbTip]
    const thumbBasePos = hand[thumbBase]
    if (Math.abs(thumb.x - thumbBasePos.x) > 0.05) {
      extendedFingers++
    }

    // Determine gesture
    if (extendedFingers >= 4) {
      return 'open' // Open palm
    } else if (extendedFingers <= 1) {
      return 'fist' // Clenched fist
    }

    return 'none'
  }, [])

  const onResults = useCallback((results) => {
    if (!canvasRef.current) return

    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      // Draw hand landmarks
      const landmarks = results.multiHandLandmarks[0]
      
      ctx.fillStyle = '#FFD700'
      ctx.strokeStyle = '#FFD700'
      
      landmarks.forEach((landmark) => {
        const x = landmark.x * canvas.width
        const y = landmark.y * canvas.height
        
        ctx.beginPath()
        ctx.arc(x, y, 3, 0, 2 * Math.PI)
        ctx.fill()
      })

      // Detect and report gesture
      const gesture = detectGesture(results.multiHandLandmarks)
      onGestureChange(gesture)
    } else {
      onGestureChange('none')
    }
  }, [detectGesture, onGestureChange])

  const startTracking = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)

      // Get video stream
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: 320, 
          height: 240,
          facingMode: 'user'
        } 
      })

      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }

      // Initialize MediaPipe Hands
      const hands = new Hands({
        locateFile: (file) => {
          return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
        }
      })

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.5
      })

      hands.onResults(onResults)
      handsRef.current = hands

      // Start camera
      if (videoRef.current) {
        const camera = new Camera(videoRef.current, {
          onFrame: async () => {
            if (handsRef.current && videoRef.current) {
              await handsRef.current.send({ image: videoRef.current })
            }
          },
          width: 320,
          height: 240
        })
        
        await camera.start()
        cameraRef.current = camera
      }

      setIsEnabled(true)
      setIsLoading(false)
    } catch (err) {
      console.error('Hand tracking error:', err)
      setError('Không thể khởi động camera. Vui lòng cấp quyền truy cập camera.')
      setIsLoading(false)
    }
  }, [onResults])

  const stopTracking = useCallback(() => {
    if (cameraRef.current) {
      cameraRef.current.stop()
      cameraRef.current = null
    }

    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks()
      tracks.forEach(track => track.stop())
      videoRef.current.srcObject = null
    }

    if (handsRef.current) {
      handsRef.current.close()
      handsRef.current = null
    }

    setIsEnabled(false)
    onGestureChange('none')
  }, [onGestureChange])

  useEffect(() => {
    return () => {
      stopTracking()
    }
  }, [stopTracking])

  const getGestureIcon = () => {
    switch (currentGesture) {
      case 'open': return '🖐️'
      case 'fist': return '✊'
      default: return '👋'
    }
  }

  const getGestureText = () => {
    switch (currentGesture) {
      case 'open': return 'Bàn tay mở - Phát nổ!'
      case 'fist': return 'Nắm tay - Quay số!'
      default: return 'Đang chờ cử chỉ...'
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {/* Toggle Button */}
      {!isEnabled && (
        <button
          onClick={startTracking}
          disabled={isLoading}
          className="btn-christmas px-6 py-3 rounded-lg text-white font-semibold flex items-center gap-2"
        >
          {isLoading ? (
            <>
              <span className="animate-spin">⏳</span>
              Đang tải...
            </>
          ) : (
            <>
              <span>📸</span>
              Bật Hand Tracking
            </>
          )}
        </button>
      )}

      {/* Error Message */}
      {error && (
        <div className="mt-2 p-3 bg-red-900/80 border border-red-500 rounded-lg text-red-200 text-sm max-w-[250px]">
          {error}
        </div>
      )}

      {/* Webcam Container */}
      {isEnabled && (
        <div className="space-y-2">
          {/* Gesture Indicator */}
          <div className="gesture-indicator flex items-center gap-2">
            <span className="text-2xl">{getGestureIcon()}</span>
            <span>{getGestureText()}</span>
          </div>

          {/* Video Container */}
          <div className="webcam-container relative">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0"
            />
            <canvas
              ref={canvasRef}
              width={320}
              height={240}
              className="absolute inset-0 w-full h-full"
              style={{ transform: 'scaleX(-1)' }}
            />
            
            {/* Close Button */}
            <button
              onClick={stopTracking}
              className="absolute top-2 right-2 w-6 h-6 bg-red-600 hover:bg-red-700 rounded-full text-white text-xs flex items-center justify-center"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default HandTracking
