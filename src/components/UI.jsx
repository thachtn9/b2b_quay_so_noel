import { useState } from 'react'

function UI({ onSpin, onReset, isSpinning, gesture, numberRange, setNumberRange }) {
  const [showSettings, setShowSettings] = useState(false)

  const handleRangeChange = (type, value) => {
    const numValue = parseInt(value) || 0
    if (type === 'min') {
      setNumberRange(prev => ({ ...prev, min: Math.min(numValue, prev.max - 1) }))
    } else {
      setNumberRange(prev => ({ ...prev, max: Math.max(numValue, prev.min + 1) }))
    }
  }

  return (
    <div className="fixed inset-0 pointer-events-none z-20">
      {/* Header */}
      <header className="absolute top-0 left-0 right-0 p-6 text-center pointer-events-auto">
        <h1 className="christmas-title text-6xl md:text-8xl text-gold animate-pulse-glow">
          Merry Christmas
        </h1>
        <p className="text-white/60 text-lg mt-2">
          ✨ Quay Số May Mắn Giáng Sinh ✨
        </p>
      </header>

      {/* Main Controls */}
      <div className="absolute left-1/2 bottom-32 -translate-x-1/2 pointer-events-auto">
        <div className="flex flex-col items-center gap-4">
          {/* Spin Button */}
          <button
            onClick={onSpin}
            disabled={isSpinning}
            className={`
              btn-christmas px-12 py-4 rounded-full text-white font-bold text-xl
              flex items-center gap-3 transition-all duration-300
              ${isSpinning ? 'opacity-50 cursor-not-allowed' : 'hover:scale-110'}
            `}
          >
            {isSpinning ? (
              <>
                <span className="animate-spin text-2xl">🎄</span>
                Đang Quay...
              </>
            ) : (
              <>
                <span className="text-2xl">🎁</span>
                QUAY SỐ MAY MẮN
                <span className="text-2xl">🎁</span>
              </>
            )}
          </button>

          {/* Settings Toggle */}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="text-gold/70 hover:text-gold transition-colors text-sm flex items-center gap-2"
          >
            ⚙️ Cài đặt phạm vi số
          </button>

          {/* Range Settings */}
          {showSettings && (
            <div className="bg-black/80 border border-gold/30 rounded-lg p-4 mt-2">
              <div className="flex items-center gap-4">
                <div className="flex flex-col">
                  <label className="text-gold/60 text-xs mb-1">Từ số</label>
                  <input
                    type="number"
                    value={numberRange.min}
                    onChange={(e) => handleRangeChange('min', e.target.value)}
                    className="w-20 px-3 py-2 bg-black border border-gold/50 rounded text-gold text-center focus:outline-none focus:border-gold"
                  />
                </div>
                <span className="text-gold mt-4">→</span>
                <div className="flex flex-col">
                  <label className="text-gold/60 text-xs mb-1">Đến số</label>
                  <input
                    type="number"
                    value={numberRange.max}
                    onChange={(e) => handleRangeChange('max', e.target.value)}
                    className="w-20 px-3 py-2 bg-black border border-gold/50 rounded text-gold text-center focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Gesture Guide */}
      <div className="absolute left-6 top-1/2 -translate-y-1/2 pointer-events-auto">
        <div className="bg-black/60 border border-gold/30 rounded-lg p-4 space-y-3">
          <h3 className="text-gold font-semibold text-sm mb-2">Hướng dẫn cử chỉ</h3>
          <div className={`flex items-center gap-3 text-sm ${gesture === 'open' ? 'text-green-400' : 'text-white/60'}`}>
            <span className="text-2xl">🖐️</span>
            <span>Mở tay = Nổ tung</span>
          </div>
          <div className={`flex items-center gap-3 text-sm ${gesture === 'fist' ? 'text-green-400' : 'text-white/60'}`}>
            <span className="text-2xl">✊</span>
            <span>Nắm tay = Quay số</span>
          </div>
        </div>
      </div>

      {/* Instructions */}
      <div className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-auto">
        <div className="bg-black/60 border border-gold/30 rounded-lg p-4 max-w-xs">
          <h3 className="text-gold font-semibold text-sm mb-2">📖 Hướng dẫn</h3>
          <ul className="text-white/70 text-xs space-y-2">
            <li>1. Bật Hand Tracking (góc phải)</li>
            <li>2. Dùng cử chỉ hoặc nút để quay</li>
            <li>3. Cây thông sẽ rung lắc</li>
            <li>4. Nhận số may mắn! 🎉</li>
          </ul>
        </div>
      </div>

      {/* Footer */}
      <footer className="absolute bottom-4 left-0 right-0 text-center pointer-events-auto">
        <a 
          href="https://aiinsight.vn" 
          target="_blank" 
          rel="noopener noreferrer"
          className="text-gold/60 hover:text-gold transition-colors text-sm"
        >
          For more interesting AI tips: aiinsight.vn
        </a>
      </footer>

      {/* Status Indicator */}
      {isSpinning && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="text-4xl animate-bounce">🎄</div>
        </div>
      )}
    </div>
  )
}

export default UI
