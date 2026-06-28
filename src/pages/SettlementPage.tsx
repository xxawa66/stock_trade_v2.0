import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useGameStore } from '@/store/gameStore'
import { calcReturn, calcTotalAsset } from '@/engine/settlement'
import { WIN_RANK, PERSONALITY_PROFILE } from '@/utils/constants'
import { formatPercent, formatMoney } from '@/utils/format'
import Panel from '@/components/common/Panel'
import KLineChart from '@/components/charts/KLineChart'
import { Trophy, RotateCcw, Medal, Crown, Award } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Account } from '@/types'

interface RankItem {
  id: string
  name: string
  tag: string
  account: Account
  ret: number
  isPlayer: boolean
}

export default function SettlementPage() {
  const navigate = useNavigate()
  const state = useGameStore((s) => s.state)
  const reset = useGameStore((s) => s.reset)
  const [replayDay, setReplayDay] = useState(state.dailyReports.length - 1)

  const price = state.stock.currentPrice

  // 排名
  const items: RankItem[] = [
    {
      id: state.player.id,
      name: '玩家（你）',
      tag: '交易者',
      account: state.player,
      ret: calcReturn(state.player, price),
      isPlayer: true,
    },
    {
      id: state.maker.id,
      name: '庄家',
      tag: '主力',
      account: state.maker,
      ret: calcReturn(state.maker, price),
      isPlayer: false,
    },
    ...state.retails.map((r) => ({
      id: r.id,
      name: r.name,
      tag: r.exited ? '已离场' : PERSONALITY_PROFILE[r.personality].name,
      account: r,
      ret: calcReturn(r, price),
      isPlayer: false,
    })),
  ]
  items.sort((a, b) => b.ret - a.ret)
  const playerRank = items.findIndex((i) => i.isPlayer) + 1
  const isWin = playerRank <= WIN_RANK && playerRank > 0

  const handleRestart = () => {
    reset()
    navigate('/config')
  }

  const replayReport = state.dailyReports[replayDay]
  const replayBars = state.historyKLines.slice(0, replayDay + 1)

  const medalIcon = (rank: number) => {
    if (rank === 1) return <Crown size={16} className="text-accent" />
    if (rank === 2) return <Medal size={16} className="text-ink-300" />
    if (rank === 3) return <Award size={16} className="text-upDim" />
    return null
  }

  return (
    <div className="min-h-screen grid-bg p-6">
      <div className="max-w-6xl mx-auto">
        {/* 胜负横幅 */}
        <div
          className={cn(
            'flex items-center justify-between px-6 py-5 rounded-sm border mb-6',
            isWin
              ? 'bg-accent/10 border-accent/40'
              : 'bg-base-700 border-base-500/40',
          )}
        >
          <div className="flex items-center gap-4">
            <div
              className={cn(
                'w-12 h-12 rounded-full flex items-center justify-center',
                isWin ? 'bg-accent/20' : 'bg-base-600',
              )}
            >
              <Trophy
                size={24}
                className={isWin ? 'text-accent' : 'text-ink-500'}
              />
            </div>
            <div>
              <h1
                className={cn(
                  'font-display font-extrabold text-3xl tracking-tight',
                  isWin ? 'text-accent' : 'text-ink-300',
                )}
              >
                {isWin ? '交易成功' : '交易失败'}
              </h1>
              <p className="text-sm text-ink-300 mt-0.5">
                {isWin
                  ? `你在 ${state.totalDays} 个交易日中排名第 ${playerRank}，跑赢了大部分参与者`
                  : `你在 ${state.totalDays} 个交易日中排名第 ${playerRank}，未能进入前 ${WIN_RANK} 名`}
              </p>
            </div>
          </div>
          <button
            onClick={handleRestart}
            className="flex items-center gap-2 px-5 py-2.5 bg-base-600 hover:bg-base-500 text-ink-100 font-display font-semibold rounded-sm transition"
          >
            <RotateCcw size={16} />
            重新开始
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* 排名榜 */}
          <Panel title="最终排名">
            <div className="p-2">
              {items.map((item, i) => {
                const rank = i + 1
                const totalAsset = calcTotalAsset(item.account, price)
                return (
                  <div
                    key={item.id}
                    className={cn(
                      'flex items-center gap-3 px-3 py-2 rounded-sm border-b border-base-500/20',
                      item.isPlayer && 'bg-accent/10 border-l-2 border-l-accent',
                    )}
                  >
                    <div className="w-8 text-center font-display font-bold text-sm">
                      {medalIcon(rank) || (
                        <span className="text-ink-500">{rank}</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            'font-semibold text-sm',
                            item.isPlayer ? 'text-accent' : 'text-ink-100',
                          )}
                        >
                          {item.name}
                        </span>
                        <span className="text-2xs text-ink-500 px-1.5 py-0.5 bg-base-600 rounded-sm">
                          {item.tag}
                        </span>
                      </div>
                      <div className="text-2xs text-ink-500 font-mono">
                        总资产 {formatMoney(totalAsset)}
                      </div>
                    </div>
                    <div
                      className={cn(
                        'font-mono font-bold text-base',
                        item.ret >= 0 ? 'text-up' : 'text-down',
                      )}
                    >
                      {formatPercent(item.ret)}
                    </div>
                  </div>
                )
              })}
            </div>
          </Panel>

          {/* 操作回放 */}
          <Panel title="全程回放">
            <div className="p-3">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-2xs text-ink-500">交易日</span>
                <input
                  type="range"
                  min={0}
                  max={state.dailyReports.length - 1}
                  value={replayDay}
                  onChange={(e) => setReplayDay(Number(e.target.value))}
                  className="flex-1 accent-accent"
                />
                <span className="text-xs font-mono text-accent w-16 text-center">
                  第 {replayDay + 1} 日
                </span>
              </div>
              <div className="h-72">
                <KLineChart bars={replayBars} />
              </div>
              {replayReport && (
                <div className="mt-3 grid grid-cols-3 gap-2 text-2xs">
                  <div className="bg-base-800 px-2 py-1.5 rounded-sm">
                    <div className="text-ink-500">当日收益</div>
                    <div
                      className={cn(
                        'font-mono font-bold',
                        replayReport.playerReturn >= 0 ? 'text-up' : 'text-down',
                      )}
                    >
                      {formatPercent(replayReport.playerReturn)}
                    </div>
                  </div>
                  <div className="bg-base-800 px-2 py-1.5 rounded-sm">
                    <div className="text-ink-500">庄家阶段</div>
                    <div className="text-accent font-display">
                      {PERSONALITY_PROFILE_LABEL(replayReport.makerPhase)}
                    </div>
                  </div>
                  <div className="bg-base-800 px-2 py-1.5 rounded-sm">
                    <div className="text-ink-500">操作数</div>
                    <div className="font-mono text-ink-100">
                      {replayReport.playerActions.length}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}

function PERSONALITY_PROFILE_LABEL(phase: string): string {
  const labels: Record<string, string> = {
    accumulate: '建仓',
    wash: '洗盘',
    pullup: '拉升',
    distribute: '出货',
  }
  return labels[phase] || phase
}
