import { create } from 'zustand'
import type {
  GameState,
  GameConfig,
  Stock,
  MarketMakerAccount,
  RetailAccount,
  PlayerAccount,
  Personality,
  ViewMode,
  Speed,
} from '@/types'
import { DEFAULT_CONFIG } from '@/utils/constants'
import {
  PERSONALITY_DISTRIBUTION,
  PERSONALITY_PROFILE,
  RETAIL_CASH_MIN,
  RETAIL_CASH_MAX,
  RETAIL_HOLDING_RATIO,
  RETAIL_NAMES,
  SPEED_INTERVAL_MS,
} from '@/utils/constants'
import { generateHistoryKLines, initStock } from '@/engine/dataGenerator'
import { createOrderBook } from '@/engine/matcher'
import { enterPhase, makerTargetShares } from '@/engine/marketMaker'
import {
  startTradingDay,
  tick,
  closeTradingDay,
  isDayOver,
  placePlayerOrder,
  cancelPlayerOrder,
} from '@/engine/scheduler'

let timerId: ReturnType<typeof setTimeout> | null = null

interface StoreActions {
  // 配置阶段
  setConfig: (config: Partial<GameConfig>) => void
  initGame: () => void
  reset: () => void

  // 交易阶段
  startDay: () => void
  runTick: () => void
  togglePause: () => void
  setSpeed: (speed: Speed) => void
  placeOrder: (input: { side: 'buy' | 'sell'; price: number; quantity: number }) => { success: boolean; message: string }
  cancelOrder: (orderId: string) => boolean
  closeDay: () => void
  nextDay: () => void

  // 视角
  toggleView: () => void
  setView: (view: ViewMode) => void
}

type Store = {
  state: GameState
} & StoreActions

function createInitialState(): GameState {
  const stock: Stock = {
    code: '600888',
    name: '龙腾股份',
    totalShares: DEFAULT_CONFIG.totalShares,
    freeFloat: 0,
    prevClose: 10,
    currentPrice: 10,
    limitUp: 11,
    limitDown: 9,
  }
  return {
    stock,
    orderBook: createOrderBook(),
    player: createPlayer(DEFAULT_CONFIG.playerInitialCash),
    maker: createMaker(DEFAULT_CONFIG.totalShares, 10),
    retails: [],
    historyKLines: [],
    intradayBars: [],
    trades: [],
    playerActions: [],
    playerOrders: [],
    dailyReports: [],
    currentDay: 0,
    totalDays: DEFAULT_CONFIG.totalDays,
    currentTime: 0,
    speed: DEFAULT_CONFIG.speed,
    paused: true,
    view: 'trader',
    phase: 'config',
    config: { ...DEFAULT_CONFIG },
    marketRegime: 'down',
  }
}

function createPlayer(cash: number): PlayerAccount {
  return {
    id: 'player',
    type: 'player',
    cash,
    shares: 0,
    availableShares: 0,
    cost: 0,
    realizedPnl: 0,
    initialCash: cash,
    initialShares: 0,
    initialCost: 0,
  }
}

function createMaker(totalShares: number, prevClose: number): MarketMakerAccount {
  const shares = Math.floor(totalShares * 0.5)
  return {
    id: 'maker',
    type: 'maker',
    cash: 100000000,
    shares,
    availableShares: shares,
    cost: prevClose,
    realizedPnl: 0,
    initialCash: 100000000,
    initialShares: shares,
    initialCost: prevClose,
    phase: 'accumulate',
    targetShares: makerTargetShares(totalShares),
    targetPriceLow: prevClose * 0.92,
    targetPriceHigh: prevClose * 0.98,
    phaseStartDay: 0,
    phaseActions: [],
  }
}

function createRetails(
  count: number,
  totalShares: number,
  prevClose: number,
): RetailAccount[] {
  const totalRetailsShares = Math.floor(totalShares * RETAIL_HOLDING_RATIO)
  const perShares = Math.floor(totalRetailsShares / count)
  const retails: RetailAccount[] = []
  for (let i = 0; i < count; i++) {
    const personality = PERSONALITY_DISTRIBUTION[i % PERSONALITY_DISTRIBUTION.length]
    const cash = RETAIL_CASH_MIN + Math.random() * (RETAIL_CASH_MAX - RETAIL_CASH_MIN)
    retails.push({
      id: `retail_${i}`,
      type: 'retail',
      cash,
      shares: perShares,
      availableShares: perShares,
      cost: prevClose,
      realizedPnl: 0,
      initialCash: cash,
      initialShares: perShares,
      initialCost: prevClose,
      personality: personality as Personality,
      exitThreshold: PERSONALITY_PROFILE[personality as Personality].exitThreshold,
      exited: false,
      name: RETAIL_NAMES[i % RETAIL_NAMES.length],
    })
  }
  return retails
}

