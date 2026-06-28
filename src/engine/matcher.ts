import type { Order, OrderBook, OrderSide, PriceLevel, Trade, Account } from '@/types'
import { LOT_SIZE, PRICE_LIMIT_RATIO } from '@/utils/constants'
import { genOrderId } from '@/utils/format'

export interface OrderInput {
  accountId: string
  accountType: Account['type']
  side: OrderSide
  price: number
  quantity: number
}

// 创建空订单簿
export function createOrderBook(): OrderBook {
  return { bids: [], asks: [] }
}

// 价格档位整理：合并相同价格，移除空档
function compactLevels(levels: PriceLevel[], desc: boolean): PriceLevel[] {
  const map = new Map<number, PriceLevel>()
  for (const lvl of levels) {
    const validOrders = lvl.orders.filter(
      (o) => o.status === 'pending' || o.status === 'partial',
    )
    if (validOrders.length === 0) continue
    const qty = validOrders.reduce((s, o) => s + (o.quantity - o.filled), 0)
    if (qty <= 0) continue
    const existing = map.get(lvl.price)
    if (existing) {
      existing.orders.push(...validOrders)
      existing.quantity += qty
    } else {
      map.set(lvl.price, { price: lvl.price, quantity: qty, orders: validOrders })
    }
  }
  const arr = Array.from(map.values())
  arr.sort((a, b) => (desc ? b.price - a.price : a.price - b.price))
  return arr
}

function rebuildBook(book: OrderBook): void {
  book.bids = compactLevels(book.bids, true)
  book.asks = compactLevels(book.asks, false)
}

// 校验订单合法性
export function validateOrder(
  input: OrderInput,
  prevClose: number,
): string | null {
  const limitUp = Math.round(prevClose * (1 + PRICE_LIMIT_RATIO) * 100) / 100
  const limitDown = Math.round(prevClose * (1 - PRICE_LIMIT_RATIO) * 100) / 100
  if (input.price > limitUp || input.price < limitDown) {
    return `价格须在 ${limitDown.toFixed(2)} - ${limitUp.toFixed(2)} 涨跌停范围内`
  }
  if (input.quantity <= 0 || input.quantity % LOT_SIZE !== 0) {
    return `数量须为 ${LOT_SIZE} 股的整数倍`
  }
  return null
}

// 提交订单到订单簿
export function submitOrder(
  book: OrderBook,
  input: OrderInput,
  timestamp: number,
): Order {
  const order: Order = {
    id: genOrderId(),
    accountId: input.accountId,
    accountType: input.accountType,
    side: input.side,
    price: Math.round(input.price * 100) / 100,
    quantity: input.quantity,
    filled: 0,
    status: 'pending',
    timestamp,
  }

  if (input.side === 'buy') {
    addOrderToLevels(book.bids, order)
  } else {
    addOrderToLevels(book.asks, order)
  }
  return order
}

function addOrderToLevels(levels: PriceLevel[], order: Order): void {
  const existing = levels.find((l) => l.price === order.price)
  if (existing) {
    existing.orders.push(order)
    existing.quantity += order.quantity
  } else {
    levels.push({
      price: order.price,
      quantity: order.quantity,
      orders: [order],
    })
  }
}

// 撤单
export function cancelOrder(book: OrderBook, orderId: string): boolean {
  for (const lvl of [...book.bids, ...book.asks]) {
    const idx = lvl.orders.findIndex((o) => o.id === orderId)
    if (idx >= 0) {
      const order = lvl.orders[idx]
      if (order.status === 'filled' || order.status === 'cancelled') return false
      order.status = 'cancelled'
      lvl.quantity -= order.quantity - order.filled
      return true
    }
  }
  return false
}

// 撮合：返回本次产生的成交
export function matchOrders(book: OrderBook): Trade[] {
  const trades: Trade[] = []
  // 每次撮合前整理订单簿
  rebuildBook(book)

  while (book.bids.length > 0 && book.asks.length > 0) {
    const bestBid = book.bids[0]
    const bestAsk = book.asks[0]
    if (bestBid.price < bestAsk.price) break

    // 移除已成交的头部订单，避免对已成交订单重复匹配导致死循环
    while (bestBid.orders.length > 0 && bestBid.orders[0].status === 'filled') {
      bestBid.orders.shift()
    }
    while (bestAsk.orders.length > 0 && bestAsk.orders[0].status === 'filled') {
      bestAsk.orders.shift()
    }
    if (bestBid.orders.length === 0) {
      book.bids.shift()
      continue
    }
    if (bestAsk.orders.length === 0) {
      book.asks.shift()
      continue
    }

    // 主动方：后到的订单为主动方。简化：买价>=卖价时，买方主动
    const tradePrice = bestAsk.price
    const bidOrder = bestBid.orders[0]
    const askOrder = bestAsk.orders[0]
    const matchQty = Math.min(
      bidOrder.quantity - bidOrder.filled,
      askOrder.quantity - askOrder.filled,
    )

    bidOrder.filled += matchQty
    askOrder.filled += matchQty
    if (bidOrder.filled >= bidOrder.quantity) bidOrder.status = 'filled'
    else bidOrder.status = 'partial'
    if (askOrder.filled >= askOrder.quantity) askOrder.status = 'filled'
    else askOrder.status = 'partial'

    bestBid.quantity -= matchQty
    bestAsk.quantity -= matchQty

    trades.push({
      timestamp: Date.now(),
      price: tradePrice,
      quantity: matchQty,
      buyerId: bidOrder.accountId,
      sellerId: askOrder.accountId,
      direction: 'buy',
    })

    if (bestBid.quantity <= 0) book.bids.shift()
    if (bestAsk.quantity <= 0) book.asks.shift()
  }

  rebuildBook(book)
  return trades
}

// 获取买卖五档
export function getFiveLevels(
  book: OrderBook,
): { bids: PriceLevel[]; asks: PriceLevel[] } {
  return {
    bids: book.bids.slice(0, 5),
    asks: book.asks.slice(0, 5),
  }
}
