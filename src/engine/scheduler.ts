import type {
  GameState,
  DailyBar,
  DailyReport,
  MinuteBar,
  Trade,
  PlayerAction,
  MakerPhase,
  Order,
  PriceLevel,
} from '@/types'
import {
  TRADING_MINUTES,
  LOT_SIZE,
  PHASE_LABELS,
  LIMIT_LOCK_THRESHOLD,
} from '@/utils/constants'
import {
  submitOrder,
  matchOrders,
  cancelOrder,
  validateOrder,
} from './matcher'
import { marketMakerDecide, checkPhaseTransition, enterPhase } from './marketMaker'
import { retailDecide } from './retail'
import { rsi } from './indicators'
import {
  applyTrade,
  endOfDayUnlock,
  checkRetailsExit,
  calcReturn,
  settleBuy,
  settleSell,
} from './settlement'

// 自由流通盘虚拟账户ID
export const FREE_FLOAT_ID = 'freefloat'
// 噪声交易者ID（模拟日内交易者/量化基金，不参与结算）
export const NOISE_ID = 'noise'

// 获取所有需结算的账户（不含自由流通盘）
function getAccounts(state: GameState) {
  return [state.player, state.maker, ...state.retails]
}

// 封板检测：返回 'up'(封涨停) | 'down'(封跌停) | null
function isLimitLocked(state: GameState): 'up' | 'down' | null {
  const { currentPrice, limitUp, limitDown } = state.stock
  if (currentPrice >= limitUp * (1 - LIMIT_LOCK_THRESHOLD)) return 'up'
  if (currentPrice <= limitDown * (1 + LIMIT_LOCK_THRESHOLD)) return 'down'
  return null
}

// 自由流通盘提供流动性：在当前价上下挂被动限价单（内档薄外档厚，便于价格推进）
// 封板时：封涨停则卖家惜售（不挂卖单），封跌停则买家观望（不挂买单）
function freeFloatLiquidity(state: GameState): void {
  const price = state.stock.currentPrice
  const ts = Date.now()
  const locked = isLimitLocked(state)

  // 日内动量：正动量时卖盘略上移（卖压减轻）、买盘略上移（支撑上抬），让价格自然漂移
  const openPrice = state.intradayBars[0]?.price || price
  const momentum = (price - openPrice) / openPrice // 当日涨跌幅
  const drift = Math.max(-0.002, Math.min(0.002, momentum * 0.3)) * price

  // 封涨停时卖家惜售，不挂卖单；否则正常挂 4 档卖盘
  if (locked !== 'up') {
    const askLevels = [
      { offset: 0.0008 + Math.random() * 0.0007, lots: 1 + Math.floor(Math.random() * 3) },
      { offset: 0.003 + Math.random() * 0.002, lots: 4 + Math.floor(Math.random() * 6) },
      { offset: 0.006 + Math.random() * 0.004, lots: 8 + Math.floor(Math.random() * 10) },
      { offset: 0.012 + Math.random() * 0.008, lots: 15 + Math.floor(Math.random() * 20) },
    ]
    for (const lvl of askLevels) {
      const sellPrice = Math.min(
        state.stock.limitUp,
        Math.round((price + drift + price * lvl.offset) * 100) / 100,
      )
      submitOrder(
        state.orderBook,
        {
          accountId: FREE_FLOAT_ID,
          accountType: 'maker',
          side: 'sell',
          price: sellPrice,
          quantity: LOT_SIZE * lvl.lots,
        },
        ts,
      )
    }
  }

  // 封跌停时买家观望，不挂买单；否则正常挂 4 档买盘
  if (locked !== 'down') {
    const bidLevels = [
      { offset: 0.0008 + Math.random() * 0.0007, lots: 1 + Math.floor(Math.random() * 3) },
      { offset: 0.003 + Math.random() * 0.002, lots: 4 + Math.floor(Math.random() * 6) },
      { offset: 0.006 + Math.random() * 0.004, lots: 8 + Math.floor(Math.random() * 10) },
      { offset: 0.012 + Math.random() * 0.008, lots: 15 + Math.floor(Math.random() * 20) },
    ]
    for (const lvl of bidLevels) {
      const buyPrice = Math.max(
        state.stock.limitDown,
        Math.round((price + drift - price * lvl.offset) * 100) / 100,
      )
      submitOrder(
        state.orderBook,
        {
          accountId: FREE_FLOAT_ID,
          accountType: 'maker',
          side: 'buy',
          price: buyPrice,
          quantity: LOT_SIZE * lvl.lots,
        },
        ts,
      )
    }
  }
}