export const useGameStore = create<Store>((set, get) => ({
  state: createInitialState(),

  setConfig: (config) =>
    set((s) => ({
      state: {
        ...s.state,
        config: { ...s.state.config, ...config },
      },
    })),

  initGame: () => {
    const cfg = get().state.config
    // 生成历史K线
    const history = generateHistoryKLines(cfg.historyLength, 10)
    const prevClose = history[history.length - 1].close
    // 初始化股票
    const stock = initStock(prevClose, cfg)
    // 初始化账户
    const player = createPlayer(cfg.playerInitialCash)
    const maker = createMaker(cfg.totalShares, prevClose)
    const retails = createRetails(cfg.retailCount, cfg.totalShares, prevClose)
    // 庄家进入建仓阶段
    enterPhase(maker, 'accumulate', prevClose, 0, cfg.totalShares, history)

    const newState: GameState = {
      ...get().state,
      stock,
      player,
      maker,
      retails,
      historyKLines: history,
      intradayBars: [],
      trades: [],
      playerActions: [],
      playerOrders: [],
      dailyReports: [],
      currentDay: 0,
      totalDays: cfg.totalDays,
      currentTime: 0,
      speed: cfg.speed,
      paused: true,
      view: 'trader',
      phase: 'config',
      config: { ...cfg },
      marketRegime: 'down',
    }
    set({ state: newState })
  },

  reset: () => {
    if (timerId) {
      clearInterval(timerId)
      timerId = null
    }
    set({ state: createInitialState() })
  },

  startDay: () => {
    const s = get().state
    startTradingDay(s)
    s.phase = 'trading'
    set({ state: { ...s } })
    startTimer(get, set)
  },

  runTick: () => {
    const s = get().state
    if (s.phase !== 'trading' || s.paused) return
    tick(s)
    const dayEnded = isDayOver(s)
    if (dayEnded) {
      // 自动停止并进入复盘
      stopTimer()
      s.paused = true
      const report = closeTradingDay(s)
      s.phase = 'review'
      void report
    }
    // 引擎原地突变对象/数组，需新建引用让 React 感知变化
    set({
      state: {
        ...s,
        stock: { ...s.stock },
        player: { ...s.player },
        maker: { ...s.maker },
        retails: s.retails.map((r) => ({ ...r })),
        intradayBars: [...s.intradayBars],
        trades: [...s.trades],
        playerActions: [...s.playerActions],
        playerOrders: [...s.playerOrders],
        orderBook: {
          bids: [...s.orderBook.bids],
          asks: [...s.orderBook.asks],
        },
        ...(dayEnded
          ? {
              historyKLines: [...s.historyKLines],
              dailyReports: [...s.dailyReports],
            }
          : {}),
      },
    })
  },

  togglePause: () => {
    const s = get().state
    s.paused = !s.paused
    if (s.paused) {
      stopTimer()
    } else {
      startTimer(get, set)
    }
    set({ state: { ...s } })
  },

  setSpeed: (speed) => {
    const s = get().state
    s.speed = speed
    if (!s.paused && s.phase === 'trading') {
      stopTimer()
      startTimer(get, set)
    }
    set({ state: { ...s } })
  },

  placeOrder: (input) => {
    const s = get().state
    const result = placePlayerOrder(s, input)
    set({ state: { ...s } })
    return result
  },

  cancelOrder: (orderId) => {
    const s = get().state
    const ok = cancelPlayerOrder(s, orderId)
    set({ state: { ...s } })
    return ok
  },

  closeDay: () => {
    const s = get().state
    if (s.phase === 'trading') {
      stopTimer()
      s.paused = true
      closeTradingDay(s)
      s.phase = 'review'
    }
    set({ state: { ...s } })
  },

  nextDay: () => {
    const s = get().state
    if (s.currentDay >= s.totalDays) {
      s.phase = 'settlement'
      set({ state: { ...s } })
      return
    }
    // 重置当日数据并启动计时器
    startTradingDay(s)
    s.phase = 'trading'
    set({ state: { ...s } })
    startTimer(get, set)
  },

  toggleView: () => {
    const s = get().state
    s.view = s.view === 'trader' ? 'god' : 'trader'
    set({ state: { ...s } })
  },

  setView: (view) => {
    const s = get().state
    s.view = view
    set({ state: { ...s } })
  },
}))

function startTimer(
  get: () => Store,
  set: (partial: Partial<Store>) => void,
): void {
  stopTimer()
  const speed = get().state.speed
  const interval = SPEED_INTERVAL_MS[speed] || 1000
  // 自调度 setTimeout：每次 tick 完成后才调度下一次，避免回调堆积卡死主线程
  const schedule = () => {
    timerId = setTimeout(() => {
      get().runTick()
      const s = get().state
      if (s.phase === 'trading' && !s.paused) {
        schedule()
      } else {
        timerId = null
      }
    }, interval)
  }
  schedule()
}

function stopTimer(): void {
  if (timerId) {
    clearTimeout(timerId)
    timerId = null
  }
}
