import type {
  GameState,
  MarketMakerAccount,
  MakerPhase,
  OrderBook,
  DailyBar,
} from '@/types'
import { MAKER_TARGETS, MAKER_DECISION, LOT_SIZE } from '@/utils/constants'
import type { OrderInput as MatcherOrderInput } from './matcher'
import {
  ma,
  bollinger,
  rsi,
  supportLevel,
  resistanceLevel,
  atr,
  volumeMA,
} from './indicators'

// 庄家目标建仓股数
export function makerTargetShares(totalShares: number): number {
  return totalShares * MAKER_TARGETS.accumulateTargetRatio
}

// 出货安全线股数
export function makerSafeShares(totalShares: number): number {
  return totalShares * MAKER_TARGETS.distributeSafeRatio
}

// 估算对手方流动性（买入时看卖盘深度，卖出时看买盘深度）
function counterLiquidity(book: OrderBook, side: 'buy' | 'sell'): number {
  const levels = side === 'buy' ? book.asks : book.bids
  return levels.reduce((s, l) => s + l.quantity, 0)
}

// 限制订单大小为对手方流动性的 maxOrderRatio，避免单笔吃穿订单簿
function sizeOrder(rawQty: number, book: OrderBook, side: 'buy' | 'sell'): number {
  const liq = counterLiquidity(book, side)
  const maxQty = Math.floor((liq * MAKER_DECISION.maxOrderRatio) / LOT_SIZE) * LOT_SIZE
  return Math.max(LOT_SIZE, Math.min(rawQty, maxQty))
}

// 阶段进入时初始化目标（基于 K 线技术分析）
export function enterPhase(
  maker: MarketMakerAccount,
  phase: MakerPhase,
  currentPrice: number,
  day: number,
  totalShares: number,
  historyKLines: DailyBar[],
): void {
  maker.phase = phase
  maker.phaseStartDay = day
  maker.phaseActions = []

  // 技术分析
  const ma20 = ma(historyKLines, 20)
  const bol = bollinger(historyKLines, 20, 2)
  const sup = supportLevel(historyKLines, 20)
  const res = resistanceLevel(historyKLines, 20)
  const atrVal = atr(historyKLines, 14)

  switch (phase) {
    case 'accumulate': {
      maker.targetShares = makerTargetShares(totalShares)
      // 建仓目标价区：支撑位与布林带下轨之间
      maker.targetPriceLow = Math.round(Math.max(sup, bol.lower) * 0.99 * 100) / 100
      maker.targetPriceHigh = Math.round(Math.min(sup, bol.lower) * 1.03 * 100) / 100
      break
    }
    case 'wash': {
      maker.targetShares = maker.shares + Math.floor(makerTargetShares(totalShares) * 0.03)
      // 洗盘围绕 MA20 震荡
      maker.targetPriceLow = Math.round(ma20 * 0.97 * 100) / 100
      maker.targetPriceHigh = Math.round(ma20 * 1.03 * 100) / 100
      break
    }
    case 'pullup': {
      // 拉升目标：阻力位 + 1~2 倍 ATR
      maker.targetPriceLow = Math.round(res * 100) / 100
      maker.targetPriceHigh = Math.round((res + atrVal * (1 + Math.random())) * 100) / 100
      maker.targetShares = maker.shares
      break
    }
    case 'distribute': {
      maker.targetShares = makerSafeShares(totalShares)
      maker.targetPriceLow = Math.round(ma20 * 1.02 * 100) / 100
      maker.targetPriceHigh = Math.round(Math.max(res, currentPrice) * 1.02 * 100) / 100
      break
    }
  }
}

