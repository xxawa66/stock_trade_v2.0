import Panel from '@/components/common/Panel'
import { useGameStore } from '@/store/gameStore'
import { PHASE_LABELS, PERSONALITY_PROFILE } from '@/utils/constants'
import { formatShares, formatPrice, formatMoney, formatPercent } from '@/utils/format'
import { calcReturn } from '@/engine/settlement'
import { cn } from '@/lib/utils'
import type { MakerPhase } from '@/types'

const PHASE_COLORS: Record<MakerPhase, string> = {
  accumulate: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
  wash: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  pullup: 'bg-up/20 text-up border-up/40',
  distribute: 'bg-down/20 text-down border-down/40',
}

export default function GodViewOverlay() {
  const { maker, retails, stock, orderBook, player } = useGameStore((s) => s.state)
  const makerReturn = calcReturn(maker, stock.currentPrice)
  const activeRetails = retails.filter((r) => !r.exited)
  const exitedCount = retails.length - activeRetails.length
  const retailTotalShares = retails.reduce((s, r) => s + r.shares, 0)

  return (
    <div className="flex flex-col gap-2 h-full">
      {/* 庄家状态 */}
      <Panel title="庄家动态" className="flex-shrink-0">
        <div className="p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-ink-500 text-2xs">当前阶段</span>
            <span
              className={cn(
                'px-2 py-0.5 text-2xs font-display font-semibold border rounded-sm',
                PHASE_COLORS[maker.phase],
              )}
            >
              {PHASE_LABELS[maker.phase]}
            </span>
          </div>
          <Row label="持仓" value={formatShares(maker.shares)} />
          <Row label="持仓成本" value={formatPrice(maker.cost)} />
          <Row
            label="浮动盈亏"
            value={formatMoney((stock.currentPrice - maker.cost) * maker.shares)}
            color={(stock.currentPrice - maker.cost) >= 0 ? 'up' : 'down'}
          />
          <Row label="累计收益率" value={formatPercent(makerReturn)} color={makerReturn >= 0 ? 'up' : 'down'} />
          <div>
            <div className="flex justify-between text-2xs text-ink-500 mb-1">
              <span>建仓进度</span>
              <span className="font-mono">
                {((maker.shares / stock.totalShares) * 100).toFixed(1)}% / 60%
              </span>
            </div>
            <div className="h-1.5 bg-base-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-accent transition-all"
                style={{ width: `${Math.min(100, (maker.shares / (stock.totalShares * 0.6)) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </Panel>

      {/* 散户状态 */}
      <Panel title={`散户监控 (${activeRetails.length}活跃 / ${exitedCount}离场)`} className="flex-1 min-h-0">
        <div className="p-2 space-y-1 text-2xs overflow-y-auto h-full">
          <div className="flex justify-between text-ink-500 px-1 pb-1 border-b border-base-500/30">
            <span>散户 / 性格</span>
            <span>持仓 / 收益率</span>
          </div>
          {retails.map((r) => {
            const ret = calcReturn(r, stock.currentPrice)
            const profile = PERSONALITY_PROFILE[r.personality]
            return (
              <div
                key={r.id}
                className={cn(
                  'flex justify-between items-center px-1 py-0.5 rounded-sm',
                  r.exited && 'opacity-40',
                )}
              >
                <div className="flex items-center gap-1">
                  <span className={cn('w-1 h-1 rounded-full', r.exited ? 'bg-ink-500' : 'bg-up')} />
                  <span className="text-ink-100">{r.name}</span>
                  <span className="text-ink-500">{profile.name}</span>
                  {r.exited && <span className="text-ink-500">·已离场</span>}
                </div>
                <div className="flex items-center gap-2 font-mono">
                  <span className="text-ink-300">{formatShares(r.shares)}</span>
                  <span className={cn(ret >= 0 ? 'text-up' : 'text-down')}>
                    {formatPercent(ret)}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </Panel>

      {/* 订单簿全深度 */}
      <Panel title="订单簿全深度" className="flex-shrink-0 max-h-48">
        <div className="grid grid-cols-2 gap-px text-2xs font-mono max-h-40 overflow-y-auto">
          <div className="bg-base-800 p-1.5">
            <div className="text-ink-500 mb-1">买盘（{orderBook.bids.length}档）</div>
            {orderBook.bids.map((l, i) => (
              <div key={i} className="flex justify-between text-up">
                <span>{formatPrice(l.price)}</span>
                <span>{l.quantity}</span>
              </div>
            ))}
          </div>
          <div className="bg-base-800 p-1.5">
            <div className="text-ink-500 mb-1">卖盘（{orderBook.asks.length}档）</div>
            {orderBook.asks.map((l, i) => (
              <div key={i} className="flex justify-between text-down">
                <span>{formatPrice(l.price)}</span>
                <span>{l.quantity}</span>
              </div>
            ))}
          </div>
        </div>
      </Panel>

      <div className="text-2xs text-ink-500 px-2">
        玩家持仓 {formatShares(player.shares)} · 散户合计 {formatShares(retailTotalShares)}
      </div>
    </div>
  )
}

function Row({
  label,
  value,
  color,
}: {
  label: string
  value: string
  color?: 'up' | 'down'
}) {
  return (
    <div className="flex justify-between">
      <span className="text-ink-500 text-2xs">{label}</span>
      <span
        className={cn(
          'font-mono',
          color === 'up' && 'text-up',
          color === 'down' && 'text-down',
          !color && 'text-ink-100',
        )}
      >
        {value}
      </span>
    </div>
  )
}
