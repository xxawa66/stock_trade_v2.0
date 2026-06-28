import type { GameState, RetailAccount, Personality } from '@/types'
import { RETAIL_DECISION, LOT_SIZE } from '@/utils/constants'
import type { OrderInput as MatcherOrderInput } from './matcher'

// 计算近期价格变化率（基于当日分时数据，取最近 N 分钟）
function recentChange(state: GameState, lookback = 10): number {
  const bars = state.intradayBars
  if (bars.length < 2) return 0
  const start = Math.max(0, bars.length - lookback)
  const startPrice = bars[start].price
  const endPrice = bars[bars.length - 1].price
  if (startPrice <= 0) return 0
  return (endPrice - startPrice) / startPrice
}

// 当日涨跌幅
function dayChange(state: GameState): number {
  if (state.stock.prevClose <= 0) return 0
  return (state.stock.currentPrice - state.stock.prevClose) / state.stock.prevClose
}

// 性格化意愿计算：返回 {side, strength} 或 null
function computeWillingness(
  retail: RetailAccount,
  state: GameState,
): { side: 'buy' | 'sell'; strength: number } | null {
  const recent = recentChange(state)
  const day = dayChange(state)
  const vol = state.intradayBars.length > 0
    ? state.intradayBars[state.intradayBars.length - 1].volume
    : 0
  const avgVol = state.intradayBars.length > 5
    ? state.intradayBars.slice(-5).reduce((s, b) => s + b.volume, 0) / 5
    : vol
  const volSurge = avgVol > 0 ? vol / avgVol : 1

  const floatPnl = (state.stock.currentPrice - retail.cost) * retail.shares
  const hasShares = retail.availableShares >= LOT_SIZE
  const hasCash = retail.cash >= state.stock.currentPrice * LOT_SIZE

  switch (retail.personality as Personality) {
    case 'chaser': {
      // 追涨：近期上涨时强烈买入
      if (recent > 0.005 && hasCash) {
        return { side: 'buy', strength: 0.4 + recent * 8 + Math.random() * 0.3 }
      }
      // 微跌也买（抄底心态）
      if (recent < -0.003 && recent > -0.02 && hasCash) {
        return { side: 'buy', strength: 0.3 + Math.random() * 0.2 }
      }
      break
    }
    case 'panicker': {
      // 杀跌：下跌时恐慌卖出
      if (recent < -0.003 && hasShares) {
        return { side: 'sell', strength: 0.5 + Math.abs(recent) * 10 + Math.random() * 0.3 }
      }
      // 小涨也卖（落袋为安）
      if (recent > 0.005 && hasShares && floatPnl > 0) {
        return { side: 'sell', strength: 0.3 + Math.random() * 0.2 }
      }
      break
    }
    case 'follower': {
      // 跟风：放量时跟随趋势
      if (volSurge > 1.5) {
        if (recent >= 0 && hasCash) {
          return { side: 'buy', strength: 0.4 + Math.random() * 0.3 }
        }
        if (recent < 0 && hasShares) {
          return { side: 'sell', strength: 0.4 + Math.random() * 0.3 }
        }
      }
      break
    }
    case 'rational': {
      // 理智：均值回复，低买高卖
      if (day < -0.02 && hasCash) {
        return { side: 'buy', strength: 0.4 + Math.abs(day) * 3 }
      }
      if (day > 0.03 && hasShares && floatPnl > 0) {
        return { side: 'sell', strength: 0.4 + day * 3 }
      }
      break
    }
    case 'stuck': {
      // 被套：亏损死扛，微盈就跑
      if (floatPnl > 0 && floatPnl / (retail.cost * retail.shares + 0.0001) > 0.01 && hasShares) {
        return { side: 'sell', strength: 0.5 + Math.random() * 0.3 }
      }
      // 微盈买入（贪婪）
      if (recent > 0.008 && hasCash) {
        return { side: 'buy', strength: 0.3 + Math.random() * 0.2 }
      }
      break
    }
  }
  return null
}

// 散户决策：随机选活跃散户，返回订单
export function retailDecide(state: GameState): MatcherOrderInput[] {
  const activeRetails = state.retails.filter((r) => !r.exited)
  if (activeRetails.length === 0) return []

  // 随机选 N 个活跃散户
  const count = Math.min(RETAIL_DECISION.activeCount, activeRetails.length)
  const shuffled = [...activeRetails].sort(() => Math.random() - 0.5)
  const selected = shuffled.slice(0, count)

  const orders: MatcherOrderInput[] = []
  const price = state.stock.currentPrice

  for (const retail of selected) {
    const will = computeWillingness(retail, state)
    if (!will || will.strength < RETAIL_DECISION.threshold) continue

    // 下单价格：围绕当前价 ±0.5%，偏向方向
    const bias = will.side === 'buy' ? 0.002 : -0.002
    const orderPrice = Math.max(
      state.stock.limitDown,
      Math.min(
        state.stock.limitUp,
        Math.round(price * (1 + bias + (Math.random() - 0.5) * 0.005) * 100) / 100,
      ),
    )

    // 下单数量：1-10 手，受资金/持仓约束
    let lots = 1 + Math.floor(Math.random() * 10)
    if (will.side === 'buy') {
      const maxAffordable = Math.floor(retail.cash / (orderPrice * LOT_SIZE))
      lots = Math.min(lots, maxAffordable)
      if (lots < 1) continue
    } else {
      const maxSellable = Math.floor(retail.availableShares / LOT_SIZE)
      lots = Math.min(lots, maxSellable)
      if (lots < 1) continue
    }

    orders.push({
      accountId: retail.id,
      accountType: 'retail',
      side: will.side,
      price: orderPrice,
      quantity: lots * LOT_SIZE,
    })
  }

  return orders
}
