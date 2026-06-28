import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useGameStore } from '@/store/gameStore'
import { DEFAULT_CONFIG } from '@/utils/constants'
import { generateHistoryKLines } from '@/engine/dataGenerator'
import KLineChart from '@/components/charts/KLineChart'
import Panel from '@/components/common/Panel'
import { TrendingUp, Settings2, ChevronDown, ChevronUp, Play } from 'lucide-react'
import { formatMoney } from '@/utils/format'
import { cn } from '@/lib/utils'
import type { GameConfig, Speed } from '@/types'

export default function ConfigPage() {
  const navigate = useNavigate()
  const setConfig = useGameStore((s) => s.setConfig)
  const initGame = useGameStore((s) => s.initGame)
  const startDay = useGameStore((s) => s.startDay)

  const [config, setLocalConfig] = useState<GameConfig>({ ...DEFAULT_CONFIG })
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [previewBars, setPreviewBars] = useState(() => generateHistoryKLines(DEFAULT_CONFIG.historyLength, 10))

  const regeneratePreview = () => {
    setPreviewBars(generateHistoryKLines(config.historyLength, 10))
  }

  const handleStart = () => {
    setConfig(config)
    initGame()
    startDay()
    navigate('/trade')
  }

  const update = <K extends keyof GameConfig>(key: K, value: GameConfig[K]) => {
    setLocalConfig((c) => ({ ...c, [key]: value }))
  }

  return (
    <div className="min-h-screen grid-bg flex items-center justify-center p-6">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 左：配置表单 */}
        <div className="flex flex-col gap-4">
          {/* 品牌 */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <div className="w-1 h-8 bg-accent" />
              <h1 className="font-display font-extrabold text-3xl text-ink-100 tracking-tight">
                龙腾股份
              </h1>
            </div>
            <p className="text-sm text-ink-300 ml-3">
              模拟股票交易平台 · 庄家收割模拟器 v1.0
            </p>
            <p className="text-2xs text-ink-500 ml-3 mt-1">
              你将作为交易者，在一个被庄家控盘的市场中博弈。建仓、洗盘、拉升、出货——看清庄家手法，避免成为被收割的韭菜。
            </p>
          </div>

          {/* 基础配置 */}
          <Panel title="基础配置">
            <div className="p-4 space-y-4">
              <Field
                label="玩家初始资金"
                unit="元"
                value={config.playerInitialCash}
                onChange={(v) => update('playerInitialCash', v)}
                step={100000}
                min={100000}
              />
              <div className="text-2xs text-ink-500 -mt-2">
                当前设置：{formatMoney(config.playerInitialCash)}
              </div>

              <Field
                label="交易回合数"
                unit="个交易日"
                value={config.totalDays}
                onChange={(v) => update('totalDays', v)}
                step={5}
                min={5}
                max={120}
              />
            </div>
          </Panel>

          {/* 高级配置 */}
          <Panel
            title="高级配置"
            action={
              <button
                onClick={() => setShowAdvanced((v) => !v)}
                className="text-2xs text-ink-300 hover:text-accent flex items-center gap-1"
              >
                <Settings2 size={12} />
                {showAdvanced ? '收起' : '展开'}
                {showAdvanced ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            }
          >
            {showAdvanced ? (
              <div className="p-4 grid grid-cols-2 gap-3 animate-fade-in">
                <Field
                  label="总股本"
                  unit="股"
                  value={config.totalShares}
                  onChange={(v) => update('totalShares', v)}
                  step={1000000}
                />
                <Field
                  label="庄家持仓比例"
                  unit="%"
                  value={Math.round(config.makerHoldingRatio * 100)}
                  onChange={(v) => update('makerHoldingRatio', v / 100)}
                  step={5}
                  min={20}
                  max={70}
                />
                <Field
                  label="散户人数"
                  unit="人"
                  value={config.retailCount}
                  onChange={(v) => update('retailCount', v)}
                  step={1}
                  min={5}
                  max={20}
                />
                <Field
                  label="历史K线长度"
                  unit="日"
                  value={config.historyLength}
                  onChange={(v) => update('historyLength', v)}
                  step={10}
                  min={30}
                  max={120}
                />
                <div className="col-span-2">
                  <label className="text-2xs text-ink-500">默认时间倍速</label>
                  <div className="flex gap-1 mt-1">
                    {([0.5, 1, 2, 5, 10] as Speed[]).map((s) => (
                      <button
                        key={s}
                        onClick={() => update('speed', s)}
                        className={cn(
                          'flex-1 py-1.5 text-xs font-mono rounded-sm transition',
                          config.speed === s
                            ? 'bg-accent text-base-900 font-bold'
                            : 'bg-base-600 text-ink-300 hover:bg-base-500',
                        )}
                      >
                        {s}×
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  onClick={regeneratePreview}
                  className="col-span-2 py-1.5 text-2xs text-accent border border-accent/30 hover:bg-accent/10 rounded-sm"
                >
                  重新生成历史K线预览
                </button>
              </div>
            ) : (
              <div className="p-4 text-2xs text-ink-500">
                总股本 {formatMoney(config.totalShares)}股 · 庄家持仓 {config.makerHoldingRatio * 100}% · 散户 {config.retailCount} 人 · 默认 {config.speed}×
              </div>
            )}
          </Panel>

          {/* 启动 */}
          <button
            onClick={handleStart}
            className="group flex items-center justify-center gap-2 py-3 bg-accent hover:bg-accent-glow text-base-900 font-display font-bold tracking-wider rounded-sm transition"
          >
            <Play size={16} className="group-hover:translate-x-0.5 transition" />
            开始交易
          </button>
        </div>

        {/* 右：K线预览 */}
        <div className="flex flex-col gap-4">
          <Panel title="历史走势预览" action={<TrendingUp size={14} className="text-accent" />}>
            <div className="p-2 h-[420px]">
              <KLineChart bars={previewBars} />
            </div>
          </Panel>
          <div className="text-2xs text-ink-500 px-2 leading-relaxed">
            系统已基于真实市场统计特征（几何布朗运动 + 均值回复 + 肥尾扰动）生成 {config.historyLength} 个交易日的历史K线。
            庄家初始持仓 50%，散户合计 5%，你将以纯现金身份进场博弈。
          </div>
        </div>
      </div>
    </div>
  )
}

function Field({
  label,
  unit,
  value,
  onChange,
  step = 1,
  min,
  max,
}: {
  label: string
  unit: string
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  max?: number
}) {
  return (
    <div>
      <label className="text-2xs text-ink-500">{label}</label>
      <div className="flex items-center mt-1 bg-base-900 border border-base-500/40 rounded-sm focus-within:border-accent">
        <input
          type="number"
          value={value}
          step={step}
          min={min}
          max={max}
          onChange={(e) => onChange(Number(e.target.value))}
          className="flex-1 bg-transparent px-3 py-2 font-mono text-sm focus:outline-none"
        />
        <span className="px-3 text-2xs text-ink-500">{unit}</span>
      </div>
    </div>
  )
}
