import Panel from '@/components/common/Panel'
import { useGameStore } from '@/store/gameStore'
import { calcFloatPnl, calcTotalAsset, calcReturn } from '@/engine/settlement'
import {
  formatMoney,
  formatShares,
  formatPrice,
  formatPercent,
} from '@/utils/format'
import { cn } from '@/lib/utils'

export default function AccountPanel() {
  const { player, stock } = useGameStore((s) => s.state)
  const floatPnl = calcFloatPnl(player, stock.currentPrice)
  const totalAsset = calcTotalAsset(player, stock.currentPrice)
  const ret = calcReturn(player, stock.currentPrice)
  const isProfit = floatPnl >= 0

  return (
    <Panel title="账户资产" className="h-full">
      <div className="grid grid-cols-6 gap-px bg-base-500/30 text-xs">
        <Cell label="总资产" value={formatMoney(totalAsset)} accent />
        <Cell
          label="累计收益率"
          value={formatPercent(ret)}
          color={ret >= 0 ? 'up' : 'down'}
        />
        <Cell label="可用资金" value={formatMoney(player.cash)} />
        <Cell
          label="持股 / 成本"
          value={`${formatShares(player.shares)} @ ${formatPrice(player.cost)}`}
        />
        <Cell
          label="浮动盈亏"
          value={formatMoney(floatPnl)}
          color={isProfit ? 'up' : 'down'}
        />
        <Cell
          label="已实现盈亏"
          value={formatMoney(player.realizedPnl)}
          color={player.realizedPnl >= 0 ? 'up' : 'down'}
        />
      </div>
    </Panel>
  )
}

function Cell({
  label,
  value,
  color,
  accent,
}: {
  label: string
  value: string
  color?: 'up' | 'down'
  accent?: boolean
}) {
  return (
    <div className="bg-base-700 px-3 py-2 flex flex-col gap-0.5">
      <span className="text-2xs text-ink-500">{label}</span>
      <span
        className={cn(
          'font-mono font-semibold',
          accent && 'text-accent',
          color === 'up' && 'text-up',
          color === 'down' && 'text-down',
          !color && !accent && 'text-ink-100',
        )}
      >
        {value}
      </span>
    </div>
  )
}
