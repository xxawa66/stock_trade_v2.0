import { useState } from 'react'
import Panel from '@/components/common/Panel'
import { useGameStore } from '@/store/gameStore'
import { LOT_SIZE } from '@/utils/constants'
import { formatPrice, formatMoney } from '@/utils/format'
import { cn } from '@/lib/utils'

export default function OrderPanel() {
  const { player, stock, playerOrders, orderBook } = useGameStore((s) => s.state)
  const placeOrder = useGameStore((s) => s.placeOrder)
  const cancelOrder = useGameStore((s) => s.cancelOrder)

  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [price, setPrice] = useState<string>(stock.currentPrice.toFixed(2))
  const [qty, setQty] = useState<string>(String(LOT_SIZE))
  const [msg, setMsg] = useState<string>('')

  const quantity = parseInt(qty, 10) || 0
  const numPrice = parseFloat(price) || 0
  const maxBuyQty = numPrice > 0 ? Math.floor(player.cash / (numPrice * LOT_SIZE)) * LOT_SIZE : 0
  const maxSellQty = Math.floor(player.availableShares / LOT_SIZE) * LOT_SIZE
  const amount = numPrice * quantity

  const handleSubmit = () => {
    if (quantity <= 0 || numPrice <= 0) {
      setMsg('请输入有效价格和数量')
      return
    }
    const result = placeOrder({ side, price: numPrice, quantity })
    setMsg(result.message)
    setTimeout(() => setMsg(''), 2000)
  }

  const fillQty = (ratio: number) => {
    const max = side === 'buy' ? maxBuyQty : maxSellQty
    setQty(String(Math.max(LOT_SIZE, Math.floor((max * ratio) / LOT_SIZE) * LOT_SIZE)))
  }

  const setPriceFromBook = (p: number) => setPrice(p.toFixed(2))

  return (
    <Panel title="交易下单" className="h-full">
      <div className="flex flex-col gap-2 p-3 text-xs">
        {/* 买卖切换 */}
        <div className="grid grid-cols-2 gap-1">
          <button
            onClick={() => setSide('buy')}
            className={cn(
              'py-1.5 font-display font-semibold tracking-wide rounded-sm transition',
              side === 'buy'
                ? 'bg-up text-white'
                : 'bg-base-600 text-ink-300 hover:bg-base-500',
            )}
          >
            买入
          </button>
          <button
            onClick={() => setSide('sell')}
            className={cn(
              'py-1.5 font-display font-semibold tracking-wide rounded-sm transition',
              side === 'sell'
                ? 'bg-down text-white'
                : 'bg-base-600 text-ink-300 hover:bg-base-500',
            )}
          >
            卖出
          </button>
        </div>

        {/* 价格 */}
        <div>
          <label className="text-2xs text-ink-500">价格（元）</label>
          <div className="flex items-center mt-1">
            <button
              onClick={() => setPriceFromBook(Math.max(stock.limitDown, numPrice - 0.01))}
              className="px-2 py-1 bg-base-600 text-ink-300 hover:bg-base-500 rounded-l-sm"
            >
              −
            </button>
            <input
              type="number"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="flex-1 bg-base-900 border border-base-500/40 px-2 py-1 text-center font-mono text-sm focus:outline-none focus:border-accent"
            />
            <button
              onClick={() => setPriceFromBook(Math.min(stock.limitUp, numPrice + 0.01))}
              className="px-2 py-1 bg-base-600 text-ink-300 hover:bg-base-500 rounded-r-sm"
            >
              +
            </button>
          </div>
          {/* 快捷价格选择 */}
          <div className="grid grid-cols-4 gap-1 mt-1 text-2xs">
            <button
              onClick={() => setPriceFromBook(stock.limitDown)}
              className="py-1 bg-base-600 text-down hover:bg-base-500 rounded-sm"
            >
              跌停
            </button>
            <button
              onClick={() => setPriceFromBook(orderBook.bids[0]?.price ?? stock.currentPrice)}
              className="py-1 bg-base-600 text-ink-300 hover:bg-base-500 rounded-sm"
            >
              买一
            </button>
            <button
              onClick={() => setPriceFromBook(orderBook.asks[0]?.price ?? stock.currentPrice)}
              className="py-1 bg-base-600 text-ink-300 hover:bg-base-500 rounded-sm"
            >
              卖一
            </button>
            <button
              onClick={() => setPriceFromBook(stock.limitUp)}
              className="py-1 bg-base-600 text-up hover:bg-base-500 rounded-sm"
            >
              涨停
            </button>
          </div>
        </div>

        {/* 数量 */}
        <div>
          <label className="text-2xs text-ink-500">数量（股，须为100的倍数）</label>
          <input
            type="number"
            step="100"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="w-full mt-1 bg-base-900 border border-base-500/40 px-2 py-1 text-center font-mono text-sm focus:outline-none focus:border-accent"
          />
        </div>

        {/* 快捷仓位 */}
        <div className="grid grid-cols-4 gap-1 text-2xs">
          {[0.25, 0.5, 0.75, 1].map((r) => (
            <button
              key={r}
              onClick={() => fillQty(r)}
              className="py-1 bg-base-600 text-ink-300 hover:bg-base-500 rounded-sm"
            >
              {r === 1 ? '全仓' : `${r * 100}%`}
            </button>
          ))}
        </div>

        {/* 可用 */}
        <div className="flex justify-between text-2xs text-ink-500 font-mono">
          <span>
            可买 <span className="text-ink-300">{maxBuyQty}</span>
          </span>
          <span>
            可卖 <span className="text-ink-300">{maxSellQty}</span>
          </span>
        </div>

        {/* 金额 */}
        <div className="flex justify-between text-2xs text-ink-300 font-mono">
          <span>金额</span>
          <span>{formatMoney(amount)}</span>
        </div>

        {/* 提交 */}
        <button
          onClick={handleSubmit}
          className={cn(
            'py-2 mt-1 font-display font-bold tracking-wider rounded-sm transition',
            side === 'buy'
              ? 'bg-up hover:bg-up/90 text-white'
              : 'bg-down hover:bg-down/90 text-white',
          )}
        >
          {side === 'buy' ? '买入下单' : '卖出下单'}
        </button>

        {msg && (
          <div className="text-center text-2xs text-accent animate-fade-in">{msg}</div>
        )}

        {/* 挂单列表 */}
        <div className="mt-2">
          <div className="text-2xs text-ink-500 mb-1">我的挂单（{playerOrders.length}）</div>
          <div className="max-h-24 overflow-y-auto">
            {playerOrders.map((o) => (
              <div
                key={o.id}
                className="flex items-center justify-between py-1 text-2xs font-mono border-b border-base-500/20"
              >
                <span className={o.side === 'buy' ? 'text-up' : 'text-down'}>
                  {o.side === 'buy' ? '买' : '卖'} {formatPrice(o.price)}
                </span>
                <span className="text-ink-300">
                  {o.filled}/{o.quantity}
                </span>
                <button
                  onClick={() => cancelOrder(o.id)}
                  className="text-accent hover:underline"
                >
                  撤
                </button>
              </div>
            ))}
            {playerOrders.length === 0 && (
              <div className="text-center text-2xs text-ink-500 py-2">暂无挂单</div>
            )}
          </div>
        </div>
      </div>
    </Panel>
  )
}
