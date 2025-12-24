import { useState } from "react";

function UI({ onSpin, onReset, isSpinning, isLocked, gesture, numberRange, setNumberRange, luckyStarCount, setLuckyStarCount, drawnNumbers, onResetAll, remainingCount, showGift, onRemoveNumber }) {
  const [showSettings, setShowSettings] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [pendingDeleteNumber, setPendingDeleteNumber] = useState(null);

  const handleRangeChange = (type, value) => {
    const numValue = parseInt(value) || 0;
    if (type === "min") {
      const newMin = Math.max(1, Math.min(numValue, numberRange.max - 1));
      setNumberRange((prev) => ({ ...prev, min: newMin }));
    } else {
      const newMax = Math.max(numberRange.min + 1, numValue);
      setNumberRange((prev) => ({ ...prev, max: newMax }));
    }
  };

  const handleResetConfirm = () => {
    onResetAll();
    setShowResetConfirm(false);
  };
  const handleNumberClick = (numberItem) => {
    if (pendingDeleteNumber === numberItem.number) {
      // Click lần 2: Xóa số
      if (onRemoveNumber) {
        onRemoveNumber(numberItem.number);
      }
      setPendingDeleteNumber(null);
    } else {
      // Click lần 1: Đánh dấu để xóa
      setPendingDeleteNumber(numberItem.number);
    }
  };

  return (
    <div className="fixed inset-0 pointer-events-none z-20">
      {/* Settings Gear Icon - Top Right */}
      <button onClick={() => setShowSettings(true)} className="absolute top-6 right-6 pointer-events-auto w-12 h-12 bg-black/60 border border-gold/50 rounded-full flex items-center justify-center text-gold hover:bg-black/80 hover:border-gold hover:scale-110 transition-all duration-300 z-30" title="Cài đặt">
        <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      </button>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 pointer-events-auto">
          <div className="bg-gradient-to-b from-gray-900 to-black border-2 border-gold/50 rounded-2xl p-6 w-full max-w-md mx-4 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gold flex items-center gap-2">⚙️ Cài đặt</h2>
              <button onClick={() => setShowSettings(false)} className="w-8 h-8 rounded-full bg-red-500/20 text-red-400 hover:bg-red-500/40 transition-colors flex items-center justify-center">
                ✕
              </button>
            </div>

            {/* Range Settings */}
            <div className="mb-6">
              <label className="text-gold/80 text-sm font-semibold mb-3 block">📊 Phạm vi quay số</label>
              <div className="flex items-center gap-4 justify-center">
                <div className="flex flex-col">
                  <label className="text-gold/60 text-xs mb-1 text-center">Từ số</label>
                  <input type="number" min="1" max={numberRange.max - 1} value={numberRange.min} onChange={(e) => handleRangeChange("min", e.target.value)} className="w-20 px-3 py-2 bg-black border border-gold/50 rounded text-gold text-center focus:outline-none focus:border-gold" />
                </div>
                <span className="text-gold mt-4 text-xl">→</span>
                <div className="flex flex-col">
                  <label className="text-gold/60 text-xs mb-1 text-center">Đến số</label>
                  <input type="number" min={numberRange.min + 1} value={numberRange.max} onChange={(e) => handleRangeChange("max", e.target.value)} className="w-20 px-3 py-2 bg-black border border-gold/50 rounded text-gold text-center focus:outline-none focus:border-gold" />
                </div>
              </div>
            </div>

            {/* Lucky Stars Setting */}
            <div className="mb-6">
              <label className="text-gold/80 text-sm font-semibold mb-3 block">⭐ Số ngôi sao may mắn</label>
              <p className="text-white/50 text-xs mb-2">Số lượng ngôi sao may mắn có thể xuất hiện cùng số quay</p>
              <input type="number" min="0" max="10" value={luckyStarCount} onChange={(e) => setLuckyStarCount(Math.max(0, Math.min(10, parseInt(e.target.value) || 0)))} className="w-20 px-3 py-2 bg-black border border-gold/50 rounded text-gold text-center focus:outline-none focus:border-gold" />
            </div>

            {/* Drawn Numbers Info */}
            <div className="mb-6 p-4 bg-black/50 rounded-lg border border-gold/20">
              <div className="flex justify-between items-center mb-2">
                <span className="text-gold/80 text-sm font-semibold">🎯 Số đã quay</span>
                <span className="text-gold text-sm">{drawnNumbers.length} số</span>
              </div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white/60 text-sm">Còn lại</span>
                <span className="text-green-400 text-sm">{remainingCount} số</span>
              </div>
              {drawnNumbers.length > 0 && (
                <>
                  <p className="text-white/40 text-xs mb-2 italic">💡 Nhấn 2 lần vào số để xóa</p>
                  <div className="mt-3 flex flex-wrap gap-2 max-h-24 overflow-y-auto">
                    {drawnNumbers.map((item, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleNumberClick(item)}
                        className={`px-2 py-1 rounded text-xs transition-all duration-200 cursor-pointer hover:scale-110 ${pendingDeleteNumber === item.number ? "bg-red-500/50 text-white border-2 border-red-400 animate-pulse" : item.hasStar ? "bg-yellow-500/30 text-yellow-300 hover:bg-yellow-500/40" : "bg-gold/20 text-gold/80 hover:bg-gold/30"}`}
                        title={pendingDeleteNumber === item.number ? "Nhấn lần nữa để xóa" : "Nhấn để xóa"}
                      >
                        {item.number} {item.hasStar && "⭐"}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Reset Button */}
            <div className="border-t border-gold/20 pt-4">
              <button onClick={() => setShowResetConfirm(true)} className="w-full py-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-400 hover:bg-red-500/30 transition-colors font-semibold">
                🔄 Đặt lại
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] pointer-events-auto">
          <div className="bg-gradient-to-b from-gray-900 to-black border-2 border-red-500/50 rounded-2xl p-6 w-full max-w-sm mx-4 shadow-2xl">
            <div className="text-center">
              <div className="text-5xl mb-4">⚠️</div>
              <h3 className="text-xl font-bold text-white mb-2">Xác nhận Reset</h3>
              <p className="text-white/60 text-sm mb-6">Bạn có chắc chắn muốn xóa tất cả các số đã quay? Các cài đặt sẽ được giữ nguyên.</p>
              <div className="flex gap-3">
                <button onClick={() => setShowResetConfirm(false)} className="flex-1 py-3 bg-gray-600/50 border border-gray-500/50 rounded-lg text-white hover:bg-gray-600/70 transition-colors">
                  Hủy
                </button>
                <button onClick={handleResetConfirm} className="flex-1 py-3 bg-red-500 border border-red-400 rounded-lg text-white hover:bg-red-600 transition-colors font-semibold">
                  Xác nhận Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="absolute top-0 left-0 right-0 p-6 text-center pointer-events-auto">
        <h1 className="christmas-title text-6xl md:text-8xl text-gold animate-pulse-glow">Merry Christmas</h1>
        {/* <p className="text-white/60 text-lg mt-2">✨ Quay Số May Mắn Giáng Sinh ✨</p> */}
      </header>

      {/* Main Controls */}
      <div className="absolute left-1/2 bottom-5 -translate-x-1/2 pointer-events-auto">
        <div className="flex flex-col items-center gap-4">
          {/* Remaining Count */}
          <div className="text-gold/60 text-sm">
            Còn lại: <span className="text-gold font-bold">{remainingCount}</span> phần quà
          </div>

          {/* Spin Button */}
          <button
            onClick={onSpin}
            disabled={isSpinning || isLocked || remainingCount === 0 || showGift}
            className={`
              btn-christmas px-6 py-4 rounded-full text-white font-bold text-xl
              flex items-center gap-3 transition-all duration-300
              ${isSpinning || isLocked || remainingCount === 0 || showGift ? "opacity-50 cursor-not-allowed" : "hover:scale-110"}
            `}
          >
            {isSpinning ? (
              <>
                <span className="animate-spin text-2xl">🎄</span>
                Đang Quay...
              </>
            ) : isLocked ? (
              <>
                <span className="text-2xl">🎁</span>
                Nhấn SPACE để tiếp tục
                <span className="text-2xl">🎁</span>
              </>
            ) : remainingCount === 0 ? (
              <>
                <span className="text-2xl">🎄</span>
                Đã quay hết số
                <span className="text-2xl">🎄</span>
              </>
            ) : (
              <>
                <span className="text-2xl">🎁</span>
                CHỌN QUÀ GIÁNG SINH
                <span className="text-2xl">🎁</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Gesture Guide */}
      <div className="absolute left-6 top-1/2 -translate-y-1/2 pointer-events-auto hidden">
        <div className="bg-black/60 border border-gold/30 rounded-lg p-4 space-y-3">
          <h3 className="text-gold font-semibold text-sm mb-2">Hướng dẫn cử chỉ</h3>
          <div className={`flex items-center gap-3 text-sm ${gesture === "open" ? "text-green-400" : "text-white/60"}`}>
            <span className="text-2xl">🖐️</span>
            <span>Mở tay = Nổ tung</span>
          </div>
          <div className={`flex items-center gap-3 text-sm ${gesture === "fist" ? "text-green-400" : "text-white/60"}`}>
            <span className="text-2xl">✊</span>
            <span>Nắm tay = Quay số</span>
          </div>
        </div>
      </div>

      {/* Instructions */}
      <div className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-auto hidden">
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
      <footer className="absolute bottom-4 left-0 right-0 text-center pointer-events-auto hidden">
        <a href="https://aiinsight.vn" target="_blank" rel="noopener noreferrer" className="text-gold/60 hover:text-gold transition-colors text-sm">
          For more interesting AI tips: aiinsight.vn
        </a>
      </footer>

      {/* Status Indicator */}
      {/* {isSpinning && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="text-4xl animate-bounce">🎄</div>
        </div>
      )} */}
    </div>
  );
}

export default UI;
