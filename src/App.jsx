import { useState, useCallback, Suspense, useRef, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import Scene from "./components/Scene";
import UI from "./components/UI";
import HandTracking from "./components/HandTracking";
import GiftReveal from "./components/GiftReveal";
import SnowEffect from "./components/SnowEffect";

// Sound utility for hand tracking states
let spinningAudio = null; // Track spinning sound to stop it later

const playTrackingSound = (soundType) => {
  const soundMap = {
    firstOpen: "/media/sound_1.wav", // Mở tay ra để nhận diện đầu tiên
    fist: "/media/sound_2.wav", // Nắm tay lại
    openForGift: "/media/sound_c.wav", // Mở tay ra để nhận quà
    spinning: "/media/sound_quay_so.mp3", // Âm thanh khi đang quay số
    giftReveal: "/media/sound_phan_qua.wav", // Âm thanh khi phần quà hiện ra
    luckyStar: "/media/sound_lucky.wav", // Âm thanh khi nhận được ngôi sao may mắn
  };

  // Stop spinning sound when openForGift
  if (soundType === "openForGift" && spinningAudio) {
    spinningAudio.pause();
    spinningAudio.currentTime = 0;
    spinningAudio = null;
  }

  const soundPath = soundMap[soundType];
  if (soundPath) {
    const audio = new Audio(soundPath);
    audio.volume = 0.7;

    // For spinning sound, loop it and keep reference
    if (soundType === "spinning") {
      audio.loop = true;
      spinningAudio = audio;
    }

    audio.play().catch((err) => {
      console.warn("Failed to play tracking sound:", err);
    });
  }
};

// Stop spinning sound utility
const stopSpinningSound = () => {
  if (spinningAudio) {
    spinningAudio.pause();
    spinningAudio.currentTime = 0;
    spinningAudio = null;
  }
};

// LocalStorage keys
const STORAGE_KEYS = {
  NUMBER_RANGE: "lottery_number_range",
  LUCKY_STAR_COUNT: "lottery_lucky_star_count",
  DRAWN_NUMBERS: "lottery_drawn_numbers",
  SHOW_3D_HAND: "lottery_show_3d_hand",
};

// Load from localStorage
const loadFromStorage = (key, defaultValue) => {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : defaultValue;
  } catch {
    return defaultValue;
  }
};

// Save to localStorage
const saveToStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error("Failed to save to localStorage:", e);
  }
};

