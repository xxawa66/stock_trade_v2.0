import type { GameConfig, Personality } from '@/types'

export const DEFAULT_CONFIG: GameConfig = {
  playerInitialCash: 100000,
  totalDays: 30,
  totalShares: 10000000,
  makerHoldingRatio: 0.5,
  retailCount: 10,
  speed: 1,
  historyLength: 60,
}

// 散户初始持仓比例（合计占总股本 5%）
export const RETAIL_HOLDING_RATIO = 0.05

// 散户性格分布
export const PERSONALITY_DISTRIBUTION: Personality[] = [
  'chaser',
  'chaser',
  'chaser',
  'panicker',
  'panicker',
  'follower',
  'follower',
  'rational',
  'rational',
  'stuck',
]

// 性格中文名与离场阈值
export const PERSONALITY_PROFILE: Record<
  Personality,
  { name: string; exitThreshold: number; desc: string }
> = {
  chaser: { name: '追涨型', exitThreshold: -0.2, desc: '价格连涨时积极买入，越涨越买' },
  panicker: { name: '杀跌型', exitThreshold: -0.3, desc: '价格下跌时恐慌抛售，跌越深卖越急' },
  follower: { name: '跟风型', exitThreshold: -0.25, desc: '看到成交放量就跟进，羊群效应' },
  rational: { name: '理智型', exitThreshold: -0.4, desc: '均值回复，低位买高位卖，最难被收割' },
  stuck: { name: '被套型', exitThreshold: -0.5, desc: '亏损死扛，微盈就跑（处置效应）' },
}

// 散户初始资金随机范围
export const RETAIL_CASH_MIN = 50000
export const RETAIL_CASH_MAX = 200000

// 散户姓名池
export const RETAIL_NAMES = [
  '老张',
  '老李',
  '老王',
  '小赵',
  '小钱',
  '小孙',
  '阿周',
  '阿吴',
  '阿郑',
  '阿冯',
]

// A股交易规则
export const PRICE_LIMIT_RATIO = 0.1 // ±10% 涨跌停
export const LOT_SIZE = 100 // 100 股为一手
export const COMMISSION_RATE = 0.00025 // 佣金万分之2.5
export const COMMISSION_MIN = 5 // 单笔佣金最低5元
export const STAMP_TAX_RATE = 0.001 // 印花税千分之1（卖出）

// 交易时段（分钟）
export const MARKET_OPEN_AM = 9 * 60 + 30 // 9:30
export const MARKET_CLOSE_AM = 11 * 60 + 30 // 11:30
export const MARKET_OPEN_PM = 13 * 60 // 13:00
export const MARKET_CLOSE_PM = 15 * 60 // 15:00
export const TRADING_MINUTES = 240 // 全天 4 小时

// 时间倍速映射：1× = 真实1秒推进1分钟模拟时间
export const SPEED_INTERVAL_MS: Record<number, number> = {
  0.5: 2000,
  1: 1000,
  2: 500,
  5: 200,
  10: 100,
}

// 庄家阶段目标
export const MAKER_TARGETS = {
  accumulateTargetRatio: 0.6, // 建仓目标持仓 60%
  distributeSafeRatio: 0.3, // 出货安全线 30%
  pullupMinGain: 0.3, // 拉升最小涨幅 30%
  pullupMaxGain: 0.5, // 拉升最大涨幅 50%
}

// 庄家阶段中文名
export const PHASE_LABELS: Record<string, string> = {
  accumulate: '建仓',
  wash: '洗盘',
  pullup: '拉升',
  distribute: '出货',
}

// 散户决策参数
export const RETAIL_DECISION = {
  activeCount: 3, // 每 tick 活跃散户数
  threshold: 0.4, // 意愿阈值
}

// 庄家决策参数
export const MAKER_DECISION = {
  ordersPerTick: 3, // 每 tick 最多挂单数（主动单+被动单）
  cancelProb: 0.15, // 撤单概率
  maxOrderRatio: 0.12, // 单笔订单不超过对手方流动性的 12%，避免吃穿订单簿
  protectThreshold: -0.02, // 日内跌幅超过 2% 时庄家护盘
  distributeThreshold: 0.03, // 日内涨幅超过 3% 时庄家加速出货
}

// 封板阈值：价格距涨跌停 0.1% 以内视为封板
export const LIMIT_LOCK_THRESHOLD = 0.001

// 收益率排名前 N 为胜
export const WIN_RANK = 3

// 价格精度（2位小数）
export const PRICE_PRECISION = 2
