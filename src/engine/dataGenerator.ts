import type { DailyBar, Stock, GameConfig } from '@/types'
import {
  PRICE_LIMIT_RATIO,
  RETAIL_HOLDING_RATIO,
} from '@/utils/constants'

// 高斯随机数（Box-Muller）
function gaussian(): number {
  let u = 0
  let v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

// 生成历史日K线：几何布朗运动 + 均值回复 + 肥尾
export function generateHistoryKLines(
  length: number,
  startPrice = 10,
): DailyBar[] {
  const bars: DailyBar[] = []
  let price = startPrice
  const dailyVol = 0.02
  const fatTailProb = 0.05
  const meanReversion = 0.05

  const today = new Date()
  for (let i = length; i > 0; i--) {
    const date = new Date(today)
    date.setDate(date.getDate() - i)

    const open = price
    // 均值回复：价格偏离起点时拉回
    const reversion = (startPrice - price) / startPrice * meanReversion
    // 肥尾：小概率大幅波动
    const fatTail = Math.random() < fatTailProb ? gaussian() * 3 : 0
    const drift = reversion + fatTail * 0.01
    const shock = gaussian() * dailyVol

    let close = open * (1 + drift + shock)
    // 约束单日振幅 ±10%
    const maxMove = open * PRICE_LIMIT_RATIO
    close = Math.min(open + maxMove, Math.max(open - maxMove, close))
    close = Math.max(0.01, Math.round(close * 100) / 100)

    const high = Math.max(open, close) * (1 + Math.abs(gaussian()) * 0.005)
    const low = Math.min(open, close) * (1 - Math.abs(gaussian()) * 0.005)
    const volume = Math.floor(500000 + Math.abs(gaussian()) * 300000)

    bars.push({
      date: formatDate(date),
      open: round2(open),
      high: round2(Math.min(high, open + maxMove)),
      low: round2(Math.max(low, open - maxMove)),
      close: round2(close),
      volume,
    })

    price = close
  }

  return bars
}

function round2(v: number): number {
  return Math.round(v * 100) / 100
}

function formatDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// 初始化股票
export function initStock(prevClose: number, config: GameConfig): Stock {
  const limitUp = round2(prevClose * (1 + PRICE_LIMIT_RATIO))
  const limitDown = round2(prevClose * (1 - PRICE_LIMIT_RATIO))
  return {
    code: '600888',
    name: '龙腾股份',
    totalShares: config.totalShares,
    freeFloat: Math.floor(
      config.totalShares *
        (1 - config.makerHoldingRatio - RETAIL_HOLDING_RATIO),
    ),
    prevClose,
    currentPrice: prevClose,
    limitUp,
    limitDown,
  }
}
