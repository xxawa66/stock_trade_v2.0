import { useNavigate, useParams } from 'react-router-dom'
import { useGameStore } from '@/store/gameStore'
import { calcReturn } from '@/engine/settlement'
import ReturnCurve from '@/components/charts/ReturnCurve'
import Panel from '@/components/common/Panel'
import { PHASE_LABELS, PERSONALITY_PROFILE } from '@/utils/constants'
import { formatPercent, formatPrice, formatMoney } from '@/utils/format'
import { ChevronRight, TrendingUp, ListChecks, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function ReviewPage() {
  const navigate = useNavigate()
  const { day } = useParams()
  const state = useGameStore((s) => s.state)
  const nextDay = useGameStore((s) => s.nextDay)

  const dayIndex = Number(day ?? state.currentDay - 1)
  const report = state.dailyReports[dayIndex]
  const isLastDay = state.currentDay >= state.totalDays

  const handleNext = () => {
    if (isLastDay) {
      navigate('/settlement')
    } else {
      nextDay()
      navigate('/trade')
    }
  }

  if (!report) {
    return (
      <div className="h-screen flex items-center justify-center text-ink-300">
        暂无复盘数据
      </div>
    )
  }

  const isProfit = report.playerReturn >= 0

  return (
    <div className="min-h-screen grid-bg p-6">
      <div className="max-w-6xl mx-auto">
        {/* 标题 */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-1 h-8 bg-accent" />
            <div>
              <h1 className="font-display font-bold text-2xl text-ink-100">
                第 {report.dayIndex + 1} 交易日 · 复盘
              </h1>
              <p className="text-2xs text-ink-500">{report.date}</p>
            </div>
          </div>
          <button
            onClick={handleNext}
            className="flex items-center gap-2 px-5 py-2.5 bg-accent hover:bg-accent-glow text-base-900 font-display font-bold tracking-wide rounded-sm transition"
          >
            {isLastDay ? '查看回合结算' : '进入下一交易日'}
            <ChevronRight size={16} />
          </button>
        </div>

        {/* 收益概览 */}
        <div className="grid grid-cols-4 gap-3 mb-4">
          <StatCard
            label="当日收益率"
            value={formatPercent(report.playerReturn)}
            color={isProfit ? 'up' : 'down'}
          />
          <StatCard
            label="累计收益率"
            value={formatPercent(
              state.dailyReports.length > 0
                ? state.dailyReports[state.dailyReports.length - 1].playerReturn
                : 0,
            )}
            color={
              (state.dailyReports[state.dailyReports.length - 1]?.playerReturn ?? 0) >= 0
                ? 'up'
                : 'down'
            }
          />
          <StatCard
            label="庄家当日"
            value={formatPercent(report.makerReturn)}
            color={report.makerReturn >= 0 ? 'up' : 'down'}
          />
          <StatCard
            label="散户均值当日"
            value={formatPercent(report.retailReturn)}
            color={report.retailReturn >= 0 ? 'up' : 'down'}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* 收益曲线 */}
          <Panel
            title="累计收益率对比"
            className="lg:col-span-2"
            action={<TrendingUp size={14} className="text-accent" />}
          >
            <div className="p-3">
              <ReturnCurve reports={state.dailyReports} height={260} />
            </div>
          </Panel>

          {/* 市场摘要 */}
          <Panel title="市场摘要" action={<AlertTriangle size={14} className="text-accent" />}>
            <div className="p-3 space-y-3 text-xs">
              <div>
                <div className="text-2xs text-ink-500 mb-1">庄家阶段</div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-accent/15 text-accent text-2xs font-display rounded-sm">
                    {PHASE_LABELS[report.makerPhase]}
                  </span>
                </div>
              </div>
              <div>
                <div className="text-2xs text-ink-500 mb-1">当日K线</div>
                <div className="grid grid-cols-4 gap-1 font-mono text-2xs">
                  <span>开 {formatPrice(report.dailyBar.open)}</span>
                  <span>高 {formatPrice(report.dailyBar.high)}</span>
                  <span>低 {formatPrice(report.dailyBar.low)}</span>
                  <span>收 {formatPrice(report.dailyBar.close)}</span>
                </div>
              </div>
              <div>
                <div className="text-2xs text-ink-500 mb-1">成交量</div>
                <div className="font-mono text-2xs text-ink-300">
                  {formatMoney(report.dailyBar.volume)} 股
                </div>
              </div>
              <div>
                <div className="text-2xs text-ink-500 mb-1">散户离场事件</div>
                {report.exitEvents.length > 0 ? (
                  <div className="space-y-1">
                    {report.exitEvents.map((e, i) => (
                      <div key={i} className="text-2xs text-down flex items-start gap-1">
                        <span className="mt-0.5">●</span>
                        <span>{e}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-2xs text-ink-500">本日无散户离场</div>
                )}
              </div>
              {/* 散户状态一览 */}
              <div>
                <div className="text-2xs text-ink-500 mb-1">散户状态</div>
                <div className="grid grid-cols-2 gap-1">
                  {state.retails.map((r) => {
                    const ret = calcReturn(r, state.stock.currentPrice)
                    return (
                      <div
                        key={r.id}
                        className={cn('flex justify-between text-2xs', r.exited && 'opacity-40')}
                      >
                        <span className="text-ink-300">
                          {r.name}·{PERSONALITY_PROFILE[r.personality].name}
                        </span>
                        <span className={cn('font-mono', ret >= 0 ? 'text-up' : 'text-down')}>
                          {formatPercent(ret)}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </Panel>
        </div>

        {/* 操作明细 */}
        <Panel
          title={`玩家操作明细（${report.playerActions.length} 条）`}
          className="mt-4"
          action={<ListChecks size={14} className="text-accent" />}
        >
          <div className="p-3 max-h-60 overflow-y-auto">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="text-2xs text-ink-500 border-b border-base-500/40">
                  <th className="text-left py-1.5 font-normal">类型</th>
                  <th className="text-right py-1.5 font-normal">价格</th>
                  <th className="text-right py-1.5 font-normal">数量</th>
                  <th className="text-left py-1.5 font-normal pl-4">结果</th>
                </tr>
              </thead>
              <tbody>
                {report.playerActions.map((a, i) => (
                  <tr key={i} className="border-b border-base-500/20">
                    <td className="py-1.5">
                      <span
                        className={cn(
                          'px-1.5 py-0.5 text-2xs rounded-sm',
                          a.type === 'buy'
                            ? 'bg-up/20 text-up'
                            : a.type === 'sell'
                              ? 'bg-down/20 text-down'
                              : 'bg-base-600 text-ink-300',
                        )}
                      >
                        {a.type === 'buy' ? '买入' : a.type === 'sell' ? '卖出' : '撤单'}
                      </span>
                    </td>
                    <td className="text-right text-ink-100">{formatPrice(a.price)}</td>
                    <td className="text-right text-ink-300">{a.quantity}</td>
                    <td className="text-ink-300 pl-4">{a.result}</td>
                  </tr>
                ))}
                {report.playerActions.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-ink-500 py-4">
                      本日无操作
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  )
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string
  value: string
  color?: 'up' | 'down'
}) {
  return (
    <div className="bg-base-700 border border-base-500/40 panel-shadow rounded-sm px-4 py-3">
      <div className="text-2xs text-ink-500">{label}</div>
      <div
        className={cn(
          'font-mono font-bold text-xl mt-1',
          color === 'up' && 'text-up',
          color === 'down' && 'text-down',
          !color && 'text-ink-100',
        )}
      >
        {value}
      </div>
    </div>
  )
}