// 噪声交易者：每 tick 生成 2-4 笔小额跨价单
// 方向：跟随市场周期 + 日内均值回复（防止单边涨跌停）+ 封板时只下解封方向单
function noiseTrades(state: GameState): void {
  const price = state.stock.currentPrice
  const openPrice = state.intradayBars[0]?.price || price
  const intradayChange = openPrice > 0 ? (price - openPrice) / openPrice : 0
  const rsiVal = rsi(state.historyKLines, 14)
  const locked = isLimitLocked(state)

  // 封板时：只允许解封方向交易，成交量趋近于零（仅 1 笔小单）
  if (locked === 'up') {
    // 封涨停：仅卖出（卖家解封），1 笔小单
    submitNoiseOrder(state, 'sell', price, 1 + Math.floor(Math.random() * 2))
    return
  }
  if (locked === 'down') {
    // 封跌停：仅买入（买家解封），1 笔小单
    submitNoiseOrder(state, 'buy', price, 1 + Math.floor(Math.random() * 2))
    return
  }

  // 基础方向：跟随市场周期（上涨周期偏买，下跌周期偏卖）
  let biasBuy = state.marketRegime === 'up' ? 0.6 : 0.4

  // 日内均值回复：跌幅过大倾向买入（反弹），涨幅过大倾向卖出（回调）
  if (intradayChange < -0.03) biasBuy = 0.72
  else if (intradayChange > 0.03) biasBuy = 0.28

  // RSI 极端反向：超买卖出，超卖买入
  if (rsiVal > 72) biasBuy = Math.min(biasBuy, 0.3)
  else if (rsiVal < 28) biasBuy = Math.max(biasBuy, 0.7)

  const count = 2 + Math.floor(Math.random() * 3) // 2-4 笔
  for (let i = 0; i < count; i++) {
    const isBuy = Math.random() < biasBuy
    // 偶尔出现冲击大单（15% 概率 5-12 手），常态小额 1-4 手
    const impact = Math.random() < 0.15
    const lots = impact
      ? 5 + Math.floor(Math.random() * 8)
      : 1 + Math.floor(Math.random() * 4)
    submitNoiseOrder(state, isBuy ? 'buy' : 'sell', price, lots)
  }
}

// 噪声交易者提交单笔订单
function submitNoiseOrder(
  state: GameState,
  side: 'buy' | 'sell',
  price: number,
  lots: number,
): void {
  const offset = 0.001 + Math.random() * 0.003
  const orderPrice = side === 'buy'
    ? Math.min(state.stock.limitUp, Math.round(price * (1 + offset) * 100) / 100)
    : Math.max(state.stock.limitDown, Math.round(price * (1 - offset) * 100) / 100)
  submitOrder(
    state.orderBook,
    {
      accountId: NOISE_ID,
      accountType: 'maker',
      side,
      price: orderPrice,
      quantity: LOT_SIZE * lots,
    },
    Date.now(),
  )
}

// 清理过期挂单：保留玩家未成交挂单，清除庄家/散户/自由流通盘的挂单
// （庄家与散户每 tick 重新决策，自由流通盘每 tick 重新挂被动单）
function clearExpiredOrders(state: GameState): void {
  const book = state.orderBook
  const keepOrder = (o: Order) =>
    o.accountType === 'player' && (o.status === 'pending' || o.status === 'partial')

  const filterLevels = (levels: PriceLevel[], desc: boolean): PriceLevel[] => {
    const result: PriceLevel[] = []
    for (const lvl of levels) {
      const kept = lvl.orders.filter(keepOrder)
      if (kept.length === 0) continue
      const qty = kept.reduce((s, o) => s + (o.quantity - o.filled), 0)
      if (qty <= 0) continue
      result.push({ price: lvl.price, quantity: qty, orders: kept })
    }
    result.sort((a, b) => (desc ? b.price - a.price : a.price - b.price))
    return result
  }

  book.bids = filterLevels(book.bids, true)
  book.asks = filterLevels(book.asks, false)
}

