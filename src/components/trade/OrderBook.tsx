import Panel from '@/components/common/Panel'
import { useGameStore } from '@/store/gameStore'
import { formatPrice, formatPercent, formatShares } from '@/utils/format'
import { cn } from '@/lib/utils'

export default function OrderBook() {
  const { orderBook, stock } = useGameStore((s) => s.state)
  const bids = orderBook.bids.slice(0, 5)
  const asks = orderBook.asks.slice(0, 5)
  const change = stock.prevClose > 0
    ? (stock.currentPrice - stock.prevClose) / stock.prevClose
    : 0
  const isUp = change >= 0

  // 反向显示卖盘（卖5在上，卖1在下，贴近买1）
  const asksReversed = [...asks].reverse()

  return (
    <Panel title="盘口五档" className="h-full">
      <div className="flex flex-col h-full text-xs font-mono">
        {/* 卖盘 */}
        <div className="flex-1 flex flex-col justify-end">
          {asksReversed.map((lvl, i) => (
            <LevelRow
              key={`ask-${i}`}
              price={lvl.price}
              qty={lvl.quantity}
              side="ask"
              maxQty={Math.max(...asks.map((a) => a.quantity), ...bids.map((b) => b.quantity), 1)}
            />
          ))}
          {asksReversed.length === 0 && (
            <div className="text-center text-ink-500 py-1">暂无卖盘</div>
          )}
        </div>

        {/* 最新价 */}
        <div className="flex items-center justify-between px-3 py-2 border-y border-base-500/40 bg-base-800">
          <span className="text-ink-300 text-2xs">最新</span>
          <span className={cn('text-base font-bold', isUp ? 'text-up' : 'text-down')}>
            {formatPrice(stock.currentPrice)}
          </span>
          <span className={cn('text-2xs', isUp ? 'text-up' : 'text-down')}>
            {formatPercent(change)}
          </span>
        </div>

        {/* 买盘 */}
        <div className="flex-1 flex flex-col">
          {bids.map((lvl, i) => (
            <LevelRow
              key={`bid-${i}`}
              price={lvl.price}
              qty={lvl.quantity}
              side="bid"
              maxQty={Math.max(...asks.map((a) => a.quantity), ...bids.map((b) => b.quantity), 1)}
            />
          ))}
          {bids.length === 0 && (
            <div className="text-center text-ink-500 py-1">暂无买盘</div>
          )}
        </div>

        {/* 涨跌停 */}
        <div className="flex justify-between px-3 py-1.5 border-t border-base-500/40 text-2xs">
          <span className="text-up">涨停 {formatPrice(stock.limitUp)}</span>
          <span className="text-down">跌停 {formatPrice(stock.limitDown)}</span>
        </div>
        <div className="flex justify-between px-3 py-1.5 text-2xs text-ink-500">
          <span>昨收 {formatPrice(stock.prevClose)}</span>
          <span>流通 {formatShares(stock.freeFloat)}</span>
        </div>
      </div>
    </Panel>
  )
}

function LevelRow({
  price,
  qty,
  side,
  maxQty,
}: {
  price: number
  qty: number
  side: 'bid' | 'ask'
  maxQty: number
}) {
  const pct = Math.min(100, (qty / maxQty) * 100)
  const isBid = side === 'bid'
  return (
    <div className="relative flex justify-between items-center px-3 py-1 overflow-hidden">
      <div
        className={cn(
          'absolute inset-y-0 right-0',
          isBid ? 'bg-upDim/30' : 'bg-downDim/30',
        )}
        style={{ width: `${pct}%` }}
      />
      <span className={cn('relative z-10', isBid ? 'text-up' : 'text-down')}>
        {formatPrice(price)}
      </span>
      <span className="relative z-10 text-ink-300">{qty}</span>
    </div>
  )
}