// 庄家决策：基于实时技术分析返回本次 tick 要提交的订单
export function marketMakerDecide(state: GameState): MatcherOrderInput[] {
  const maker = state.maker
  const price = state.stock.currentPrice
  const orders: MatcherOrderInput[] = []
  const phase = maker.phase
  const bars = state.historyKLines

  // 技术指标
  const ma10 = ma(bars, 10)
  const ma20 = ma(bars, 20)
  const bol = bollinger(bars, 20, 2)
  const rsiVal = rsi(bars, 14)
  const sup = supportLevel(bars, 20)
  const res = resistanceLevel(bars, 20)

  // 日内涨跌幅（用于护盘/加速出货判定）
  const openPrice = state.intradayBars[0]?.price || price
  const intradayChange = openPrice > 0 ? (price - openPrice) / openPrice : 0

  switch (phase) {
    case 'accumulate': {
      if (maker.shares < maker.targetShares) {
        // 护盘：日内跌幅超过阈值时，庄家大单买入支撑股价（不受流动性比例限制）
        if (intradayChange < MAKER_DECISION.protectThreshold) {
          orders.push({
            accountId: maker.id,
            accountType: 'maker',
            side: 'buy',
            price: Math.round(price * (1.0008 + Math.random() * 0.001) * 100) / 100,
            quantity: LOT_SIZE * (8 + Math.floor(Math.random() * 8)),
          })
        }
        // 主动单：在当前价附近小幅买入（跨价 0.05%-0.15%），确保持续吃货
        const activeBuy = Math.min(
          state.stock.limitUp,
          Math.round(price * (1.0005 + Math.random() * 0.001) * 100) / 100,
        )
        orders.push({
          accountId: maker.id,
          accountType: 'maker',
          side: 'buy',
          price: activeBuy,
          quantity: sizeOrder(
            LOT_SIZE * (2 + Math.floor(Math.random() * 3)),
            state.orderBook,
            'buy',
          ),
        })
        // 被动单：在支撑位挂大单吸筹（仅当价格接近支撑区）
        if (price <= ma20 * 1.01) {
          const passiveBuy = Math.max(
            state.stock.limitDown,
            Math.round(Math.max(sup, bol.lower) * 100) / 100,
          )
          orders.push({
            accountId: maker.id,
            accountType: 'maker',
            side: 'buy',
            price: passiveBuy,
            quantity: sizeOrder(
              LOT_SIZE * (4 + Math.floor(Math.random() * 6)),
              state.orderBook,
              'buy',
            ),
          })
        }
      }
      break
    }
    case 'wash': {
      // 护盘：日内跌幅过大时庄家买入支撑
      if (intradayChange < MAKER_DECISION.protectThreshold && maker.shares < maker.targetShares) {
        orders.push({
          accountId: maker.id,
          accountType: 'maker',
          side: 'buy',
          price: Math.round(price * (1.0008 + Math.random() * 0.001) * 100) / 100,
          quantity: LOT_SIZE * (6 + Math.floor(Math.random() * 6)),
        })
      }
      // 主动震荡：低于 MA20 主动小买，高于 MA20 主动小卖，制造波动
      if (price < ma20 && maker.shares < maker.targetShares) {
        orders.push({
          accountId: maker.id,
          accountType: 'maker',
          side: 'buy',
          price: Math.round(price * (1.0005 + Math.random() * 0.001) * 100) / 100,
          quantity: sizeOrder(
            LOT_SIZE * (2 + Math.floor(Math.random() * 3)),
            state.orderBook,
            'buy',
          ),
        })
        // 被动单挂在布林下轨
        orders.push({
          accountId: maker.id,
          accountType: 'maker',
          side: 'buy',
          price: Math.round(bol.lower * 100) / 100,
          quantity: sizeOrder(
            LOT_SIZE * (3 + Math.floor(Math.random() * 4)),
            state.orderBook,
            'buy',
          ),
        })
      } else if (price > ma20 && maker.availableShares > LOT_SIZE) {
        orders.push({
          accountId: maker.id,
          accountType: 'maker',
          side: 'sell',
          price: Math.round(price * (0.9995 - Math.random() * 0.001) * 100) / 100,
          quantity: sizeOrder(
            LOT_SIZE * (2 + Math.floor(Math.random() * 3)),
            state.orderBook,
            'sell',
          ),
        })
        orders.push({
          accountId: maker.id,
          accountType: 'maker',
          side: 'sell',
          price: Math.round(bol.upper * 100) / 100,
          quantity: sizeOrder(
            LOT_SIZE * (3 + Math.floor(Math.random() * 4)),
            state.orderBook,
            'sell',
          ),
        })
      }
      break
    }
    case 'pullup': {
      // 主动吃货：跨价买入推高股价（0.1%~0.3%）
      const buyPrice = Math.min(
        state.stock.limitUp,
        Math.round(price * (1.001 + Math.random() * 0.002) * 100) / 100,
      )
      orders.push({
        accountId: maker.id,
        accountType: 'maker',
        side: 'buy',
        price: buyPrice,
        quantity: sizeOrder(
          LOT_SIZE * (5 + Math.floor(Math.random() * 8)),
          state.orderBook,
          'buy',
        ),
      })
      break
    }
    case 'distribute': {
      if (maker.shares > maker.targetShares) {
        // 加速出货：日内涨幅过大时庄家加大卖出力度
        if (intradayChange > MAKER_DECISION.distributeThreshold) {
          orders.push({
            accountId: maker.id,
            accountType: 'maker',
            side: 'sell',
            price: Math.round(price * (0.999 - Math.random() * 0.001) * 100) / 100,
            quantity: LOT_SIZE * (8 + Math.floor(Math.random() * 8)),
          })
        }
        // 主动单：在当前价附近小幅卖出（跨价 0.05%-0.15%），持续出货
        const activeSell = Math.max(
          state.stock.limitDown,
          Math.round(price * (0.9995 - Math.random() * 0.001) * 100) / 100,
        )
        orders.push({
          accountId: maker.id,
          accountType: 'maker',
          side: 'sell',
          price: activeSell,
          quantity: sizeOrder(
            LOT_SIZE * (3 + Math.floor(Math.random() * 5)),
            state.orderBook,
            'sell',
          ),
        })
        // 被动单：高位挂大单出货
        const passiveSell = Math.round(price * (1.002 + Math.random() * 0.005) * 100) / 100
        orders.push({
          accountId: maker.id,
          accountType: 'maker',
          side: 'sell',
          price: passiveSell,
          quantity: sizeOrder(
            LOT_SIZE * (5 + Math.floor(Math.random() * 8)),
            state.orderBook,
            'sell',
          ),
        })
        // RSI 偏高时偶尔诱多拉高
        if (rsiVal > 65 && Math.random() < 0.15) {
          orders.push({
            accountId: maker.id,
            accountType: 'maker',
            side: 'buy',
            price: Math.min(
              state.stock.limitUp,
              Math.round(price * 1.005 * 100) / 100,
            ),
            quantity: sizeOrder(
              LOT_SIZE * (2 + Math.floor(Math.random() * 3)),
              state.orderBook,
              'buy',
            ),
          })
        }
      }
      break
    }
  }

  return orders.slice(0, MAKER_DECISION.ordersPerTick)
}

