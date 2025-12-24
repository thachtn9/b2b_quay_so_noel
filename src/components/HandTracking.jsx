import { useState, useRef, useEffect, useCallback } from "react";
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

function HandTracking({ onGestureChange, showPreview = true, isSpinning = false, phase = "idle", trackingDisabled = false }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [isEnabled, setIsEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState("");
  const [handDetected, setHandDetected] = useState(false);
  const [currentGesture, setCurrentGesture] = useState("none");
  const [fingerStatus, setFingerStatus] = useState({
    thumb: false,
    index: false,
    middle: false,
    ring: false,
    pinky: false,
  });

  // Refs for MediaPipe
  const landmarkerRef = useRef(null);
  const animationFrameRef = useRef(null);
  const streamRef = useRef(null);
  const isEnabledRef = useRef(false);

  // Ref for callback to avoid stale closure
  const onGestureChangeRef = useRef(onGestureChange);
  const trackingDisabledRef = useRef(trackingDisabled);

  // Keep ref updated
  useEffect(() => {
    onGestureChangeRef.current = onGestureChange;
  }, [onGestureChange]);

  // Keep trackingDisabled ref updated
  useEffect(() => {
    trackingDisabledRef.current = trackingDisabled;
  }, [trackingDisabled]);

  // Gesture stability tracking
  const gestureHistoryRef = useRef([]);
  const lastReportedGestureRef = useRef("none");
  const noneGestureTimeoutRef = useRef(null); // Timeout for none gesture debounce
  const GESTURE_HISTORY_LENGTH = 4; // Number of frames to consider (reduced for faster response)
  const GESTURE_THRESHOLD = 2; // Minimum frames with same gesture (reduced for faster response)
  const NONE_GESTURE_DELAY = 800; // 0.8 second delay before reporting "none" (hand removed)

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

  // Determine stable gesture from history
  const getStableGesture = useCallback((newGesture) => {
    gestureHistoryRef.current.push(newGesture);

    if (gestureHistoryRef.current.length > GESTURE_HISTORY_LENGTH) {
      gestureHistoryRef.current.shift();
    }

    // Count occurrences of each gesture
    const counts = {};
    gestureHistoryRef.current.forEach((g) => {
      counts[g] = (counts[g] || 0) + 1;
    });

    // Find gesture with most occurrences
    let maxCount = 0;
    let stableGesture = lastReportedGestureRef.current; // Default to last reported instead of "none"
    
    for (const [gesture, count] of Object.entries(counts)) {
      if (count > maxCount && count >= GESTURE_THRESHOLD) {
        maxCount = count;
        stableGesture = gesture;
      }
    }

    // Special case: If we see ANY "open" in recent history and last gesture was "fist",
    // be more responsive to "open" gesture (important for stopping the spin)
    if (lastReportedGestureRef.current === "fist" && counts["open"] >= 1 && newGesture === "open") {
      // Give "open" priority when transitioning from fist
      stableGesture = "open";
    }

    // If no gesture meets threshold, return "detecting" instead of falling back
    // This prevents false "none" reports when hand is still present but gesture is unclear
    if (maxCount < GESTURE_THRESHOLD && gestureHistoryRef.current.length >= GESTURE_HISTORY_LENGTH) {
      stableGesture = "detecting";
    }

    return stableGesture;
  }, []);

  // Analyze hand and determine gesture
  const analyzeHand = useCallback(
    (handLandmarks) => {
      if (!handLandmarks || handLandmarks.length < 21) return;

      const fingers = calculateFingerStates(handLandmarks);
      setFingerStatus(fingers);

      // Count extended fingers
      const extendedCount = Object.values(fingers).filter(Boolean).length;

      // Determine raw gesture
      let rawGesture = "detecting"; // Default: hand detected but gesture unclear
      if (extendedCount >= 4) {
        rawGesture = "open"; // Mở tay ra - 4+ fingers extended
      } else if (extendedCount <= 1) {
        rawGesture = "fist"; // Nắm tay lại - 0-1 fingers extended
      }
      // 2-3 fingers: gesture unclear, keep as "detecting" (hand still detected)

      // Get stable gesture
      const stableGesture = getStableGesture(rawGesture);
      setCurrentGesture(stableGesture);

      // Only report gesture change if it's different AND tracking is not disabled
      if (stableGesture !== lastReportedGestureRef.current && !trackingDisabledRef.current) {
        lastReportedGestureRef.current = stableGesture;
        if (onGestureChangeRef.current) {
          onGestureChangeRef.current(stableGesture);
        }
      }
    },
    [calculateFingerStates, getStableGesture]
  );

  // Main prediction loop
  const predict = useCallback(() => {
    if (landmarkerRef.current && videoRef.current && videoRef.current.readyState >= 2) {
      const startTimeMs = performance.now();
      const results = landmarkerRef.current.detectForVideo(videoRef.current, startTimeMs);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");

      if (ctx && showPreview) {
        // Clear canvas with dark transparent background (no camera image)
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "rgba(17, 24, 39, 0.95)"; // Dark background
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      if (results.landmarks && results.landmarks.length > 0) {
        const handLandmarks = results.landmarks[0];

        // Clear none gesture timeout since hand is detected
        if (noneGestureTimeoutRef.current) {
          clearTimeout(noneGestureTimeoutRef.current);
          noneGestureTimeoutRef.current = null;
        }

        // Draw Skeleton on canvas
        if (ctx && showPreview) {
          drawSkeleton(handLandmarks, ctx);
        }

        setHandDetected(true);
        analyzeHand(handLandmarks);
      } else {
        setHandDetected(false);
        setFingerStatus({
          thumb: false,
          index: false,
          middle: false,
          ring: false,
          pinky: false,
        });

        // Only report "none" after a delay to handle flickers
        // This prevents stopping the spin when hand detection temporarily fails
        if (!noneGestureTimeoutRef.current && lastReportedGestureRef.current !== "none") {
          noneGestureTimeoutRef.current = setTimeout(() => {
            // Clear gesture history
            gestureHistoryRef.current = [];
            lastReportedGestureRef.current = "none";
            setCurrentGesture("none");
            if (onGestureChangeRef.current) {
              onGestureChangeRef.current("none");
            }
            noneGestureTimeoutRef.current = null;
          }, NONE_GESTURE_DELAY);
        }
      }
    }
    // Continue loop only if still enabled
    if (isEnabledRef.current) {
      animationFrameRef.current = requestAnimationFrame(predict);
    }
  }, [analyzeHand, drawSkeleton, showPreview, getStableGesture]);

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
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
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

      setLoadingStatus("Sẵn sàng nhận diện cử chỉ tay!");

      // Start detection loop
      isEnabledRef.current = true;
      setIsEnabled(true);
      predict();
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
    isEnabledRef.current = false;

    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    // Clear none gesture timeout
    if (noneGestureTimeoutRef.current) {
      clearTimeout(noneGestureTimeoutRef.current);
      noneGestureTimeoutRef.current = null;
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
    gestureHistoryRef.current = [];
    lastReportedGestureRef.current = "none";

    setIsEnabled(false);
    setHandDetected(false);
    setCurrentGesture("none");
    setFingerStatus({
      thumb: false,
      index: false,
      middle: false,
      ring: false,
      pinky: false,
    });

    if (onGestureChangeRef.current) {
      onGestureChangeRef.current("none");
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopTracking();
    };
  }, [stopTracking]);

  const getGestureEmoji = () => {
    switch (currentGesture) {
      case "open":
        return "🖐️";
      case "fist":
        return "✊";
      default:
        return "❓";
    }
  };

  const getGestureName = () => {
    switch (currentGesture) {
      case "open":
        return "Mở tay ra";
      case "fist":
        return "Nắm tay lại";
      default:
        return "Chờ nhận diện...";
    }
  };

  const getGestureAction = () => {
    // When idle/waiting - show instruction based on current gesture
    if (phase === "idle" && !isSpinning) {
      if (currentGesture === "open") {
        return "→ Nắm tay để quay!";
      } else if (currentGesture === "fist") {
        return "→ Mở tay ra trước!";
      } else {
        return "→ Mở tay ra trước!";
      }
    }
    // When spinning - show instruction to open hand
    if (phase === "spinning" && isSpinning) {
      if (currentGesture === "fist") {
        return "→ Mở tay để mở quà!";
      } else if (currentGesture === "open") {
        return "⏳ Đang chờ...";
      }
    }
    // When gift shown
    if (phase === "gift") {
      return "→ Mở tay để đóng quà";
    }
    return "";
  };

  return (
    <div className={`fixed bottom-4 right-4 z-50 transition-opacity duration-300 ${trackingDisabled ? "opacity-0" : "opacity-100"}`}>
      {/* Hidden video element */}
      <video ref={videoRef} autoPlay playsInline muted className="hidden" />

      {/* Compact Control Panel */}
      <div className="bg-gray-900/95 backdrop-blur-sm rounded-xl shadow-2xl border border-gray-700 overflow-hidden">
        {/* Header with toggle button */}
        <div className="p-3 bg-gradient-to-r from-red-900/50 to-green-900/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">🖐️</span>
            <span className="text-white font-semibold text-sm">Hand Tracking</span>
          </div>

          {!isEnabled ? (
            <button onClick={startTracking} disabled={isLoading} className="px-3 py-1.5 bg-green-600 hover:bg-green-700 rounded-lg text-white text-sm font-medium transition-colors disabled:opacity-50 flex items-center gap-1">
              {isLoading ? (
                <>
                  <span className="animate-spin">⏳</span>
                  <span>Đang tải...</span>
                </>
              ) : (
                <>
                  <span>📸</span>
                  <span>Bật</span>
                </>
              )}
            </button>
          ) : (
            <button onClick={stopTracking} className="px-3 py-1.5 bg-red-600 hover:bg-red-700 rounded-lg text-white text-sm font-medium transition-colors flex items-center gap-1">
              <span>⏹️</span>
              <span>Tắt</span>
            </button>
          )}
        </div>

        {/* Loading Status */}
        {isLoading && loadingStatus && <div className="px-3 py-2 bg-blue-900/50 text-blue-200 text-xs text-center animate-pulse">{loadingStatus}</div>}

        {/* Error Message */}
        {error && <div className="px-3 py-2 bg-red-900/50 text-red-200 text-xs text-center">{error}</div>}

        {/* Camera Preview & Status */}
        {isEnabled && showPreview && (
          <div className="p-2">
            {/* Camera Feed */}
            <div className="relative rounded-lg overflow-hidden border border-gray-700">
              <canvas ref={canvasRef} width={320} height={240} className="w-full max-w-[320px] bg-gray-800" />

              {/* Hand detection indicator */}
              <div className={`absolute top-2 left-2 px-2 py-0.5 rounded text-xs font-medium ${handDetected ? "bg-green-500/90 text-white" : "bg-yellow-500/90 text-black"}`}>{handDetected ? "✓ Đã phát hiện tay" : "⏳ Đang chờ..."}</div>
            </div>

            {/* Gesture Display */}
            <div className="mt-2 flex items-center justify-between bg-gray-800 rounded-lg p-2">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{getGestureEmoji()}</span>
                <div>
                  <div className="text-white text-sm font-medium">{getGestureName()}</div>
                  <div className="text-green-400 text-xs">{getGestureAction()}</div>
                </div>
              </div>

              {/* Finger indicators */}
              <div className="flex gap-0.5">
                {Object.entries(fingerStatus).map(([finger, isExtended]) => (
                  <div key={finger} className={`w-2 h-6 rounded-full transition-colors ${isExtended ? "bg-green-500" : "bg-gray-600"}`} title={`${finger}: ${isExtended ? "Duỗi" : "Gập"}`} />
                ))}
              </div>
            </div>

            {/* Instructions */}
            <div className="mt-2 text-gray-400 text-xs space-y-0.5">
              <div>
                ✊ <strong className="text-yellow-400">Nắm tay</strong> → Quay cây thông
              </div>
              <div>
                🖐️ <strong className="text-green-400">Mở tay</strong> → Mở quà
              </div>
            </div>
          </div>
        )}

        {/* Minimal status when preview is hidden but tracking is enabled */}
        {isEnabled && !showPreview && (
          <div className="p-2 flex items-center gap-2 text-sm">
            <span className={`w-2 h-2 rounded-full ${handDetected ? "bg-green-500" : "bg-yellow-500"} animate-pulse`} />
            <span className="text-2xl">{getGestureEmoji()}</span>
            <span className="text-white">{getGestureName()}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default HandTracking;
