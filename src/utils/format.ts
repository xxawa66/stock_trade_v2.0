import {
  PRICE_PRECISION,
  COMMISSION_RATE,
  COMMISSION_MIN,
  STAMP_TAX_RATE,
} from './constants'

// 格式化金额（元）
export function formatMoney(value: number): string {
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 100000000) {
    return `${sign}${(abs / 100000000).toFixed(2)}亿`
  }
  if (abs >= 10000) {
    return `${sign}${(abs / 10000).toFixed(2)}万`
  }
  return `${sign}${abs.toFixed(2)}`
}

// 格式化股票数（股 → 手/股）
export function formatShares(shares: number): string {
  const abs = Math.abs(shares)
  const sign = shares < 0 ? '-' : ''
  if (abs >= 100000000) {
    return `${sign}${(abs / 100000000).toFixed(2)}亿股`
  }
  if (abs >= 10000) {
    return `${sign}${(abs / 10000).toFixed(2)}万股`
  }
  return `${sign}${abs.toFixed(0)}股`
}

// 格式化价格
export function formatPrice(price: number): string {
  return price.toFixed(PRICE_PRECISION)
}

// 格式化百分比
export function formatPercent(value: number): string {
  const sign = value > 0 ? '+' : ''
  return `${sign}${(value * 100).toFixed(2)}%`
}

// 格式化时间（分钟数 → HH:MM）
export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// 判断是否为交易时段
export function isTradingTime(minutes: number): boolean {
  return (
    (minutes >= 570 && minutes < 690) || (minutes >= 780 && minutes < 900)
  )
}

// 将连续分钟序号(0-239)映射到真实交易时间(9:30-11:30,13:00-15:00)
export function tickToTime(tick: number): number {
  if (tick < 120) {
    return 570 + tick // 9:30 + tick
  }
  return 660 + tick // 13:00 + (tick-120) → 780 + tick - 120
}

// 生成订单ID
let orderIdSeq = 0
export function genOrderId(): string {
  orderIdSeq += 1
  return `ord_${Date.now().toString(36)}_${orderIdSeq}`
}

// 价格在涨跌停范围内取整（0.01元）
export function clampPrice(price: number, limitUp: number, limitDown: number): number {
  const p = Math.round(price * 100) / 100
  return Math.min(limitUp, Math.max(limitDown, p))
}

// 计算手续费
export function calcFee(amount: number, side: 'buy' | 'sell'): number {
  let fee = Math.max(amount * COMMISSION_RATE, COMMISSION_MIN)
  if (side === 'sell') {
    fee += amount * STAMP_TAX_RATE
  }
  return fee
}