// 开始一个交易日
export function startTradingDay(state: GameState): void {
  // 开盘价：昨收 + 小幅随机扰动
  const openPrice = Math.max(
    state.stock.limitDown,
    Math.min(
      state.stock.limitUp,
      Math.round(
        state.stock.prevClose * (1 + (Math.random() - 0.5) * 0.01) * 100,
      ) / 100,
    ),
  )
  state.stock.currentPrice = openPrice
  state.currentTime = 0
  state.intradayBars = [
    {
      time: 0,
      price: openPrice,
      volume: 0,
      cumulativeVolume: 0,
    },
  ]
  state.trades = []
  state.playerActions = []
  state.maker.phaseActions = []
  // 清空订单簿
  state.orderBook.bids = []
  state.orderBook.asks = []
  state.playerOrders = []
  state.paused = false
}

// 单个 tick 推进（1 分钟模拟时间）
export function tick(state: GameState): void {
  if (state.paused) return
  state.currentTime += 1

  // 清理过期挂单，重新提供流动性
  clearExpiredOrders(state)
  freeFloatLiquidity(state)

  // 庄家决策
  const makerOrders = marketMakerDecide(state)
  for (const o of makerOrders) {
    const err = validateOrder(o, state.stock.prevClose)
    if (!err) {
      submitOrder(state.orderBook, o, Date.now())
    }
  }

  // 散户决策
  const retailOrders = retailDecide(state)
  for (const o of retailOrders) {
    const err = validateOrder(o, state.stock.prevClose)
    if (!err) {
      submitOrder(state.orderBook, o, Date.now())
    }
  }

  // 噪声交易者（跨价单，提供持续价格波动）
  noiseTrades(state)

  // 撮合
  const trades = matchOrders(state.orderBook)

  // 结算成交（跳过自由流通盘与噪声交易者）
  const accounts = getAccounts(state)
  const isExternal = (id: string) => id === FREE_FLOAT_ID || id === NOISE_ID
  for (const trade of trades) {
    state.trades.push(trade)
    // 买方结算
    if (!isExternal(trade.buyerId)) {
      const buyer = accounts.find((a) => a.id === trade.buyerId)
      if (buyer) {
        settleBuy(buyer, trade.price, trade.quantity)
      }
    }
    // 卖方结算
    if (!isExternal(trade.sellerId)) {
      const seller = accounts.find((a) => a.id === trade.sellerId)
      if (seller) {
        settleSell(seller, trade.price, trade.quantity)
      }
    }
    // 更新玩家操作成交结果
    updatePlayerOrderFill(state, trade)
  }

  // 更新最新价
  if (trades.length > 0) {
    state.stock.currentPrice = trades[trades.length - 1].price
  }

  // 散户离场判定
  checkRetailsExit(state.retails, state.stock.currentPrice)

  // 记录分时数据
  const lastBar = state.intradayBars[state.intradayBars.length - 1]
  const tickVolume = trades.reduce((s, t) => s + t.quantity, 0)
  if (lastBar && lastBar.time === state.currentTime) {
    lastBar.price = state.stock.currentPrice
    lastBar.volume += tickVolume
    lastBar.cumulativeVolume += tickVolume
  } else {
    state.intradayBars.push({
      time: state.currentTime,
      price: state.stock.currentPrice,
      volume: tickVolume,
      cumulativeVolume:
        (lastBar?.cumulativeVolume || 0) + tickVolume,
    })
  }

  // 清理已成交/已撤的玩家订单
  state.playerOrders = state.playerOrders.filter(
    (o) => o.status === 'pending' || o.status === 'partial',
  )

  // 限制成交流水长度，避免内存增长导致卡顿
  if (state.trades.length > 200) {
    state.trades = state.trades.slice(-200)
  }
}

// 更新玩家挂单的成交状态
function updatePlayerOrderFill(state: GameState, trade: Trade): void {
  for (const order of state.playerOrders) {
    if (
      (order.side === 'buy' && trade.buyerId === order.accountId) ||
      (order.side === 'sell' && trade.sellerId === order.accountId)
    ) {
      // 记录玩家操作
      const action: PlayerAction = {
        timestamp: trade.timestamp,
        type: order.side,
        price: trade.price,
        quantity: trade.quantity,
        result: `成交 ${trade.quantity} 股 @ ${trade.price.toFixed(2)}`,
        orderId: order.id,
      }
      state.playerActions.push(action)
    }
  }
}

