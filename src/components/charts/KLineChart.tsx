import { useEffect, useRef } from 'react'
import { init, dispose } from 'klinecharts'
import type { DailyBar } from '@/types'

export interface ChartMarker {
  timestamp: number
  value: number
  text: string
  color: string
}

interface Props {
  bars: DailyBar[]
  markers?: ChartMarker[]
}

export default function KLineChart({ bars, markers = [] }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ReturnType<typeof init> | null>(null)

  useEffect(() => {
    if (!containerRef.current) return
    const chart = init(containerRef.current)
    chartRef.current = chart
    if (chart) {
      chart.createIndicator('VOL', false, { id: 'pane_vol' })
      chart.setStyles({
        grid: {
          horizontal: { color: '#1C2333' },
          vertical: { color: '#1C2333' },
        },
        candle: {
          bar: {
            upColor: '#E5484D',
            downColor: '#27C49D',
            upBorderColor: '#E5484D',
            downBorderColor: '#27C49D',
            upWickColor: '#E5484D',
            downWickColor: '#27C49D',
          },
        },
        crosshair: {
          horizontal: { line: { color: '#E8B547' } },
          vertical: { line: { color: '#E8B547' } },
        },
        yAxis: {
          axisLine: { color: '#252D40' },
          tickText: { color: '#6B7280' },
        },
        xAxis: {
          axisLine: { color: '#252D40' },
          tickText: { color: '#6B7280' },
        },
      })
    }
    return () => {
      if (containerRef.current) {
        dispose(containerRef.current)
      }
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    const data = bars.map((b) => ({
      timestamp: new Date(b.date).getTime(),
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
    }))
    chart.applyNewData(data)
  }, [bars])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    // 清除旧标注并重建
    chart.removeOverlay({ name: 'simpleAnnotation' })
    for (const m of markers) {
      chart.createOverlay({
        name: 'simpleAnnotation',
        points: [{ timestamp: m.timestamp, value: m.value }],
        extendData: m.text,
        styles: {
          point: { color: m.color },
          text: { color: m.color, size: 10 },
        },
      })
    }
  }, [markers])

  return <div ref={containerRef} className="w-full h-full" />
}