// 阶段切换判定（基于技术信号而非固定天数）
export function checkPhaseTransition(
  state: GameState,
): { next: MakerPhase; action: string } | null {
  const maker = state.maker
  const price = state.stock.currentPrice
  const bars = state.historyKLines
  const daysInPhase = state.currentDay - maker.phaseStartDay + 1

  // 技术指标
  const ma5 = ma(bars, 5)
  const ma10 = ma(bars, 10)
  const ma20 = ma(bars, 20)
  const rsiVal = rsi(bars, 14)
  const volMA = volumeMA(bars, 10)
  const recentVol = bars.length > 0 ? bars[bars.length - 1].volume : 0

  switch (maker.phase) {
    case 'accumulate':
      // 持仓达标
      if (maker.shares >= maker.targetShares) {
        return { next: 'wash', action: '建仓完成，持仓达标，进入洗盘' }
      }
      // 价格突破 MA20，市场转强
      if (price > ma20 * 1.02) {
        return { next: 'wash', action: '价格突破均线，转入洗盘' }
      }
      if (daysInPhase > 7) {
        return { next: 'wash', action: '建仓超时，转入洗盘' }
      }
      break
    case 'wash':
      // 均线多头排列（MA5 > MA10 > MA20），启动拉升
      if (ma5 > ma10 && ma10 > ma20 && price > ma10) {
        return { next: 'pullup', action: '均线多头排列，启动拉升' }
      }
      // 量能萎缩，卖压耗尽
      if (recentVol < volMA * 0.7 && daysInPhase > 2) {
        return { next: 'pullup', action: '量能萎缩，洗盘结束启动拉升' }
      }
      if (daysInPhase > 4) {
        return { next: 'pullup', action: '洗盘超时，启动拉升' }
      }
      break
    case 'pullup':
      // 价格达到目标价
      if (price >= maker.targetPriceHigh) {
        return { next: 'distribute', action: '拉升达标，开始出货' }
      }
      // RSI 超买
      if (rsiVal > 80) {
        return { next: 'distribute', action: 'RSI 超买，开始出货' }
      }
      if (daysInPhase > 6) {
        return { next: 'distribute', action: '拉升超时，转入出货' }
      }
      break
    case 'distribute':
      // 出货至安全线
      if (maker.shares <= maker.targetShares) {
        return { next: 'accumulate', action: '出货完成至安全线，重新建仓' }
      }
      // 价格跌破 MA20，趋势反转
      if (price < ma20 * 0.98 && daysInPhase > 2) {
        return { next: 'accumulate', action: '价格跌破均线，止损重新建仓' }
      }
      if (daysInPhase > 7) {
        return { next: 'accumulate', action: '出货超时，重新建仓' }
      }
      break
  }
  return null
}
