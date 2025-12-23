import { useEffect, useState } from 'react'

function SnowEffect() {
  const [snowflakes, setSnowflakes] = useState([])

  useEffect(() => {
    // Generate snowflakes
    const flakes = []
    for (let i = 0; i < 100; i++) {
      flakes.push({
        id: i,
        left: Math.random() * 100,
        animationDuration: 5 + Math.random() * 10,
        animationDelay: Math.random() * 5,
        size: 2 + Math.random() * 4,
        opacity: 0.3 + Math.random() * 0.5,
      })
    }
    setSnowflakes(flakes)
  }, [])

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-10">
      {snowflakes.map((flake) => (
        <div
          key={flake.id}
          className="absolute rounded-full bg-white"
          style={{
            left: `${flake.left}%`,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            opacity: flake.opacity,
            animation: `snowfall ${flake.animationDuration}s linear infinite`,
            animationDelay: `${flake.animationDelay}s`,
            filter: 'blur(1px)',
          }}
        />
      ))}
      
      <style>{`
        @keyframes snowfall {
          0% {
            transform: translateY(-10vh) translateX(0) rotate(0deg);
            opacity: 0;
          }
          10% {
            opacity: 1;
          }
          90% {
            opacity: 1;
          }
          100% {
            transform: translateY(110vh) translateX(20px) rotate(360deg);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  )
}

export default SnowEffect
