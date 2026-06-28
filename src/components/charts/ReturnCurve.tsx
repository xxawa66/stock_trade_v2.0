import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import type { DailyReport } from '@/types'

interface Props {
  reports: DailyReport[]
  height?: number
}

export default function ReturnCurve({ reports, height = 240 }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)

  useEffect(() => {
    if (!containerRef.current) return
    const chart = echarts.init(containerRef.current)
    chartRef.current = chart
    const resize = () => chart.resize()
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('resize', resize)
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    const days = reports.map((r) => `第${r.dayIndex + 1}日`)
    const player = reports.map((r) => +(r.playerReturn * 100).toFixed(2))
    const maker = reports.map((r) => +(r.makerReturn * 100).toFixed(2))
    const retail = reports.map((r) => +(r.retailReturn * 100).toFixed(2))

    chart.setOption({
      backgroundColor: 'transparent',
      grid: { left: 50, right: 20, top: 30, bottom: 30 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#141925',
        borderColor: '#252D40',
        textStyle: { color: '#F0F2F5' },
        valueFormatter: (v) => `${v}%`,
      },
      legend: {
        data: ['玩家', '庄家', '散户均值'],
        textStyle: { color: '#A8B0BD', fontSize: 11 },
        top: 0,
      },
      xAxis: {
        type: 'category',
        data: days,
        axisLine: { lineStyle: { color: '#252D40' } },
        axisLabel: { color: '#6B7280', fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        axisLine: { lineStyle: { color: '#252D40' } },
        axisLabel: {
          color: '#6B7280',
          fontSize: 10,
          fontFamily: 'JetBrains Mono',
          formatter: '{value}%',
        },
        splitLine: { lineStyle: { color: '#1C2333' } },
      },
      series: [
        {
          name: '玩家',
          type: 'line',
          data: player,
          smooth: true,
          showSymbol: false,
          lineStyle: { color: '#E8B547', width: 2 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(232,181,71,0.2)' },
              { offset: 1, color: 'rgba(232,181,71,0)' },
            ]),
          },
        },
        {
          name: '庄家',
          type: 'line',
          data: maker,
          smooth: true,
          showSymbol: false,
          lineStyle: { color: '#E5484D', width: 1.5 },
        },
        {
          name: '散户均值',
          type: 'line',
          data: retail,
          smooth: true,
          showSymbol: false,
          lineStyle: { color: '#27C49D', width: 1.5 },
        },
      ],
    })
  }, [reports])

  return <div ref={containerRef} style={{ width: '100%', height }} />
}
