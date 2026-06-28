// 股票
export interface Stock {
  code: string
  name: string
  totalShares: number
  freeFloat: number
  prevClose: number
  currentPrice: number
  limitUp: number
  limitDown: number
}

// 账户基类
export interface Account {
  id: string
  type: 'player' | 'maker' | 'retail'
  cash: number
  shares: number
  availableShares: number // T+1 可用
  cost: number // 持仓成本
  realizedPnl: number // 已实现盈亏
  initialCash: number // 初始资金，用于计算收益率
  initialShares: number // 初始持仓
  initialCost: number // 初始持仓成本
}

// 庄家阶段
export type MakerPhase = 'accumulate' | 'wash' | 'pullup' | 'distribute'

// 庄家账户
export interface MarketMakerAccount extends Account {
  phase: MakerPhase
  targetShares: number
  targetPriceLow: number
  targetPriceHigh: number
  phaseStartDay: number
  phaseActions: string[] // 当日典型动作记录
}

// 散户性格
export type Personality = 'chaser' | 'panicker' | 'follower' | 'rational' | 'stuck'

// 散户账户
export interface RetailAccount extends Account {
  personality: Personality
  exitThreshold: number // 离场阈值（负数，如 -0.2）
  exited: boolean
  name: string
}

// 玩家账户
export type PlayerAccount = Account

// 订单方向
export type OrderSide = 'buy' | 'sell'

// 订单状态
export type OrderStatus = 'pending' | 'partial' | 'filled' | 'cancelled'

// 订单
export interface Order {
  id: string
  accountId: string
  accountType: Account['type']
  side: OrderSide
  price: number
  quantity: number
  filled: number
  status: OrderStatus
  timestamp: number
}

// 订单簿价格档位
export interface PriceLevel {
  price: number
  quantity: number
  orders: Order[]
}

// 订单簿
export interface OrderBook {
  bids: PriceLevel[] // 买盘，按价格降序
  asks: PriceLevel[] // 卖盘，按价格升序
}

// 成交
export interface Trade {
  timestamp: number
  price: number
  quantity: number
  buyerId: string
  sellerId: string
  direction: OrderSide // 主动方
}

// 日K线
export interface DailyBar {
  date: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

// 分时数据
export interface MinuteBar {
  time: number // 当日分钟序号 0-239
  price: number
  volume: number // 该分钟成交量
  cumulativeVolume: number
}

// 玩家操作记录
export interface PlayerAction {
  timestamp: number
  type: 'buy' | 'sell' | 'cancel'
  price: number
  quantity: number
  result: string
  orderId: string
}

// 每日复盘报告
export interface DailyReport {
  date: string
  dayIndex: number
  playerReturn: number
  makerReturn: number
  retailReturn: number
  makerPhase: MakerPhase
  exitEvents: string[]
  playerActions: PlayerAction[]
  dailyBar: DailyBar
}

// 视角
export type ViewMode = 'trader' | 'god'

// 调速档位
export type Speed = 0.5 | 1 | 2 | 5 | 10

// 启动配置
export interface GameConfig {
  playerInitialCash: number
  totalDays: number
  totalShares: number
  makerHoldingRatio: number
  retailCount: number
  speed: Speed
  historyLength: number
}

// 市场周期
export type MarketRegime = 'up' | 'down'

// 全局状态
export interface GameState {
  stock: Stock
  orderBook: OrderBook
  player: PlayerAccount
  maker: MarketMakerAccount
  retails: RetailAccount[]
  historyKLines: DailyBar[]
  intradayBars: MinuteBar[]
  trades: Trade[]
  playerActions: PlayerAction[]
  playerOrders: Order[] // 玩家当前挂单
  dailyReports: DailyReport[]
  currentDay: number
  totalDays: number
  currentTime: number // 当日分钟数 0-240
  speed: Speed
  paused: boolean
  view: ViewMode
  phase: 'config' | 'trading' | 'review' | 'settlement'
  config: GameConfig
  marketRegime: MarketRegime // 市场周期：上涨/下跌
}
