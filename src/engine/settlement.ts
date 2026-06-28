import type { Account, Trade, MarketMakerAccount, RetailAccount } from '@/types'
import { calcFee } from '@/utils/format'

// 买入结算：扣现金、增持股、更新成本、计佣金
export function settleBuy(account: Account, price: number, qty: number): void {
  const amount = price * qty
  const fee = calcFee(amount, 'buy')
  account.cash -= amount + fee
  // 移动加权平均成本
  const totalCost = account.cost * account.shares + price * qty
  account.shares += qty
  account.cost = account.shares > 0 ? totalCost / account.shares : 0
  // T+1：当日买入不可卖，availableShares 不增加
}

// 卖出结算：增现金、减持可卖股、计已实现盈亏、佣金+印花税
export function settleSell(account: Account, price: number, qty: number): void {
  const amount = price * qty
  const fee = calcFee(amount, 'sell')
  account.cash += amount - fee
  // 已实现盈亏 = (卖出价 - 成本) * 数量 - 手续费
  const realized = (price - account.cost) * qty - fee
  account.realizedPnl += realized
  account.shares -= qty
  account.availableShares -= qty
  if (account.shares <= 0) {
    account.shares = 0
    account.cost = 0
  }
}

// 根据成交更新所有相关账户
export function applyTrade(
  trade: Trade,
  accounts: Account[],
): void {
  const buyer = accounts.find((a) => a.id === trade.buyerId)
  const seller = accounts.find((a) => a.id === trade.sellerId)
  if (buyer) settleBuy(buyer, trade.price, trade.quantity)
  if (seller) settleSell(seller, trade.price, trade.quantity)
}

// 收盘解锁：T+1，当日买入次日可卖
export function endOfDayUnlock(accounts: Account[]): void {
  for (const a of accounts) {
    a.availableShares = a.shares
  }
}

// 计算账户浮动盈亏
export function calcFloatPnl(account: Account, currentPrice: number): number {
  return (currentPrice - account.cost) * account.shares
}

// 计算账户总资产
export function calcTotalAsset(account: Account, currentPrice: number): number {
  return account.cash + account.shares * currentPrice
}

// 计算账户收益率（相对初始总资产）
export function calcReturn(account: Account, currentPrice: number): number {
  const initialAsset = account.initialCash + account.initialShares * account.initialCost
  if (initialAsset <= 0) return 0
  const currentAsset = calcTotalAsset(account, currentPrice)
  return (currentAsset - initialAsset) / initialAsset
}

// 计算散户累计盈亏率（含已实现+浮动），用于离场判定
export function calcCumulativeReturn(
  account: Account,
  currentPrice: number,
): number {
  const initialAsset = account.initialCash + account.initialShares * account.initialCost
  if (initialAsset <= 0) return 0
  const currentAsset = calcTotalAsset(account, currentPrice)
  return (currentAsset - initialAsset) / initialAsset
}

// 散户离场判定
export function checkRetailsExit(
  retails: RetailAccount[],
  currentPrice: number,
): string[] {
  const events: string[] = []
  for (const r of retails) {
    if (r.exited) continue
    const ret = calcCumulativeReturn(r, currentPrice)
    if (ret <= r.exitThreshold) {
      r.exited = true
      // 离场时清仓卖出（按当前价）
      if (r.availableShares > 0) {
        settleSell(r, currentPrice, r.availableShares)
      }
      events.push(`${r.name} 累计亏损 ${(ret * 100).toFixed(1)}%，触发离场`)
    }
  }
  return events
}

// 庄家阶段动作记录
export function recordMakerAction(
  maker: MarketMakerAccount,
  action: string,
): void {
  maker.phaseActions.push(action)
}
