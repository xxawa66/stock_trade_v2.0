import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import type { MinuteBar, PlayerAction } from '@/types'
import { formatTime, tickToTime } from '@/utils/format'

// 节流间隔：高频档下图表最多 ~6fps 刷新，避免 setOption 过频卡顿
const THROTTLE_MS = 160

interface Props {
  bars: MinuteBar[]
  prevClose: number
  playerActions?: PlayerAction[]
  limitUp: number
  limitDown: number
}

export default function TimeChart({ bars, prevClose, playerActions = [], limitUp, limitDown }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const lastUpdateRef = useRef(0)
  const pendingRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 初始化 / 销毁图表实例
  useEffect(() => {
    if (!containerRef.current) return
    const chart = echarts.init(containerRef.current, undefined, { renderer: 'canvas' })
    chartRef.current = chart
    const resize = () => chart.resize()
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('resize', resize)
      if (pendingRef.current) clearTimeout(pendingRef.current)
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  // 数据更新（带节流：确保最终状态一定被渲染）
  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return

    const draw = () => {
      lastUpdateRef.current = Date.now()

      const times = bars.map((b) => formatTime(tickToTime(b.time)))
      const prices = bars.map((b) => b.price)
      const volumes = bars.map((b) => b.volume)

      // VWAP 均价线
      let cumPV = 0
      let cumV = 0
      const vwap = bars.map((b) => {
        cumPV += b.price * b.volume
        cumV += b.volume
        return cumV > 0 ? cumPV / cumV : b.price
      })

      // 玩家买卖点
      const buyMarks = playerActions
        .filter((a) => a.type === 'buy' && a.result.includes('成交'))
        .map((a) => ({
          coord: [formatTime(tickToTime(Math.floor(a.timestamp / 1000000) % 240)), a.price],
          itemStyle: { color: '#E5484D' },
          symbol: 'triangle',
          symbolSize: 10,
        }))
      const sellMarks = playerActions
        .filter((a) => a.type === 'sell' && a.result.includes('成交'))
        .map((a) => ({
          coord: [formatTime(tickToTime(Math.floor(a.timestamp / 1000000) % 240)), a.price],
          itemStyle: { color: '#27C49D' },
          symbol: 'pin',
          symbolSize: 10,
        }))

      chart.setOption({
        backgroundColor: 'transparent',
        grid: [
          { left: 50, right: 50, top: 20, height: '62%' },
          { left: 50, right: 50, top: '78%', height: '18%' },
        ],
        tooltip: {
          trigger: 'axis',
          backgroundColor: '#141925',
          borderColor: '#252D40',
          textStyle: { color: '#F0F2F5', fontFamily: 'JetBrains Mono' },
        },
        xAxis: [
          {
            type: 'category',
            data: times,
            boundaryGap: false,
            axisLine: { lineStyle: { color: '#252D40' } },
            axisLabel: { color: '#6B7280', fontSize: 10 },
            gridIndex: 0,
          },
          {
            type: 'category',
            data: times,
            gridIndex: 1,
            show: false,
          },
        ],
        yAxis: [
          {
            type: 'value',
            min: limitDown,
            max: limitUp,
            scale: true,
            axisLine: { lineStyle: { color: '#252D40' } },
            axisLabel: { color: '#6B7280', fontSize: 10, fontFamily: 'JetBrains Mono' },
            splitLine: { lineStyle: { color: '#1C2333' } },
            gridIndex: 0,
          },
          {
            type: 'value',
            gridIndex: 1,
            splitNumber: 2,
            axisLabel: { show: false },
            splitLine: { show: false },
          },
        ],
        series: [
          {
            name: '价格',
            type: 'line',
            data: prices,
            showSymbol: false,
            lineStyle: { color: '#E8B547', width: 1.5 },
            areaStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: 'rgba(232,181,71,0.15)' },
                { offset: 1, color: 'rgba(232,181,71,0)' },
              ]),
            },
            markLine: {
              silent: true,
              symbol: 'none',
              lineStyle: { color: '#6B7280', type: 'dashed', width: 1 },
              data: [{ yAxis: prevClose, label: { color: '#6B7280', fontSize: 10 } }],
            },
            markPoint: {
              data: [...buyMarks, ...sellMarks],
            },
          },
          {
            name: 'VWAP',
            type: 'line',
            data: vwap,
            showSymbol: false,
            lineStyle: { color: '#F5CC6B', width: 1, type: 'dashed' },
          },
          {
            name: '成交量',
            type: 'bar',
            data: volumes.map((v, i) => ({
              value: v,
              itemStyle: { color: prices[i] >= (i > 0 ? prices[i - 1] : prevClose) ? '#7A2629' : '#1A6B58' },
            })),
            xAxisIndex: 1,
            yAxisIndex: 1,
          },
        ],
      })
    }

    const elapsed = Date.now() - lastUpdateRef.current
    if (elapsed < THROTTLE_MS) {
      // 节流：替换待执行的延迟更新，确保最新数据最终被渲染
      if (pendingRef.current) clearTimeout(pendingRef.current)
      pendingRef.current = setTimeout(draw, THROTTLE_MS - elapsed)
    } else {
      draw()
    }
  }, [bars, prevClose, playerActions, limitUp, limitDown])

  return <div ref={containerRef} className="w-full h-full" />
}
