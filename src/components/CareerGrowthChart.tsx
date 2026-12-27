'use client';

import React, { useEffect, useRef } from 'react';
import type { SeasonRecord } from '@/engine/types';

interface CareerGrowthChartProps {
  history: SeasonRecord[];
  playerName: string;
  rivalName?: string;
  height?: number;
}

/**
 * Apache ECharts interactive Career Trajectory Chart:
 * Visualizes My OVR vs. Living Rival OVR + Market Value progression across seasons.
 */
export function CareerGrowthChart({
  history,
  playerName,
  rivalName = '라이벌',
  height = 230,
}: CareerGrowthChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || history.length === 0) return;

    let disposed = false;
    let resizeObs: ResizeObserver | undefined;
    let instance: { dispose: () => void; resize: () => void } | undefined;

    (async () => {
      const echarts = await import('echarts');
      if (disposed || !el) return;

      const chart = echarts.init(el);
      instance = chart;

      const ages = history.map((h) => `${h.age}세`);
      const myOvr = history.map((h) => h.ovrEnd);
      const rivalOvr = history.map((h) => h.rivalOvr ?? null);
      const values = history.map((h) => h.marketValue ?? 0);
      const hasRival = rivalOvr.some((v) => v !== null);
      const hasValue = values.some((v) => v > 0);

      chart.setOption({
        animationDuration: 650,
        grid: { top: 34, right: hasValue ? 42 : 16, bottom: 26, left: 36 },
        tooltip: {
          trigger: 'axis',
          backgroundColor: '#191f28',
          borderWidth: 0,
          textStyle: { color: '#ffffff', fontSize: 12 },
        },
        legend: {
          top: 2,
          left: 0,
          itemWidth: 12,
          itemHeight: 8,
          textStyle: { color: '#4e5968', fontSize: 12, fontWeight: 600 },
        },
        xAxis: {
          type: 'category',
          data: ages,
          axisLine: { lineStyle: { color: '#e5e8eb' } },
          axisLabel: { color: '#6b7684', fontSize: 11 },
        },
        yAxis: [
          {
            type: 'value',
            min: (v: { min: number }) => Math.max(35, Math.floor((v.min - 4) / 5) * 5),
            max: (v: { max: number }) => Math.min(99, Math.ceil((v.max + 4) / 5) * 5),
            splitLine: { lineStyle: { color: '#f2f4f6' } },
            axisLabel: { color: '#6b7684', fontSize: 11 },
          },
          ...(hasValue
            ? [
                {
                  type: 'value',
                  splitLine: { show: false },
                  axisLabel: {
                    color: '#8b95a1',
                    fontSize: 10,
                    formatter: '{value}억',
                  },
                },
              ]
            : []),
        ],
        series: [
          {
            name: `${playerName} OVR`,
            type: 'line',
            smooth: true,
            symbol: 'circle',
            symbolSize: 7,
            data: myOvr,
            lineStyle: { width: 3, color: '#3182f6' },
            itemStyle: { color: '#3182f6' },
            areaStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(49,130,246,0.22)' },
                  { offset: 1, color: 'rgba(49,130,246,0.01)' },
                ],
              },
            },
          },
          ...(hasRival
            ? [
                {
                  name: `${rivalName} OVR`,
                  type: 'line',
                  smooth: true,
                  symbol: 'diamond',
                  symbolSize: 6,
                  data: rivalOvr,
                  lineStyle: { width: 2, type: 'dashed', color: '#e11d48' },
                  itemStyle: { color: '#e11d48' },
                },
              ]
            : []),
          ...(hasValue
            ? [
                {
                  name: '몸값(억)',
                  type: 'bar',
                  yAxisIndex: 1,
                  barMaxWidth: 16,
                  data: values,
                  itemStyle: { color: 'rgba(49,130,246,0.16)', borderRadius: [4, 4, 0, 0] },
                },
              ]
            : []),
        ],
      });

      resizeObs = new ResizeObserver(() => chart.resize());
      resizeObs.observe(el);
    })();

    return () => {
      disposed = true;
      resizeObs?.disconnect();
      instance?.dispose();
    };
  }, [history, playerName, rivalName]);

  if (history.length === 0) return null;

  return (
    <div className="chart-shell">
      <div className="section-kicker" style={{ marginBottom: 4 }}>
        커리어 성장 곡선 · {playerName} vs {rivalName}
      </div>
      <div ref={containerRef} style={{ width: '100%', height }} />
    </div>
  );
}
