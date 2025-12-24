import { useState, useEffect } from "react";

function GiftReveal({ show, number, hasStar, onClose }) {
  const [stage, setStage] = useState("hidden"); // hidden, falling, spinning, revealed
  const [displayNumber, setDisplayNumber] = useState(null);
  const [giftPosition, setGiftPosition] = useState({ y: -100, rotation: 0 });
  const [spinRotation, setSpinRotation] = useState(0);

  useEffect(() => {
    if (show && number === null) {
      setStage("falling");
      // Animate gift falling from top
      setGiftPosition({ y: -100, rotation: 0 });
      setSpinRotation(0);

      let startTime = Date.now();
      const fallDuration = 1200;

      const animateFall = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / fallDuration, 1);

        // Ease out bounce
        const easeOutBounce = (t) => {
          if (t < 1 / 2.75) {
            return 7.5625 * t * t;
          } else if (t < 2 / 2.75) {
            return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
          } else if (t < 2.5 / 2.75) {
            return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
          } else {
            return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
          }
        };

        const easedY = easeOutBounce(progress);
        setGiftPosition({
          y: -100 + easedY * 100,
          rotation: progress * 720,
        });

        if (progress < 1) {
          requestAnimationFrame(animateFall);
        }
      };

      requestAnimationFrame(animateFall);
    } else if (show && number !== null) {
      // Start spinning animation
      setStage("spinning");
      setDisplayNumber(number);

      // Spin the gift box a few times before revealing
      let startTime = Date.now();
      const spinDuration = 500; // 1.5 seconds of spinning
      const totalRotation = 720; // 3 full rotations

      const animateSpin = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / spinDuration, 1);

        // Ease out cubic for smooth deceleration
        const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
        const easedProgress = easeOutCubic(progress);

        setSpinRotation(easedProgress * totalRotation);

        if (progress < 1) {
          requestAnimationFrame(animateSpin);
        } else {
          // Spinning complete, reveal the number
          setStage("revealed");
        }
      };

      requestAnimationFrame(animateSpin);
    } else {
      setStage("hidden");
      setDisplayNumber(null);
      setGiftPosition({ y: -100, rotation: 0 });
      setSpinRotation(0);
    }
  }, [show, number]);

  // Auto close after 5 seconds when revealed (only if not a lucky star)
  useEffect(() => {
    if (stage === "revealed" && !hasStar) {
      const timer = setTimeout(() => {
        onClose();
      }, 4000); // 5 seconds

      return () => clearTimeout(timer);
    }
  }, [stage, hasStar, onClose]);

  if (stage === "hidden") return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
      {/* Overlay */}
      <div className={`absolute inset-0 bg-black/60 transition-opacity duration-500 ${stage === "revealed" ? "opacity-100" : "opacity-0"}`} />

      {/* Gift Box */}
      <div
        className="relative pointer-events-auto"
        style={{
          transform: `translateY(${giftPosition.y}px) rotate(${stage === "spinning" ? spinRotation : giftPosition.rotation}deg)`,
          transition: "none",
        }}
      >
        {/* Gift Container */}
        <div className={`relative transition-all duration-700 ${stage === "spinning" || stage === "revealed" ? "scale-150" : "scale-100"}`}>
          {/* Gift Box (visible during falling and spinning) */}
          {(stage === "falling" || stage === "spinning") && (
            <div className={`relative ${stage === "spinning" ? "animate-pulse" : "gift-bounce"}`}>
              {/* Box */}
              <div className="w-32 h-32 bg-gradient-to-br from-red-600 to-red-800 rounded-lg shadow-2xl relative overflow-hidden">
                {/* Ribbon vertical */}
                <div className="absolute left-1/2 -translate-x-1/2 w-6 h-full bg-gradient-to-b from-yellow-400 to-yellow-600" />
                {/* Ribbon horizontal */}
                <div className="absolute top-1/2 -translate-y-1/2 w-full h-6 bg-gradient-to-r from-yellow-400 to-yellow-600" />
                {/* Bow */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2">
                  <div className="relative">
                    <div className="w-8 h-6 bg-yellow-500 rounded-full absolute -left-6 -rotate-45" />
                    <div className="w-8 h-6 bg-yellow-500 rounded-full absolute left-2 rotate-45" />
                    <div className="w-4 h-4 bg-yellow-600 rounded-full absolute left-0 top-2" />
                  </div>
                </div>
                {/* Shine effect */}
                <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent" />
              </div>

              {/* Sparkles around gift */}
              <div className="absolute -top-4 -left-4 text-2xl animate-pulse">✨</div>
              <div className="absolute -top-4 -right-4 text-2xl animate-pulse delay-100">✨</div>
              <div className="absolute -bottom-4 -left-4 text-2xl animate-pulse delay-200">✨</div>
              <div className="absolute -bottom-4 -right-4 text-2xl animate-pulse delay-300">✨</div>
            </div>
          )}

          {/* Number Reveal */}
          {stage === "revealed" && displayNumber !== null && (
            <div className="absolute inset-0 flex items-center justify-center animate-number-reveal">
              <div className="text-center min-w-[400px]">
                <button onClick={onClose} className="z-10 w-8 h-8 flex items-center justify-center bg-transparent hover:bg-white/20 rounded-full transition-all duration-200 group" title="Đóng (Space)">
                  <span className="text-white text-xl font-bold group-hover:scale-110 transition-transform">×</span>
                </button>

                {/* Number */}
                <div className="number-display">{displayNumber}</div>

                {/* Lucky Star */}
                {stage === "revealed" && hasStar && (
                  <div className="mt-2 animate-bounce">
                    <span className="text-6xl filter drop-shadow-lg">⭐</span>
                    <div className="text-yellow-300 font-bold text-xl mt-1 animate-pulse">NGÔI SAO MAY MẮN!</div>
                  </div>
                )}

                {/* Congratulations text */}
                {stage === "revealed" && (
                  <div className="mt-4 space-y-2">
                    <div className="text-3xl font-bold text-white animate-pulse">🎉 CHÚC MỪNG! 🎉</div>
                    <div className="text-xl text-yellow-300">Phần quà của bạn {hasStar && "+ ⭐"}</div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confetti effect */}
      {stage === "revealed" && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          {[...Array(50)].map((_, i) => (
            <div
              key={i}
              className="absolute animate-fall"
              style={{
                left: `${Math.random() * 100}%`,
                top: `-${Math.random() * 20}%`,
                animationDelay: `${Math.random() * 2}s`,
                animationDuration: `${2 + Math.random() * 3}s`,
              }}
            >
              <div
                className="w-3 h-3 rounded-sm"
                style={{
                  backgroundColor: ["#FFD700", "#C41E3A", "#228B22", "#FF6B6B", "#FFFFFF"][Math.floor(Math.random() * 5)],
                  transform: `rotate(${Math.random() * 360}deg)`,
                }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default GiftReveal;
