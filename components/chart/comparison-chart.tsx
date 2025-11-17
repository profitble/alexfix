"use client";

import { memo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  ChartContainer as ChartContainerUtils,
  type ChartConfig,
} from '@/components/chart/utils';
import { Separator } from '@/components/shadcn/separator';
import { colors } from '@/lib/tokens';

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey: string;
    value: number;
    color: string;
    payload: Record<string, unknown>;
  }>;
  label?: string;
  config?: Record<string, { label: string; color: string }>;
  calculatePercentage?: (value: number, total: number) => number;
}

function CustomTooltip({ active, payload, label, config, calculatePercentage }: CustomTooltipProps) {
  if (!active || !payload || !payload.length) return null;

  const total = payload.reduce((sum, item) => sum + (Number(item.value) || 0), 0);

  return (
    <div className="min-w-[140px] max-w-[180px] -translate-y-5 rounded border border-border/10 bg-white/50 px-2.5 py-1.5 text-[10px] shadow-lg backdrop-blur-lg">
      <p className="flex items-center justify-between mb-1">
        <span className="font-medium text-gray-12 text-[10px] leading-tight">
          Performance
        </span>
        <span className="text-gray-11 text-[10px] leading-tight">
          {label}
        </span>
      </p>
      <Separator className="my-1" />
      <div className="space-y-0.5">
        {payload
          .filter(item => item.value !== undefined && item.value !== null)
          .map((item, idx) => {
            const dataKey = String(item.dataKey);
            const value = Number(item.value) || 0;
            const itemConfig = config?.[dataKey];
            const label = itemConfig?.label || dataKey;
            const color = itemConfig?.color || item.color || colors.chart.blue;
            const percentage = calculatePercentage ? calculatePercentage(value, total) : (total > 0 ? (value / total) * 100 : 0);

            return (
              <div key={idx} className="flex items-center space-x-1.5 min-w-0">
                <span
                  className="size-1.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: color }}
                  aria-hidden={true}
                />
                <div className="flex w-full justify-between items-center gap-1 min-w-0">
                  <span className="text-gray-12 text-[10px] leading-tight truncate">
                    {label}
                  </span>
                  <div className="flex items-center space-x-0.5 shrink-0">
                    <span className="font-medium text-gray-12 text-[10px] leading-tight whitespace-nowrap">
                      {value.toLocaleString()}
                    </span>
                    <span className="text-gray-11 text-[10px] leading-tight whitespace-nowrap">
                      ({percentage.toFixed(1)}%)
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}

interface WeekComparisonChartProps {
  data: Array<{
    day: string;
    thisWeek: number;
    lastWeek: number;
  }>;
  weekLabels: {
    currentWeek: string;
    previousWeek: string;
  };
  growthPercentage: number;
}

function WeekComparisonChartComponent({ data, weekLabels }: WeekComparisonChartProps) {
  return (
    <div className="w-full my-6">
      <ChartContainerUtils
        className="h-64 w-full"
        config={{
          thisWeek: {
            label: weekLabels.currentWeek,
            color: colors.chart.green,
          },
          lastWeek: {
            label: weekLabels.previousWeek,
            color: colors.chart.blueLight,
          },
        } satisfies ChartConfig}
      >
        <AreaChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 2 }}>
          <defs>
            <linearGradient id="fillThisWeek" x1="0" x2="0" y1="0" y2="1">
              <stop offset="5%" stopColor={colors.chart.green} stopOpacity={0.8} />
              <stop offset="95%" stopColor={colors.chart.green} stopOpacity={0.1} />
            </linearGradient>
            <linearGradient id="fillLastWeek" x1="0" x2="0" y1="0" y2="1">
              <stop offset="5%" stopColor={colors.chart.blueLight} stopOpacity={0.8} />
              <stop offset="95%" stopColor={colors.chart.blueLight} stopOpacity={0.1} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={colors.chart.grid} vertical={false} horizontal={false} />
          <XAxis
            dataKey="day"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            tick={{ fill: colors.chart.text, fontSize: 11 }}
          />
          <YAxis hide />
          <Tooltip
            content={
              <CustomTooltip
                config={{
                  thisWeek: {
                    label: 'This Week',
                    color: colors.chart.green,
                  },
                  lastWeek: {
                    label: 'Last Week',
                    color: colors.chart.blueLight,
                  },
                }}
                calculatePercentage={(value, total) => total > 0 ? (value / total) * 100 : 0}
              />
            }
            cursor={{ stroke: colors.chart.grid, strokeWidth: 1 }}
          />
          <Area
            dataKey="lastWeek"
            type="monotone"
            fill="url(#fillLastWeek)"
            stroke={colors.chart.blueLight}
            strokeWidth={2}
            dot={false}
            activeDot={false}
            name="Last Week"
          />
          <Area
            dataKey="thisWeek"
            type="monotone"
            fill="url(#fillThisWeek)"
            stroke={colors.chart.green}
            strokeWidth={2}
            dot={{ fill: colors.chart.green, r: 3 }}
            activeDot={{ r: 5, fill: colors.chart.green }}
            name="This Week"
          />
          <Legend
            wrapperStyle={{ paddingTop: '12px' }}
            iconType="line"
            iconSize={12}
            formatter={(value) => <span style={{ color: colors.chart.text, fontSize: '11px' }}>{value}</span>}
            align="center"
          />
        </AreaChart>
      </ChartContainerUtils>
    </div>
  );
}

export const WeekComparisonChart = memo(WeekComparisonChartComponent, (prevProps, nextProps) => {
  // Custom comparison function to prevent re-renders when props haven't actually changed
  return (
    prevProps.growthPercentage === nextProps.growthPercentage &&
    prevProps.weekLabels.currentWeek === nextProps.weekLabels.currentWeek &&
    prevProps.weekLabels.previousWeek === nextProps.weekLabels.previousWeek &&
    JSON.stringify(prevProps.data) === JSON.stringify(nextProps.data)
  );
});