// 收盘结算：返回当日报告
export function closeTradingDay(state: GameState): DailyReport {
  const price = state.stock.currentPrice

  // 合成当日日K
  const dailyBar: DailyBar = {
    date: state.historyKLines.length > 0
      ? nextDate(state.historyKLines[state.historyKLines.length - 1].date)
      : `Day ${state.currentDay + 1}`,
    open: state.intradayBars[0]?.price || state.stock.prevClose,
    high: Math.max(...state.intradayBars.map((b) => b.price), state.stock.prevClose),
    low: Math.min(...state.intradayBars.map((b) => b.price), state.stock.prevClose),
    close: price,
    volume: state.intradayBars.reduce((s, b) => s + b.volume, 0),
  }
  state.historyKLines.push(dailyBar)

  // T+1 解锁
  endOfDayUnlock(getAccounts(state))

  // 更新昨收
  state.stock.prevClose = price
  state.stock.limitUp = Math.round(price * 1.1 * 100) / 100
  state.stock.limitDown = Math.round(price * 0.9 * 100) / 100

  // 庄家阶段切换
  const transition = checkPhaseTransition(state)
  let phaseActions = [...state.maker.phaseActions]
  if (transition) {
    enterPhase(
      state.maker,
      transition.next,
      price,
      state.currentDay + 1,
      state.stock.totalShares,
      state.historyKLines,
    )
    phaseActions.push(transition.action)
  }

  // 更新市场周期：拉升/出货为上涨周期，建仓/洗盘为下跌周期
  state.marketRegime =
    state.maker.phase === 'pullup' || state.maker.phase === 'distribute'
      ? 'up'
      : 'down'

  // 计算各方收益率
  const playerReturn = calcReturn(state.player, price)
  const makerReturn = calcReturn(state.maker, price)
  const activeRetails = state.retails.filter((r) => !r.exited)
  const retailReturn =
    activeRetails.length > 0
      ? activeRetails.reduce((s, r) => s + calcReturn(r, price), 0) /
        activeRetails.length
      : 0

  const report: DailyReport = {
    date: dailyBar.date,
    dayIndex: state.currentDay,
    playerReturn,
    makerReturn,
    retailReturn,
    makerPhase: state.maker.phase,
    exitEvents: collectExitEvents(state),
    playerActions: [...state.playerActions],
    dailyBar,
  }

  state.dailyReports.push(report)
  state.currentDay += 1
  state.maker.phaseActions = []
  return report
}

function collectExitEvents(state: GameState): string[] {
  // 离场事件已在 checkRetailsExit 中触发，这里从 retails 收集当日新离场
  // 简化：本函数返回空，实际离场文案在 tick 中已记录到 phaseActions
  return []
}

function nextDate(dateStr: string): string {
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  d.setDate(d.getDate() + 1)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// 玩家下单
export function placePlayerOrder(
  state: GameState,
  input: { side: 'buy' | 'sell'; price: number; quantity: number },
): { success: boolean; message: string } {
  const err = validateOrder(
    {
      accountId: state.player.id,
      accountType: 'player',
      side: input.side,
      price: input.price,
      quantity: input.quantity,
    },
    state.stock.prevClose,
  )
  if (err) return { success: false, message: err }

  // 资金/持仓校验
  if (input.side === 'buy') {
    const amount = input.price * input.quantity
    const fee = Math.max(amount * 0.00025, 5)
    if (state.player.cash < amount + fee) {
      return { success: false, message: '资金不足' }
    }
  } else {
    if (state.player.availableShares < input.quantity) {
      return { success: false, message: '可用持仓不足（T+1）' }
    }
  }

  const order = submitOrder(
    state.orderBook,
    {
      accountId: state.player.id,
      accountType: 'player',
      side: input.side,
      price: input.price,
      quantity: input.quantity,
    },
    Date.now(),
  )
  state.playerOrders.push(order)
  state.playerActions.push({
    timestamp: Date.now(),
    type: input.side,
    price: input.price,
    quantity: input.quantity,
    result: '已挂单',
    orderId: order.id,
  })
  return { success: true, message: '挂单成功' }
}

// 玩家撤单
export function cancelPlayerOrder(
  state: GameState,
  orderId: string,
): boolean {
  const ok = cancelOrder(state.orderBook, orderId)
  if (ok) {
    const order = state.playerOrders.find((o) => o.id === orderId)
    if (order) {
      order.status = 'cancelled'
      state.playerActions.push({
        timestamp: Date.now(),
        type: 'cancel',
        price: order.price,
        quantity: order.quantity,
        result: '已撤单',
        orderId,
      })
    }
    state.playerOrders = state.playerOrders.filter(
      (o) => o.status === 'pending' || o.status === 'partial',
    )
  }
  return ok
}

// 判断当日是否结束
export function isDayOver(state: GameState): boolean {
  return state.currentTime >= TRADING_MINUTES
}

export { PHASE_LABELS }
export type { MakerPhase }
