import { useState, useRef, useEffect, useCallback, Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Text, Line } from "@react-three/drei";
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

// 3D Hand visualization component
function Hand3D({ landmarks, fingerStatus }) {
  const groupRef = useRef();

  useFrame(() => {
    if (groupRef.current) {
      groupRef.current.rotation.y += 0.003;
    }
  });

  if (!landmarks || landmarks.length === 0 || !landmarks[0] || landmarks[0].length < 21) {
    return (
      <group ref={groupRef}>
        <mesh>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#444" wireframe />
        </mesh>
        <Text position={[0, -1.5, 0]} fontSize={0.25} color="yellow" anchorX="center">
          Chờ nhận diện bàn tay...
        </Text>
      </group>
    );
  }

  const hand = landmarks[0];
  const scale = 4;
  const offsetX = 0.5;
  const offsetY = 0.5;

  const fingertips = [4, 8, 12, 16, 20];

  // Convert normalized coordinates to 3D positions
  const getPosition = (point) => {
    if (!point || typeof point.x !== "number" || typeof point.y !== "number") {
      return null;
    }
    const x = (point.x - offsetX) * scale;
    const y = -(point.y - offsetY) * scale;
    const z = (point.z || 0) * scale * 0.5;

    if (!isFinite(x) || !isFinite(y) || !isFinite(z)) {
      return null;
    }
    return [x, y, z];
  };

  // All bone connections
  const connections = [
    // Thumb
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    // Index
    [0, 5],
    [5, 6],
    [6, 7],
    [7, 8],
    // Middle
    [0, 9],
    [9, 10],
    [10, 11],
    [11, 12],
    // Ring
    [0, 13],
    [13, 14],
    [14, 15],
    [15, 16],
    // Pinky
    [0, 17],
    [17, 18],
    [18, 19],
    [19, 20],
    // Palm
    [5, 9],
    [9, 13],
    [13, 17],
  ];

  return (
    <group ref={groupRef}>
      {/* Draw joints as spheres */}
      {hand.map((point, index) => {
        const pos = getPosition(point);
        if (!pos) return null;

        const isFingertip = fingertips.includes(index);
        const isWrist = index === 0;

        let color = "#FF4444";
        if (isWrist) color = "#FFFFFF";
        else if (isFingertip) color = "#00FF00";

        return (
          <mesh key={`joint-${index}`} position={pos}>
            <sphereGeometry args={[isWrist ? 0.15 : isFingertip ? 0.12 : 0.08, 16, 16]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} />
          </mesh>
        );
      })}

      {/* Draw bones as lines */}
      {connections.map(([startIdx, endIdx], i) => {
        const startPos = getPosition(hand[startIdx]);
        const endPos = getPosition(hand[endIdx]);

        if (!startPos || !endPos) return null;

        return <Line key={`line-${i}`} points={[startPos, endPos]} color="#00FF00" lineWidth={2} />;
      })}
    </group>
  );
}

