import { useState } from 'react'
import ControlBar from '@/components/trade/ControlBar'
import OrderBook from '@/components/trade/OrderBook'
import OrderPanel from '@/components/trade/OrderPanel'
import AccountPanel from '@/components/trade/AccountPanel'
import GodViewOverlay from '@/components/godview/GodViewOverlay'
import KLineChart from '@/components/charts/KLineChart'
import TimeChart from '@/components/charts/TimeChart'
import Panel from '@/components/common/Panel'
import { useGameStore } from '@/store/gameStore'
import { useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import { CandlestickChart, LineChart as LineIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isDayOver } from '@/engine/scheduler'

export default function TradePage() {
  const navigate = useNavigate()
  const state = useGameStore((s) => s.state)
  const [chartTab, setChartTab] = useState<'time' | 'kline'>('time')

  // 当日结束时自动跳转复盘（currentDay 已在收盘时自增，回看上一日）
  useEffect(() => {
    if (state.phase === 'review') {
      navigate(`/review/${Math.max(0, state.currentDay - 1)}`)
    }
  }, [state.phase, state.currentDay, navigate])

  // 防御：未初始化时回配置页
  useEffect(() => {
    if (state.phase === 'config' || state.historyKLines.length === 0) {
      navigate('/config')
    }
  }, [state.phase, state.historyKLines.length, navigate])

  void isDayOver

  const playerMarkers = state.playerActions
    .filter((a) => a.result.includes('成交'))
    .map((a) => ({
      timestamp: new Date(
        state.historyKLines[state.historyKLines.length - 1]?.date || new Date(),
      ).getTime(),
      value: a.price,
      text: a.type === 'buy' ? '买' : '卖',
      color: a.type === 'buy' ? '#E5484D' : '#27C49D',
    }))

  return (
    <div className="h-screen flex flex-col bg-base-900 overflow-hidden">
      <ControlBar />

      <div className="flex-1 flex gap-1 p-1 min-h-0">
        {/* 左：图表区 */}
        <div className="flex-1 flex flex-col gap-1 min-w-0">
          <Panel
            title={
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setChartTab('time')}
                  className={cn(
                    'flex items-center gap-1 text-xs px-2 py-0.5 rounded-sm',
                    chartTab === 'time' ? 'bg-accent/20 text-accent' : 'text-ink-500 hover:text-ink-300',
                  )}
                >
                  <LineIcon size={12} /> 分时
                </button>
                <button
                  onClick={() => setChartTab('kline')}
                  className={cn(
                    'flex items-center gap-1 text-xs px-2 py-0.5 rounded-sm',
                    chartTab === 'kline' ? 'bg-accent/20 text-accent' : 'text-ink-500 hover:text-ink-300',
                  )}
                >
                  <CandlestickChart size={12} /> 日K
                </button>
              </div>
            }
            className="flex-1 min-h-0"
            bodyClassName="p-1"
          >
            {chartTab === 'time' ? (
              <TimeChart
                bars={state.intradayBars}
                prevClose={state.stock.prevClose}
                playerActions={state.playerActions}
                limitUp={state.stock.limitUp}
                limitDown={state.stock.limitDown}
              />
            ) : (
              <KLineChart bars={state.historyKLines} markers={playerMarkers} />
            )}
          </Panel>

          {/* 成交流水 */}
          <Panel title="成交流水" className="h-32 flex-shrink-0" bodyClassName="overflow-y-auto">
            <div className="text-2xs font-mono">
              {state.trades.slice(-30).reverse().map((t, i) => (
                <div
                  key={i}
                  className={cn(
                    'flex justify-between px-3 py-0.5 border-b border-base-500/20',
                    t.direction === 'buy' ? 'text-up' : 'text-down',
                  )}
                >
                  <span>{t.price.toFixed(2)}</span>
                  <span className="text-ink-300">{t.quantity}</span>
                  <span className={t.direction === 'buy' ? 'text-up' : 'text-down'}>
                    {t.direction === 'buy' ? '主动买' : '主动卖'}
                  </span>
                </div>
              ))}
              {state.trades.length === 0 && (
                <div className="text-center text-ink-500 py-4">暂无成交</div>
              )}
            </div>
          </Panel>
        </div>

        {/* 右：盘口+下单 或 上帝视角 */}
        <div className="w-72 flex flex-col gap-1 flex-shrink-0">
          {state.view === 'god' ? (
            <GodViewOverlay />
          ) : (
            <>
              <div className="flex-1 min-h-0">
                <OrderBook />
              </div>
              <div className="flex-1 min-h-0">
                <OrderPanel />
              </div>
            </>
          )}
        </div>
      </div>

      {/* 底部账户 */}
      <div className="flex-shrink-0">
        <AccountPanel />
      </div>
    </div>
  )
}
