import type { DailyBar } from '@/types'

// 简单移动平均线（返回最新值）
export function ma(bars: DailyBar[], period: number): number {
  if (bars.length === 0) return 0
  const n = Math.min(period, bars.length)
  const slice = bars.slice(-n)
  return slice.reduce((s, b) => s + b.close, 0) / n
}

// 指数移动平均线（返回最新值）
export function ema(bars: DailyBar[], period: number): number {
  if (bars.length === 0) return 0
  const k = 2 / (period + 1)
  let val = bars[0].close
  for (let i = 1; i < bars.length; i++) {
    val = bars[i].close * k + val * (1 - k)
  }
  return val
}

// MACD：返回 { dif, dea, macd }
export function macd(bars: DailyBar[]): { dif: number; dea: number; macd: number } {
  if (bars.length < 3) return { dif: 0, dea: 0, macd: 0 }
  const kFast = 2 / 13
  const kSlow = 2 / 27
  const kSignal = 2 / 10

  let emaFast = bars[0].close
  let emaSlow = bars[0].close
  const difs: number[] = []

  for (let i = 1; i < bars.length; i++) {
    emaFast = bars[i].close * kFast + emaFast * (1 - kFast)
    emaSlow = bars[i].close * kSlow + emaSlow * (1 - kSlow)
    difs.push(emaFast - emaSlow)
  }

  let deaVal = difs[0] || 0
  for (let i = 1; i < difs.length; i++) {
    deaVal = difs[i] * kSignal + deaVal * (1 - kSignal)
  }

  const dif = difs[difs.length - 1] || 0
  return { dif, dea: deaVal, macd: (dif - deaVal) * 2 }
}

// 布林带：返回 { mid, upper, lower }
export function bollinger(
  bars: DailyBar[],
  period = 20,
  multiplier = 2,
): { mid: number; upper: number; lower: number } {
  if (bars.length === 0) return { mid: 0, upper: 0, lower: 0 }
  const n = Math.min(period, bars.length)
  const slice = bars.slice(-n)
  const mid = slice.reduce((s, b) => s + b.close, 0) / n
  const variance = slice.reduce((s, b) => s + (b.close - mid) ** 2, 0) / n
  const std = Math.sqrt(variance)
  return { mid, upper: mid + multiplier * std, lower: mid - multiplier * std }
}

// RSI（相对强弱指标）
export function rsi(bars: DailyBar[], period = 14): number {
  if (bars.length < 2) return 50
  const n = Math.min(period, bars.length - 1)
  let gains = 0
  let losses = 0
  const slice = bars.slice(-(n + 1))
  for (let i = 1; i < slice.length; i++) {
    const change = slice[i].close - slice[i - 1].close
    if (change > 0) gains += change
    else losses -= change
  }
  const avgGain = gains / n
  const avgLoss = losses / n
  if (avgLoss === 0) return 100
  const rs = avgGain / avgLoss
  return 100 - 100 / (1 + rs)
}

// 支撑位：近 N 日最低价
export function supportLevel(bars: DailyBar[], lookback = 20): number {
  if (bars.length === 0) return 0
  const slice = bars.slice(-lookback)
  return Math.min(...slice.map((b) => b.low))
}

// 阻力位：近 N 日最高价
export function resistanceLevel(bars: DailyBar[], lookback = 20): number {
  if (bars.length === 0) return 0
  const slice = bars.slice(-lookback)
  return Math.max(...slice.map((b) => b.high))
}

// ATR（平均真实波幅）
export function atr(bars: DailyBar[], period = 14): number {
  if (bars.length < 2) return 0
  const n = Math.min(period, bars.length - 1)
  let sum = 0
  const slice = bars.slice(-(n + 1))
  for (let i = 1; i < slice.length; i++) {
    const tr = Math.max(
      slice[i].high - slice[i].low,
      Math.abs(slice[i].high - slice[i - 1].close),
      Math.abs(slice[i].low - slice[i - 1].close),
    )
    sum += tr
  }
  return sum / n
}

// 成交量均线
export function volumeMA(bars: DailyBar[], period = 10): number {
  if (bars.length === 0) return 0
  const n = Math.min(period, bars.length)
  const slice = bars.slice(-n)
  return slice.reduce((s, b) => s + b.volume, 0) / n
}