function App() {
  const [gesture, setGesture] = useState("none"); // none, open, fist
  const [showGift, setShowGift] = useState(false);
  const [luckyNumber, setLuckyNumber] = useState(null);
  const [hasLuckyStar, setHasLuckyStar] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isLocked, setIsLocked] = useState(false); // Lock spinning until space is pressed
  const [spinProgress, setSpinProgress] = useState(0);
  const [phase, setPhase] = useState("idle"); // idle, spinning, exploding, gift

  // Load settings from localStorage
  const [numberRange, setNumberRange] = useState(() => loadFromStorage(STORAGE_KEYS.NUMBER_RANGE, { min: 1, max: 60 }));
  const [luckyStarCount, setLuckyStarCount] = useState(() => loadFromStorage(STORAGE_KEYS.LUCKY_STAR_COUNT, 3));
  const [drawnNumbers, setDrawnNumbers] = useState(() => loadFromStorage(STORAGE_KEYS.DRAWN_NUMBERS, []));

  const spinAnimationRef = useRef(null);
  const gestureDelayRef = useRef(null); // For gesture delay timing
  const hasSeenOpenGestureRef = useRef(false); // Track if open gesture was seen before allowing fist to spin
  const firstOpenStartTimeRef = useRef(null); // Track when first open gesture started
  const firstOpenTimerRef = useRef(null); // Timer for 1s hold requirement
  const fistStartTimeRef = useRef(null); // Track when fist gesture started
  const fistTimerRef = useRef(null); // Timer for 0.5s hold requirement

  // Save to localStorage when values change
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.NUMBER_RANGE, numberRange);
  }, [numberRange]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.LUCKY_STAR_COUNT, luckyStarCount);
  }, [luckyStarCount]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.DRAWN_NUMBERS, drawnNumbers);
  }, [drawnNumbers]);

  // Calculate remaining numbers
  const getAvailableNumbers = useCallback(() => {
    const drawnSet = new Set(drawnNumbers.map((d) => d.number));
    const available = [];
    for (let i = numberRange.min; i <= numberRange.max; i++) {
      if (!drawnSet.has(i)) {
        available.push(i);
      }
    }
    return available;
  }, [numberRange, drawnNumbers]);

  const remainingCount = getAvailableNumbers().length;

  const generateLuckyNumber = useCallback(() => {
    const available = getAvailableNumbers();
    if (available.length === 0) return null;

    const randomIndex = Math.floor(Math.random() * available.length);
    const number = available[randomIndex];

    // Count how many lucky stars have been awarded
    const awardedStars = drawnNumbers.filter((d) => d.hasStar).length;
    const remainingStars = luckyStarCount - awardedStars;

    // Check if this spin gets a lucky star
    // Probability is proportional to remaining gifts: 1/remaining * 3, minimum 15%
    // Only award if we haven't exceeded luckyStarCount
    const starProbability = remainingStars > 0 ? Math.min(1, Math.max(0.15, (1 / available.length) * 3)) : 0;
    const hasStar = remainingStars > 0 && Math.random() < starProbability;

    return { number, hasStar };
  }, [getAvailableNumbers, luckyStarCount, drawnNumbers]);

  const handleSpin = useCallback(() => {
    if (isSpinning || isLocked) return;

    const available = getAvailableNumbers();
    if (available.length === 0) return;

    setIsSpinning(true);
    setIsLocked(true); // Lock spinning until space is pressed
    setShowGift(false);
    setLuckyNumber(null);
    setHasLuckyStar(false);
    setSpinProgress(0);
    setPhase("spinning");

    playTrackingSound("spinning"); // Phát âm thanh quay số khi nhấn nút

    // Phase 1: Spin for 3 seconds
    const spinDuration = 3000;
    const startTime = Date.now();

    const animateSpin = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / spinDuration, 1);
      setSpinProgress(progress);

      if (progress < 1) {
        spinAnimationRef.current = requestAnimationFrame(animateSpin);
      } else {
        // Phase 2: Explode
        setPhase("exploding");
        stopSpinningSound(); // Dừng âm thanh quay số khi bắt đầu nổ
        playTrackingSound("openForGift"); // Phát âm thanh mở quà

        // Phase 3: After explosion, show gift
        setTimeout(() => {
          setPhase("gift");
          setShowGift(true);

          // Reveal number after gift animation
          setTimeout(() => {
            const result = generateLuckyNumber();
            if (result) {
              setLuckyNumber(result.number);
              setHasLuckyStar(result.hasStar);
              if (result.hasStar) {
                playTrackingSound("luckyStar");
              }
              // Add to drawn numbers
              setDrawnNumbers((prev) => [...prev, { number: result.number, hasStar: result.hasStar }]);
            }
            setIsSpinning(false);
            setIsLocked(false); // Unlock so user can spin again
          }, 1500);
          playTrackingSound("giftReveal"); // Phát âm thanh phần quà
        }, 1500); // Explosion duration
      }
    };

    spinAnimationRef.current = requestAnimationFrame(animateSpin);
  }, [isSpinning, generateLuckyNumber, getAvailableNumbers]);

  useEffect(() => {
    return () => {
      if (spinAnimationRef.current) {
        cancelAnimationFrame(spinAnimationRef.current);
      }
    };
  }, []);

  const handleReset = useCallback(() => {
    setShowGift(false);
    setLuckyNumber(null);
    setHasLuckyStar(false);
    setPhase("idle");
    setIsSpinning(false);
    setIsLocked(false); // Unlock spinning
    setSpinProgress(0);
    hasSeenOpenGestureRef.current = false; // Reset - require open gesture again
    firstOpenStartTimeRef.current = null; // Reset first open tracking
    if (firstOpenTimerRef.current) {
      clearTimeout(firstOpenTimerRef.current);
      firstOpenTimerRef.current = null;
    }
    fistStartTimeRef.current = null; // Reset fist tracking
    if (fistTimerRef.current) {
      clearTimeout(fistTimerRef.current);
      fistTimerRef.current = null;
    }
  }, []);

  // Hand tracking spin - starts spinning and waits for open gesture
  const handleHandTrackingSpin = useCallback(() => {
    if (isSpinning || isLocked) return;

    const available = getAvailableNumbers();
    if (available.length === 0) return;

    setIsSpinning(true);
    setShowGift(false);
    setLuckyNumber(null);
    setHasLuckyStar(false);
    setSpinProgress(0);
    setPhase("spinning");

    // Continuous spin animation - loops until open gesture
    const startTime = Date.now();
    const spinCycleDuration = 2000; // 2 seconds per cycle

    const animateSpin = () => {
      const elapsed = Date.now() - startTime;
      // Loop progress from 0 to 1 repeatedly
      const progress = (elapsed % spinCycleDuration) / spinCycleDuration;
      setSpinProgress(progress);
      spinAnimationRef.current = requestAnimationFrame(animateSpin);
    };

    spinAnimationRef.current = requestAnimationFrame(animateSpin);
  }, [isSpinning, isLocked, getAvailableNumbers]);

  // Hand tracking explosion - triggered by open gesture
  const handleHandTrackingExplode = useCallback(() => {
    if (!isSpinning || phase !== "spinning") return;

    if (spinAnimationRef.current) {
      cancelAnimationFrame(spinAnimationRef.current);
    }
    setSpinProgress(1);
    setPhase("exploding");
    stopSpinningSound(); // Dừng âm thanh quay số khi bắt đầu nổ

    // After explosion, show gift
    setTimeout(() => {
      setPhase("gift");
      setShowGift(true);

      // Reveal number after gift animation
      setTimeout(() => {
        const result = generateLuckyNumber();
        if (result) {
          setLuckyNumber(result.number);
          setHasLuckyStar(result.hasStar);
          if (result.hasStar) {
            // Phát âm thanh luckyStar 2 lần cách nhau 500ms
            playTrackingSound("luckyStar");
            setTimeout(() => {
              playTrackingSound("luckyStar");
            }, 500);
          } else {
            playTrackingSound("giftReveal"); // Phát âm thanh phần quà
          }
          setDrawnNumbers((prev) => [...prev, { number: result.number, hasStar: result.hasStar }]);
        }
        setIsSpinning(false);
        setIsLocked(false); // Auto unlock for hand tracking mode
      }, 1500);
    }, 1500);
  }, [isSpinning, phase, generateLuckyNumber]);

  const handleGestureChange = useCallback(
    (newGesture) => {
      setGesture(newGesture);

      // Clear any pending delay when gesture changes
      if (gestureDelayRef.current) {
        clearTimeout(gestureDelayRef.current);
        gestureDelayRef.current = null;
      }

      // Handle gestures from hand tracking
      // Track open gesture - must see open before allowing fist to spin
      // First open requires holding for 1 second
      if (newGesture === "open" && !isSpinning && phase === "idle") {
        if (!hasSeenOpenGestureRef.current) {
          // Start tracking if not already tracking
          if (!firstOpenStartTimeRef.current) {
            firstOpenStartTimeRef.current = Date.now();
            // Set timer for 1 second hold
            firstOpenTimerRef.current = setTimeout(() => {
              if (firstOpenStartTimeRef.current) {
                playTrackingSound("firstOpen"); // Phát âm khi giữ mở tay đủ 1s
                hasSeenOpenGestureRef.current = true;
                firstOpenStartTimeRef.current = null;
                firstOpenTimerRef.current = null;
              }
            }, 100);
          }
        }
      }
      // If gesture changes away from open while waiting for 1s hold, cancel the timer
      // BUT not for "detecting" - that means hand is still there just unclear
      else if (newGesture !== "open" && newGesture !== "detecting" && firstOpenStartTimeRef.current && !hasSeenOpenGestureRef.current) {
        firstOpenStartTimeRef.current = null;
        if (firstOpenTimerRef.current) {
          clearTimeout(firstOpenTimerRef.current);
          firstOpenTimerRef.current = null;
        }
      }

      // Fist gesture: Start spinning ONLY if we've seen open gesture first
      if (newGesture === "fist" && !isSpinning && !isLocked && phase === "idle" && getAvailableNumbers().length > 0 && hasSeenOpenGestureRef.current) {
        // Start tracking if not already tracking
        if (!fistStartTimeRef.current) {
          fistStartTimeRef.current = Date.now();
          // Set timer for 0.5 second hold
          fistTimerRef.current = setTimeout(() => {
            if (fistStartTimeRef.current) {
              playTrackingSound("fist"); // Phát âm khi nắm tay đủ 0.5s
              playTrackingSound("spinning"); // Phát âm thanh quay số
              handleHandTrackingSpin();
              fistStartTimeRef.current = null;
              fistTimerRef.current = null;
            }
          }, 100); // 0.5 second delay
        }
      }
      // If gesture changes away from fist while waiting for 0.5s hold, cancel the timer
      // BUT not for "detecting" - that means hand is still there just unclear
      else if (newGesture !== "fist" && newGesture !== "detecting" && fistStartTimeRef.current && !isSpinning) {
        fistStartTimeRef.current = null;
        if (fistTimerRef.current) {
          clearTimeout(fistTimerRef.current);
          fistTimerRef.current = null;
        }
      }
      // Open gesture: Stop spinning and trigger explosion after delay
      else if (newGesture === "open" && isSpinning && phase === "spinning") {
        playTrackingSound("openForGift"); // Phát âm khi mở tay để nhận quà
        gestureDelayRef.current = setTimeout(() => {
          handleHandTrackingExplode();
          gestureDelayRef.current = null;
        }, 200); // 0.3 second delay
      }
      // Open gesture when gift is shown: Close gift and reset after 1s delay
      else if (newGesture === "open" && showGift && luckyNumber !== null) {
        gestureDelayRef.current = setTimeout(() => {
          handleReset();
          gestureDelayRef.current = null;
        }, 200); // 0.5 second delay
      }
      // "detecting" gesture: Hand is still detected but gesture unclear
      // Keep spinning, don't do anything - wait for clear gesture (open) or hand removal (none)
      else if (newGesture === "detecting") {
        // Do nothing for any phase - just keep current state
        // This handles cases where user changes hand shape but gesture is unclear
        // Prevents accidental state changes due to detection instability
      }
      // None gesture (hand completely removed): If spinning, stop and reset
      else if (newGesture === "none" && isSpinning && phase === "spinning") {
        // Hand removed while spinning - reset immediately
        if (spinAnimationRef.current) {
          cancelAnimationFrame(spinAnimationRef.current);
          spinAnimationRef.current = null;
        }
        stopSpinningSound(); // Tắt âm thanh quay số khi tay rời
        handleReset();
      }
      // None gesture when idle: Reset the open gesture requirement
      // BUT only if hand is truly gone (not just a detection flicker)
      else if (newGesture === "none" && phase === "idle") {
        // Only reset if we haven't already locked in the open gesture
        // This prevents resetting when detection temporarily fails
        if (!hasSeenOpenGestureRef.current) {
          firstOpenStartTimeRef.current = null;
          if (firstOpenTimerRef.current) {
            clearTimeout(firstOpenTimerRef.current);
            firstOpenTimerRef.current = null;
          }
        }
        // If hasSeenOpenGestureRef is true, keep it - user can still make fist to spin
        // It will only be reset after a successful spin cycle completes
      }
    },
    [handleHandTrackingSpin, handleHandTrackingExplode, handleReset, isSpinning, isLocked, phase, showGift, luckyNumber, getAvailableNumbers]
  );

  const handleResetAll = useCallback(() => {
    // Reset only drawn numbers, keep settings
    setDrawnNumbers([]);
    handleReset();
  }, [handleReset]);

  const handleRemoveNumber = useCallback((numberToRemove) => {
    // Remove specific number from drawn numbers list
    setDrawnNumbers((prev) => prev.filter((item) => item.number !== numberToRemove));
  }, []);

  // Keyboard event listener for spacebar
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        // If gift is revealed, close it and unlock
        if (showGift && luckyNumber !== null) {
          handleReset();
        }
        // If not spinning, not locked and numbers available, start spin
        else if (!isSpinning && !isLocked && getAvailableNumbers().length > 0 && !showGift) {
          handleSpin();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSpinning, isLocked, showGift, luckyNumber, handleSpin, handleReset, getAvailableNumbers]);

  return (
    <div className="w-full h-full relative bg-black">
      {/* 3D Canvas */}
      <Canvas camera={{ position: [0, 2, 8], fov: 60 }} gl={{ antialias: true, alpha: false }} dpr={[1, 2]}>
        <color attach="background" args={["#000000"]} />
        <Suspense fallback={null}>
          <Scene gesture={gesture} isSpinning={isSpinning} spinProgress={spinProgress} phase={phase} />
        </Suspense>
        <OrbitControls enablePan={false} enableZoom={true} minDistance={5} maxDistance={15} maxPolarAngle={Math.PI / 2} />
      </Canvas>

      {/* Snow Effect */}
      <SnowEffect />

      {/* UI Overlay */}
      <UI
        onSpin={handleSpin}
        onReset={handleReset}
        isSpinning={isSpinning}
        isLocked={isLocked}
        gesture={gesture}
        numberRange={numberRange}
        setNumberRange={setNumberRange}
        luckyStarCount={luckyStarCount}
        setLuckyStarCount={setLuckyStarCount}
        drawnNumbers={drawnNumbers}
        onResetAll={handleResetAll}
        remainingCount={remainingCount}
        showGift={showGift}
        onRemoveNumber={handleRemoveNumber}
      />

      {/* Gift Reveal */}
      <GiftReveal show={showGift} number={luckyNumber} hasStar={hasLuckyStar} onClose={handleReset} />

      {/* Hand Tracking */}
      <HandTracking onGestureChange={handleGestureChange} currentGesture={gesture} isSpinning={isSpinning} phase={phase} trackingDisabled={phase === "exploding" || showGift} />
    </div>
  );
}

export default App;
