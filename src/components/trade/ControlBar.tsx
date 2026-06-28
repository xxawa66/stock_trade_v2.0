import { useGameStore } from '@/store/gameStore'
import { Pause, Play, Eye, EyeOff, Gauge } from 'lucide-react'
import { formatTime, tickToTime } from '@/utils/format'
import { PHASE_LABELS, SPEED_INTERVAL_MS } from '@/utils/constants'
import { cn } from '@/lib/utils'
import type { Speed } from '@/types'

const SPEEDS: Speed[] = [0.5, 1, 2, 5, 10]

export default function ControlBar() {
  const { stock, currentTime, paused, speed, view, currentDay, totalDays, maker, marketRegime } =
    useGameStore((s) => s.state)
  const togglePause = useGameStore((s) => s.togglePause)
  const setSpeed = useGameStore((s) => s.setSpeed)
  const toggleView = useGameStore((s) => s.toggleView)

  const change = stock.prevClose > 0
    ? (stock.currentPrice - stock.prevClose) / stock.prevClose
    : 0
  const isUp = change >= 0

  return (
    <header className="flex items-center justify-between px-4 py-2 bg-base-800 border-b border-base-500/40">
      {/* 左：股票信息 */}
      <div className="flex items-center gap-4">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="font-display font-bold text-base text-ink-100">
              {stock.name}
            </span>
            <span className="text-2xs text-ink-500 font-mono">{stock.code}</span>
          </div>
        </div>
        <div className="flex items-baseline gap-2 font-mono">
          <span className={cn('text-lg font-bold', isUp ? 'text-up' : 'text-down')}>
            {stock.currentPrice.toFixed(2)}
          </span>
          <span className={cn('text-xs', isUp ? 'text-up' : 'text-down')}>
            {isUp ? '+' : ''}
            {(stock.currentPrice - stock.prevClose).toFixed(2)} (
            {isUp ? '+' : ''}
            {(change * 100).toFixed(2)}%)
          </span>
        </div>
      </div>

      {/* 中：时间与调速 */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 px-3 py-1 bg-base-700 rounded-sm">
          <Gauge size={13} className="text-accent" />
          <span className="font-mono text-sm text-ink-100">
            {formatTime(tickToTime(currentTime))}
          </span>
          <span className="text-2xs text-ink-500">
            第 {currentDay + 1}/{totalDays} 日
          </span>
        </div>

        <div className="flex items-center bg-base-700 rounded-sm overflow-hidden">
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => setSpeed(s)}
              className={cn(
                'px-2 py-1 text-2xs font-mono transition',
                speed === s
                  ? 'bg-accent text-base-900 font-bold'
                  : 'text-ink-300 hover:bg-base-600',
              )}
            >
              {s}×
            </button>
          ))}
        </div>

        <button
          onClick={togglePause}
          className="flex items-center gap-1 px-3 py-1.5 bg-base-700 hover:bg-base-600 rounded-sm transition"
        >
          {paused ? <Play size={14} className="text-up" /> : <Pause size={14} className="text-accent" />}
          <span className="text-2xs text-ink-300">{paused ? '继续' : '暂停'}</span>
        </button>
      </div>

      {/* 右：视角与收盘 */}
      <div className="flex items-center gap-2">
        {view === 'god' && (
          <>
            <div className="px-2 py-1 bg-accent/10 border border-accent/30 rounded-sm">
              <span className="text-2xs text-accent font-display">
                庄家 · {PHASE_LABELS[maker.phase]}
              </span>
            </div>
            <div
              className={cn(
                'px-2 py-1 border rounded-sm',
                marketRegime === 'up'
                  ? 'bg-up/10 border-up/30'
                  : 'bg-down/10 border-down/30',
              )}
            >
              <span
                className={cn(
                  'text-2xs font-display',
                  marketRegime === 'up' ? 'text-up' : 'text-down',
                )}
              >
                {marketRegime === 'up' ? '上涨周期' : '下跌周期'}
              </span>
            </div>
          </>
        )}
        <button
          onClick={toggleView}
          className="flex items-center gap-1 px-3 py-1.5 bg-base-700 hover:bg-base-600 rounded-sm transition"
        >
          {view === 'god' ? <Eye size={14} className="text-accent" /> : <EyeOff size={14} className="text-ink-300" />}
          <span className="text-2xs text-ink-300">
            {view === 'god' ? '上帝视角' : '交易者'}
          </span>
        </button>
      </div>
    </header>
  )
}

void SPEED_INTERVAL_MS