function HandTrackingTest() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [isEnabled, setIsEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState("");
  const [fingerStatus, setFingerStatus] = useState({
    thumb: false,
    index: false,
    middle: false,
    ring: false,
    pinky: false,
  });
  const [gesture, setGesture] = useState("none");
  const [debugInfo, setDebugInfo] = useState(null);
  const [landmarks, setLandmarks] = useState(null);
  const [handDetected, setHandDetected] = useState(false);

  // Refs for MediaPipe
  const landmarkerRef = useRef(null);
  const animationFrameRef = useRef(null);
  const streamRef = useRef(null);

  // Refs for gesture tracking (swipe detection)
  const handPositionHistory = useRef([]);
  const lastGestureTime = useRef(0);
  const SWIPE_THRESHOLD = 0.15; // Minimum distance for swipe
  const SWIPE_COOLDOWN = 500; // ms between gesture detections
  const HISTORY_LENGTH = 10; // Number of frames to track

  // Draw skeleton on canvas
  const drawSkeleton = useCallback((handLandmarks, ctx) => {
    const connections = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4], // Thumb
      [0, 5],
      [5, 6],
      [6, 7],
      [7, 8], // Index
      [0, 9],
      [9, 10],
      [10, 11],
      [11, 12], // Middle
      [0, 13],
      [13, 14],
      [14, 15],
      [15, 16], // Ring
      [0, 17],
      [17, 18],
      [18, 19],
      [19, 20], // Pinky
      [5, 9],
      [9, 13],
      [13, 17], // Palm knuckles
      [0, 17], // Palm base to pinky base
    ];

    const width = ctx.canvas.width;
    const height = ctx.canvas.height;

    // Draw Lines
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#00f3ff"; // Cyan neon

    connections.forEach(([start, end]) => {
      const p1 = handLandmarks[start];
      const p2 = handLandmarks[end];

      // Mirror X for display
      const x1 = (1 - p1.x) * width;
      const y1 = p1.y * height;
      const x2 = (1 - p2.x) * width;
      const y2 = p2.y * height;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    });

    // Draw Joints
    const fingertips = [4, 8, 12, 16, 20];
    handLandmarks.forEach((p, index) => {
      const x = (1 - p.x) * width;
      const y = p.y * height;
      const isFingertip = fingertips.includes(index);

      ctx.fillStyle = isFingertip ? "#FFD700" : "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, isFingertip ? 8 : 4, 0, 2 * Math.PI);
      ctx.fill();
    });
  }, []);

  // Calculate finger states
  const calculateFingerStates = useCallback((handLandmarks) => {
    // Helper to calc distance between two landmarks
    const dist = (i1, i2) => {
      const dx = handLandmarks[i1].x - handLandmarks[i2].x;
      const dy = handLandmarks[i1].y - handLandmarks[i2].y;
      const dz = handLandmarks[i1].z - handLandmarks[i2].z;
      return Math.sqrt(dx * dx + dy * dy + dz * dz);
    };

    // Thumb: Is Tip further from PinkyMCP(17) than IP is?
    const thumbIsOpen = dist(4, 17) > dist(3, 17);

    // Fingers: Compare distance of Tip to Wrist vs PIP to Wrist
    const indexIsOpen = dist(8, 0) > dist(6, 0);
    const middleIsOpen = dist(12, 0) > dist(10, 0);
    const ringIsOpen = dist(16, 0) > dist(14, 0);
    const pinkyIsOpen = dist(20, 0) > dist(18, 0);

    return {
      thumb: thumbIsOpen,
      index: indexIsOpen,
      middle: middleIsOpen,
      ring: ringIsOpen,
      pinky: pinkyIsOpen,
    };
  }, []);

  // Analyze hand and determine gesture
  const analyzeHand = useCallback(
    (handLandmarks) => {
      if (!handLandmarks || handLandmarks.length < 21) return;

      const fingers = calculateFingerStates(handLandmarks);
      setFingerStatus(fingers);

      // Count extended fingers
      const extendedCount = Object.values(fingers).filter(Boolean).length;

      // Get palm center (average of wrist and middle finger base)
      const wrist = handLandmarks[0];
      const middleBase = handLandmarks[9];
      const palmCenterX = (wrist.x + middleBase.x) / 2;
      const currentTime = performance.now();

      // Add current position to history
      handPositionHistory.current.push({
        x: palmCenterX,
        time: currentTime,
      });

      // Keep only recent history
      if (handPositionHistory.current.length > HISTORY_LENGTH) {
        handPositionHistory.current.shift();
      }

      // Determine gesture
      let detectedGesture = "none";

      // Check for swipe gestures first (need history)
      if (handPositionHistory.current.length >= 5 && currentTime - lastGestureTime.current > SWIPE_COOLDOWN) {
        const oldest = handPositionHistory.current[0];
        const newest = handPositionHistory.current[handPositionHistory.current.length - 1];
        const deltaX = newest.x - oldest.x;
        const timeDelta = newest.time - oldest.time;

        // Only detect swipe if movement is fast enough (within 500ms)
        if (timeDelta < 500 && Math.abs(deltaX) > SWIPE_THRESHOLD) {
          if (deltaX > 0) {
            // Note: Camera is mirrored, so positive deltaX means swipe left visually
            detectedGesture = "swipe_left";
          } else {
            detectedGesture = "swipe_right";
          }
          lastGestureTime.current = currentTime;
          handPositionHistory.current = []; // Reset history after swipe
        }
      }

      // If no swipe, check static gestures
      if (detectedGesture === "none") {
        if (extendedCount === 5) {
          detectedGesture = "open";
        } else if (extendedCount === 0) {
          detectedGesture = "fist";
        }
      }

      setGesture(detectedGesture);

      // Debug info
      const indexTip = handLandmarks[8];
      const thumbTip = handLandmarks[4];
      setDebugInfo({
        extendedCount,
        palmX: palmCenterX.toFixed(3),
        historyLen: handPositionHistory.current.length,
      });
    },
    [calculateFingerStates]
  );

  // Main prediction loop
  const predict = useCallback(() => {
    if (landmarkerRef.current && videoRef.current && videoRef.current.readyState >= 2) {
      const startTimeMs = performance.now();
      const results = landmarkerRef.current.detectForVideo(videoRef.current, startTimeMs);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");

      if (ctx) {
        // Clear and draw video (mirrored)
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.scale(-1, 1);
        ctx.translate(-canvas.width, 0);
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        ctx.restore();
      }

      if (results.landmarks && results.landmarks.length > 0) {
        const handLandmarks = results.landmarks[0];

        // Draw Skeleton on canvas
        if (ctx) {
          drawSkeleton(handLandmarks, ctx);
        }

        // Normalize landmarks for 3D view
        const normalizedLandmarks = handLandmarks.map((lm) => ({
          x: lm.x,
          y: lm.y,
          z: lm.z,
        }));
        setLandmarks([normalizedLandmarks]);
        setHandDetected(true);

        // Analyze hand
        analyzeHand(handLandmarks);
      } else {
        // Clear if no hand detected
        setLandmarks(null);
        setHandDetected(false);
        setFingerStatus({
          thumb: false,
          index: false,
          middle: false,
          ring: false,
          pinky: false,
        });
        setGesture("none");
        setDebugInfo(null);
      }
    }
    animationFrameRef.current = requestAnimationFrame(predict);
  }, [analyzeHand, drawSkeleton]);

  // Start tracking
  const startTracking = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      setLoadingStatus("Đang khởi tạo MediaPipe Vision...");

      // Initialize MediaPipe Vision
      const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm");

      setLoadingStatus("Đang tải model Hand Landmarker...");

      landmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numHands: 1,
      });

      setLoadingStatus("Đang yêu cầu quyền camera...");

      // Check if getUserMedia is supported
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Trình duyệt không hỗ trợ camera. Vui lòng sử dụng Chrome, Firefox hoặc Edge.");
      }

      // Get video stream
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user",
        },
      });

      streamRef.current = stream;
      setLoadingStatus("Đã kết nối camera...");

      if (videoRef.current) {
        videoRef.current.srcObject = stream;

        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error("Video load timeout")), 10000);
          videoRef.current.onloadedmetadata = () => {
            clearTimeout(timeout);
            videoRef.current.play().then(resolve).catch(reject);
          };
        });

        if (canvasRef.current) {
          canvasRef.current.width = videoRef.current.videoWidth || 640;
          canvasRef.current.height = videoRef.current.videoHeight || 480;
        }
      }

      setLoadingStatus("Model đã sẵn sàng! Bắt đầu nhận diện...");

      // Start detection loop
      predict();

      setIsEnabled(true);
      setIsLoading(false);
      setLoadingStatus("");
    } catch (err) {
      console.error("Hand tracking error:", err);
      let errorMessage = "Không thể khởi động camera.";

      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        errorMessage = "Bạn đã từ chối quyền truy cập camera. Vui lòng cho phép trong cài đặt trình duyệt.";
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        errorMessage = "Không tìm thấy camera. Vui lòng kiểm tra camera của bạn.";
      } else if (err.name === "NotReadableError" || err.name === "TrackStartError") {
        errorMessage = "Camera đang được sử dụng bởi ứng dụng khác.";
      } else if (err.message) {
        errorMessage = err.message;
      }

      setError(errorMessage);
      setIsLoading(false);
      setLoadingStatus("");

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    }
  }, [predict]);

  // Stop tracking
  const stopTracking = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks();
      tracks.forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }

    landmarkerRef.current = null;

    setIsEnabled(false);
    setLandmarks(null);
    setHandDetected(false);
    setFingerStatus({
      thumb: false,
      index: false,
      middle: false,
      ring: false,
      pinky: false,
    });
    setGesture("none");
    setDebugInfo(null);
  }, []);

  useEffect(() => {
    return () => {
      stopTracking();
    };
  }, [stopTracking]);

  const getGestureEmoji = () => {
    switch (gesture) {
      case "open":
        return "🖐️";
      case "fist":
        return "✊";
      case "swipe_left":
        return "👈";
      case "swipe_right":
        return "👉";
      default:
        return "❓";
    }
  };

  const getGestureName = () => {
    switch (gesture) {
      case "open":
        return "Mở tay ra";
      case "fist":
        return "Nắm tay lại";
      case "swipe_left":
        return "Xoay sang trái";
      case "swipe_right":
        return "Xoay sang phải";
      default:
        return "Không nhận diện";
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-4">
      <h1 className="text-3xl font-bold text-center mb-6">🖐️ Hand Tracking với MediaPipe Vision</h1>

      <div className="max-w-7xl mx-auto">
        {/* Control Buttons */}
        <div className="flex justify-center gap-4 mb-6">
          {!isEnabled ? (
            <button onClick={startTracking} disabled={isLoading} className="px-6 py-3 bg-green-600 hover:bg-green-700 rounded-lg font-semibold transition-colors disabled:opacity-50">
              {isLoading ? "⏳ Đang tải..." : "📸 Bật Camera"}
            </button>
          ) : (
            <button onClick={stopTracking} className="px-6 py-3 bg-red-600 hover:bg-red-700 rounded-lg font-semibold transition-colors">
              ⏹️ Tắt Camera
            </button>
          )}
        </div>

        {/* Loading Status */}
        {isLoading && loadingStatus && (
          <div className="mb-6 p-4 bg-blue-900/80 border border-blue-500 rounded-lg text-blue-200 text-center">
            <div className="animate-pulse">{loadingStatus}</div>
          </div>
        )}

        {/* Error Message */}
        {error && <div className="mb-6 p-4 bg-red-900/80 border border-red-500 rounded-lg text-red-200 text-center">{error}</div>}

        {/* Hidden video element */}
        <video ref={videoRef} autoPlay playsInline muted className="hidden" />

        {/* Camera Preview while loading OR Main Content when enabled */}
        {(isLoading || isEnabled) && (
          <div className={isLoading ? "mb-6" : ""}>
            {isLoading ? (
              <div>
                <h3 className="text-lg font-bold mb-2 text-center">Camera Preview</h3>
                <div className="max-w-xl mx-auto relative">
                  <canvas ref={canvasRef} width={640} height={480} className="w-full rounded-lg border-2 border-gray-700" />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                {/* Video/Canvas */}
                <div className="xl:col-span-1">
                  <h3 className="text-lg font-bold mb-2 text-center">Camera Feed</h3>
                  <div className="relative">
                    <canvas ref={canvasRef} width={640} height={480} className="w-full rounded-lg border-2 border-gray-700" />
                  </div>
                </div>

                {/* 3D Hand View */}
                <div className="xl:col-span-1">
                  <h3 className="text-lg font-bold mb-2 text-center">
                    3D Hand View
                    <span className={`ml-2 text-sm ${handDetected ? "text-green-400" : "text-yellow-400"}`}>{handDetected ? "✓ Đã phát hiện" : "⏳ Đang chờ..."}</span>
                  </h3>
                  <div className="h-[360px] rounded-lg border-2 border-gray-700 overflow-hidden bg-gradient-to-b from-gray-800 to-gray-900 relative">
                    <Canvas camera={{ position: [0, 0, 5], fov: 50 }}>
                      <ambientLight intensity={0.5} />
                      <pointLight position={[10, 10, 10]} intensity={1} />
                      <pointLight position={[-10, -10, -10]} intensity={0.5} />
                      <Suspense fallback={null}>
                        <Hand3D landmarks={landmarks} fingerStatus={fingerStatus} />
                      </Suspense>
                      <OrbitControls enableZoom={true} enablePan={false} />
                    </Canvas>
                    <div className="absolute bottom-2 left-2 text-xs text-gray-400 bg-black/50 px-2 py-1 rounded">Landmarks: {landmarks ? `${landmarks[0]?.length || 0} points` : "null"}</div>
                  </div>
                </div>

                {/* Status Panel */}
                <div className="xl:col-span-1 space-y-4">
                  {/* Gesture Display */}
                  <div className="bg-gray-800 rounded-lg p-4 text-center">
                    <div className="text-5xl mb-2">{getGestureEmoji()}</div>
                    <div className="text-xl font-bold">{getGestureName()}</div>
                  </div>

                  {/* Finger Status */}
                  <div className="bg-gray-800 rounded-lg p-4">
                    <h3 className="text-lg font-bold mb-3">Trạng thái ngón tay</h3>
                    <div className="grid grid-cols-5 gap-1">
                      {Object.entries(fingerStatus).map(([finger, isExtended]) => (
                        <div key={finger} className={`p-2 rounded-lg text-center transition-colors ${isExtended ? "bg-green-600" : "bg-gray-700"}`}>
                          <div className="text-xl mb-1">
                            {finger === "thumb" && "👍"}
                            {finger === "index" && "👆"}
                            {finger === "middle" && "🖕"}
                            {finger === "ring" && "💍"}
                            {finger === "pinky" && "🤙"}
                          </div>
                          <div className="text-[10px] capitalize">{finger}</div>
                          <div className="text-[10px]">{isExtended ? "Duỗi" : "Gập"}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Debug Info */}
                  {debugInfo && (
                    <div className="bg-gray-800 rounded-lg p-4">
                      <h3 className="text-lg font-bold mb-2">Debug Info</h3>
                      <div className="font-mono text-xs space-y-1">
                        <div>Extended: {debugInfo.extendedCount}</div>
                        <div>Palm X: {debugInfo.palmX}</div>
                        <div>History: {debugInfo.historyLen} frames</div>
                      </div>
                    </div>
                  )}

                  {/* Instructions */}
                  <div className="bg-gray-800 rounded-lg p-4">
                    <h3 className="text-lg font-bold mb-2">Hướng dẫn</h3>
                    <ul className="space-y-1 text-gray-300 text-sm">
                      <li>
                        👈 <strong>Xoay sang trái</strong> - Di chuyển tay sang trái
                      </li>
                      <li>
                        👉 <strong>Xoay sang phải</strong> - Di chuyển tay sang phải
                      </li>
                      <li>
                        ✊ <strong>Nắm tay lại</strong> - Gập tất cả ngón tay
                      </li>
                      <li>
                        🖐️ <strong>Mở tay ra</strong> - Duỗi tất cả ngón tay
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Initial Instructions */}
        {!isEnabled && !isLoading && (
          <div className="text-center text-gray-400">
            <p className="text-xl mb-4">Nhấn "Bật Camera" để bắt đầu test hand tracking</p>
            <p className="mb-2">Sử dụng MediaPipe Vision + React Three Fiber</p>
            <p className="text-sm">Đảm bảo bạn đã cấp quyền truy cập camera cho trình duyệt</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default HandTrackingTest;
