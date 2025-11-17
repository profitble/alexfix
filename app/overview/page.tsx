"use client";

import React, { useMemo, useState, useEffect, useCallback } from 'react'
import { Card, Text } from 'frosted-ui'
import { TrendingUp, ExternalLink, ScrollText, ArrowDownToLine } from 'lucide-react'
import { FaInstagram, FaTiktok } from 'react-icons/fa'
import Image from 'next/image'
import { colors } from '@/lib/tokens'
import { useCreators } from '@/hooks/useCreators'
import { loadCreatorsFromSupabase } from '@/lib/supabase'
import { filterVideosByDateRange, calculatePayout } from '@/lib/calc'
import { constants } from '@/lib/tokens'
import { toast } from 'sonner'
import { createErrorHandler } from '@/lib/error-handler'
import { getMonthlyRanges, calculateWeekStats, generateReportCSV, type WeekRange } from '@/lib/overview-history'
import type { Creator } from '@/lib/types'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import {
  ChartContainer as ChartContainerUtils,
  type ChartConfig,
} from '@/components/chart/utils'
import { Separator } from '@/components/shadcn/separator'

const fmt = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 })
const fmtCurrency = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

const classNames = (...xs: Array<string | false | null | undefined>) => xs.filter(Boolean).join(' ')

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
          {config?.baseline ? 'Posts' : 'Performance'}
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

function OverviewSection() {
  const creatorsHook = useCreators();
  const errorHandler = useMemo(() => createErrorHandler({ component: 'Overview' }), []);
  const { visibleCreators, setLoading, addCreators } = creatorsHook;

  useEffect(() => {
    const loadCreators = async () => {
      try {
        setLoading(true);
        const loadedCreators = await loadCreatorsFromSupabase();
        addCreators(loadedCreators);
      } catch (error) {
        errorHandler.handle(error);
        toast('Failed to load creators from database');
      } finally {
        setLoading(false);
      }
    };
    loadCreators();
  }, [addCreators, errorHandler, setLoading]);

  const overviewStats = useMemo(() => {
    let totalViews = 0;
    let totalSpend = 0;
    
    visibleCreators.forEach(creator => {
      if (!creator.videos || creator.videos.length === 0) return;
      const filteredVideos = filterVideosByDateRange(creator.videos, 'this-week');
      const filteredViews = filteredVideos.reduce((sum, video) => sum + (video.views || 0), 0);
      totalViews += filteredViews;
      totalSpend += calculatePayout(filteredViews);
    });
    
    const totalCreators = visibleCreators.length;
    const activeCreators = visibleCreators.filter(creator => creator.status === 'active').length;
    const complianceRate = totalCreators > 0 ? (activeCreators / totalCreators) * 100 : 0;
    
    return {
      totalViews,
      totalSpend,
      complianceRate,
    };
  }, [visibleCreators]);

  const { weekLabels, interactiveChartData, growthPercentage } = useMemo(() => {
    // Use UTC dates to avoid DST issues
    const now = new Date();
    const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
    
    // Use yesterday as the last complete day to avoid showing incomplete data for today
    const yesterdayUTC = new Date(todayUTC);
    yesterdayUTC.setUTCDate(todayUTC.getUTCDate() - 1);
    
    // Current period: Last 7 full days ending yesterday (e.g., if yesterday is Nov 14, period is Nov 8-14)
    const currentPeriodEnd = new Date(yesterdayUTC);
    const currentPeriodStart = new Date(yesterdayUTC);
    currentPeriodStart.setUTCDate(yesterdayUTC.getUTCDate() - 6); // 7 days total (0-6 = 7 days)
    
    // Previous period: The 7 days immediately before current period
    const previousPeriodEnd = new Date(currentPeriodStart);
    const previousPeriodStart = new Date(currentPeriodStart);
    previousPeriodStart.setUTCDate(currentPeriodStart.getUTCDate() - 7);
    
    // Fixed Mon-Sun labels for consistent x-axis
    const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    
    // Format period labels
    const formatPeriodLabel = (start: Date, end: Date): string => {
      const startMonth = start.getUTCMonth() + 1;
      const startDay = start.getUTCDate();
      const endMonth = end.getUTCMonth() + 1;
      const endDay = end.getUTCDate();
      return `${startMonth}/${startDay} - ${endMonth}/${endDay}`;
    };
    
    const weekLabels = {
      currentWeek: formatPeriodLabel(currentPeriodStart, currentPeriodEnd),
      previousWeek: formatPeriodLabel(previousPeriodStart, previousPeriodEnd),
    };
    
    const currentWeekDays: number[] = [0, 0, 0, 0, 0, 0, 0];
    const previousWeekDays: number[] = [0, 0, 0, 0, 0, 0, 0];
    
    const oneDayMs = 24 * 60 * 60 * 1000;
    
    visibleCreators.forEach(creator => {
      if (!creator.videos || creator.videos.length === 0) return;
      
      creator.videos.forEach(video => {
        const timestamp = video.createTime || video.timestamp;
        if (!timestamp) return;
        
        // Convert to UTC date at midnight
        const videoDate = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
        const videoUTC = new Date(Date.UTC(
          videoDate.getUTCFullYear(),
          videoDate.getUTCMonth(),
          videoDate.getUTCDate(),
          0, 0, 0, 0
        ));
        
        const views = video.views || 0;
        
        // Map videos to current period (inclusive of start and end)
        if (videoUTC >= currentPeriodStart && videoUTC <= currentPeriodEnd) {
          const dayIndex = Math.floor((videoUTC.getTime() - currentPeriodStart.getTime()) / oneDayMs);
          if (dayIndex >= 0 && dayIndex < 7) {
            currentWeekDays[dayIndex] += views;
          }
        } 
        // Map videos to previous period (inclusive of start, exclusive of end)
        else if (videoUTC >= previousPeriodStart && videoUTC < currentPeriodStart) {
          const dayIndex = Math.floor((videoUTC.getTime() - previousPeriodStart.getTime()) / oneDayMs);
          if (dayIndex >= 0 && dayIndex < 7) {
            previousWeekDays[dayIndex] += views;
          }
        }
      });
    });
    
    const totalCurrentWeek = currentWeekDays.reduce((sum, views) => sum + views, 0);
    const totalPreviousWeek = previousWeekDays.reduce((sum, views) => sum + views, 0);
    const growthPercentage = totalPreviousWeek > 0 
      ? ((totalCurrentWeek - totalPreviousWeek) / totalPreviousWeek) * 100 
      : 0;
    
    // Determine which day of the week yesterday was (0 = Sunday, 6 = Saturday)
    const yesterdayDayOfWeek = yesterdayUTC.getUTCDay();
    
    // Map Sunday=0 to index 6, Monday=1 to index 0, etc.
    const lastValidIndex = yesterdayDayOfWeek === 0 ? 6 : yesterdayDayOfWeek - 1;
    
    return {
      weekLabels,
      interactiveChartData: dayLabels.map((day, index) => ({
        day,
        // Only include data up to yesterday's day of week, use undefined for future days
        // This prevents Recharts from drawing line segments through empty days
        previousWeek: index <= lastValidIndex ? previousWeekDays[index] : undefined,
        currentWeek: index <= lastValidIndex ? currentWeekDays[index] : undefined,
      })),
      growthPercentage,
    };
  }, [visibleCreators]);

  const topPosts = useMemo(() => {
    const allPosts: Array<{ 
      platform: 'IG' | 'TT'; 
      handle: string; 
      views: number; 
      url?: string; 
      creatorName: string;
      profilePictureUrl?: string;
      thumbnailUrl?: string;
      caption?: string;
      videoTimestamp?: number;
    }> = [];
    
    visibleCreators.forEach(creator => {
      if (!creator.videos || creator.videos.length === 0) return;
      const filteredVideos = filterVideosByDateRange(creator.videos, 'this-week');
      
      const extractHandle = (url: string): string => {
        try {
          if (url.includes('instagram.com/')) {
            const match = url.match(/instagram\.com\/([^/?]+)/);
            return match ? match[1] : creator.name;
          }
          if (url.includes('tiktok.com/')) {
            const match = url.match(/tiktok\.com\/@?([^/?]+)/);
            return match ? match[1] : creator.name;
          }
          return creator.name;
        } catch {
          return creator.name;
        }
      };
      
      filteredVideos.forEach((video) => {
        const views = video.views || 0;
        if (views === 0) return;
        
        const isTikTok = video.createTime !== undefined && video.createTime !== null;
        const platform = isTikTok ? 'TT' : 'IG';
        
        const profileUrl = isTikTok ? creator.tiktokUrl : creator.instagramUrl;
        const handle = profileUrl ? extractHandle(profileUrl) : creator.name;
        
        let videoUrl = profileUrl || undefined;
        
        if (isTikTok && video.videoId && creator.tiktokUrl) {
          videoUrl = `https://www.tiktok.com/@${handle}/video/${video.videoId}`;
        } else if (!isTikTok && video.shortcode && creator.instagramUrl) {
          videoUrl = `https://www.instagram.com/p/${video.shortcode}/`;
        } else if (profileUrl) {
          videoUrl = profileUrl;
        }
        
        allPosts.push({ 
          platform, 
          handle, 
          views, 
          url: videoUrl,
          creatorName: creator.name,
          profilePictureUrl: creator.profilePictureUrl,
          thumbnailUrl: video.thumbnailUrl,
          caption: video.caption,
          videoTimestamp: video.createTime || video.timestamp
        });
      });
    });
    
    const sortedPosts = allPosts
      .sort((a, b) => b.views - a.views)
      .slice(0, 3);
    
    return sortedPosts;
  }, [visibleCreators]);

  const getNextRefreshTime = useCallback(() => {
    const now = new Date();
    const nextRefresh = new Date(now);
    
    nextRefresh.setUTCDate(nextRefresh.getUTCDate() + 1);
    nextRefresh.setUTCHours(0, 0, 0, 0);
    
    return nextRefresh;
  }, []);

  const [timeUntilRefresh, setTimeUntilRefresh] = useState<{ hours: number; minutes: number; localTime: string }>(() => {
    const nextRefresh = getNextRefreshTime();
    const msUntilRefresh = nextRefresh.getTime() - Date.now();
    const hours = Math.floor(msUntilRefresh / (1000 * 60 * 60));
    const minutes = Math.floor((msUntilRefresh % (1000 * 60 * 60)) / (1000 * 60));
    const localTime = nextRefresh.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true,
      timeZoneName: 'short'
    });
    return { hours, minutes, localTime };
  });

  useEffect(() => {
    const updateCountdown = () => {
      const nextRefresh = getNextRefreshTime();
      const msUntilRefresh = nextRefresh.getTime() - Date.now();
      const hours = Math.floor(msUntilRefresh / (1000 * 60 * 60));
      const minutes = Math.floor((msUntilRefresh % (1000 * 60 * 60)) / (1000 * 60));
      const localTime = nextRefresh.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true,
        timeZoneName: 'short'
      });
      setTimeUntilRefresh({ hours, minutes, localTime });
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 60000);

    return () => clearInterval(interval);
  }, [getNextRefreshTime]);

  const filteredChartData = useMemo(() => {
    return interactiveChartData;
  }, [interactiveChartData])

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex flex-col gap-1">
            <Text size="4" weight="bold" className="text-gray-12">
              Overview
            </Text>
            <Text size="1" className="text-gray-11">
              Next refresh in {timeUntilRefresh.hours}h {timeUntilRefresh.minutes}m ({timeUntilRefresh.localTime})
            </Text>
          </div>
        </div>

        <Card variant="classic" className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm mb-6 [&>*]:p-0">
          <div className="border-b border-border p-5">
            <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <Text size="3" weight="bold" className="text-gray-12">
                Campaign Performance
              </Text>
              <Text size="2" className="text-gray-11">
                Average view growth (current vs previous week)
              </Text>
              </div>
              <div className="flex items-center gap-2">
                <span 
                  className="text-lg font-bold"
                  style={{ 
                    color: growthPercentage >= 0 ? colors.brand.green : colors.brand.red 
                  }}
                >
                  {growthPercentage >= 0 ? '+' : ''}{growthPercentage.toFixed(1)}%
                </span>
                <Text size="2" className="text-gray-11">
                  vs previous week
                </Text>
              </div>
            </div>
          </div>
          <div className="p-6">
            <ChartContainerUtils
              className="h-64 w-full"
              config={{
                currentWeek: {
                  label: weekLabels.currentWeek,
                  color: colors.chart.green,
                },
                previousWeek: {
                  label: weekLabels.previousWeek,
                  color: colors.chart.blueLight,
                },
              } satisfies ChartConfig}
            >
              <AreaChart data={filteredChartData} margin={{ top: 2, right: 0, left: 0, bottom: 2 }}>
                <defs>
                  <linearGradient id="fillCurrentWeek" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor={colors.chart.green} stopOpacity={0.8} />
                    <stop offset="95%" stopColor={colors.chart.green} stopOpacity={0.1} />
                  </linearGradient>
                  <linearGradient id="fillPreviousWeek" x1="0" x2="0" y1="0" y2="1">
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
                        currentWeek: {
                          label: 'This Week',
                          color: colors.chart.green,
                        },
                        previousWeek: {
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
                  dataKey="previousWeek"
                  type="monotone"
                  fill="url(#fillPreviousWeek)"
                  stroke={colors.chart.blueLight}
                  strokeWidth={2}
                  dot={false}
                  activeDot={false}
                  name="Last Week"
                />
                <Area
                  dataKey="currentWeek"
                  type="monotone"
                  fill="url(#fillCurrentWeek)"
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
        </Card>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          <StatsCard 
            label="Total Views" 
            value={overviewStats.totalViews} 
            color="blue"
          />
          <StatsCard 
            label="Total Spend" 
            value={fmtCurrency.format(overviewStats.totalSpend)} 
            color="green"
          />
          <StatsCard 
            label="Creator Compliance Rate" 
            value={`${overviewStats.complianceRate.toFixed(1)}%`} 
            color="purple"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="overflow-hidden rounded-2xl border border-border bg-surface shadow-md [&>*]:p-0 h-full">
            <div className="p-3 border-b border-border">
              <Text size="2" weight="bold" className="text-gray-12">
                Top 3 Videos
              </Text>
            </div>
            <div className="p-3">
              {topPosts.length > 0 ? (
                <div className="space-y-0">
                  {topPosts.map((post, index) => {
                    const getThumbnailUrl = (thumbnailUrl?: string) => {
                      if (!thumbnailUrl) return undefined;
                      const isInstagramImage = thumbnailUrl.includes('instagram') || thumbnailUrl.includes('fbcdn.net');
                      return isInstagramImage 
                        ? `/api/image-proxy?url=${encodeURIComponent(thumbnailUrl)}`
                        : thumbnailUrl;
                    };

                    return (
                    <a
                      key={`${post.creatorName}-${index}-${post.views}`}
                      href={post.url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 p-2 hover:bg-gray-50 transition-colors group border-b border-border last:border-b-0"
                    >
                      <div className="relative w-12 h-12 rounded-lg bg-gray-100 flex-shrink-0 overflow-hidden">
                        {post.thumbnailUrl ? (
                          <Image
                            src={getThumbnailUrl(post.thumbnailUrl) || ''}
                            alt={post.caption || post.handle}
                            width={48}
                            height={48}
                            className="w-full h-full object-cover"
                            unoptimized
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-gray-200 to-gray-300 flex items-center justify-center">
                            <span className="text-gray-500 text-xs font-medium">
                              {post.handle.charAt(0).toUpperCase()}
                            </span>
                          </div>
                        )}
                        <div className="absolute bottom-0.5 left-0.5 bg-black/60 rounded p-0.5">
                          {post.platform === 'TT' ? (
                            <FaTiktok className="h-2 w-2 text-white" />
                          ) : (
                            <FaInstagram className="h-2 w-2 text-white" />
                          )}
                        </div>
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-gray-12 line-clamp-2 mb-0.5">
                          {post.caption 
                            ? (post.caption.length > 30 ? post.caption.substring(0, 30) + '...' : post.caption)
                            : `${post.creatorName} - ${post.handle}`
                          }
                        </p>
                        <div className="flex items-center gap-1.5">
                          {post.profilePictureUrl ? (
                            <Image
                              src={post.profilePictureUrl}
                              alt={post.handle}
                              width={12}
                              height={12}
                              className="w-3 h-3 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-3 h-3 rounded-full bg-gray-300 flex items-center justify-center">
                              <span className="text-[6px] text-gray-600 font-medium">
                                {post.handle.charAt(0).toUpperCase()}
                              </span>
                            </div>
                          )}
                          <span className="text-[10px] text-gray-11 truncate">
                            {post.handle}
                          </span>
                        </div>
                      </div>
                      
                      <div className="flex-shrink-0 text-right">
                        <p className="text-xs font-semibold text-gray-12">
                          {fmt.format(post.views)}
                        </p>
                      </div>
                      
                      <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <ExternalLink className="h-3 w-3 text-gray-11" />
                      </div>
                    </a>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-4">
                  <Text size="1" className="text-gray-11">No videos found</Text>
                </div>
              )}
            </div>
          </Card>

          <HistorySection creators={visibleCreators} />
        </div>
      </div>
    </div>
  )
}

function HistorySection({ creators }: { creators: Creator[] }) {
  const monthlyRanges = useMemo(() => getMonthlyRanges(), []);
  
  const historyData = useMemo(() => {
    return monthlyRanges.map((range) => {
      if (range.isPlaceholder) {
        return {
          range,
          stats: null,
        };
      }
      return {
        range,
        stats: calculateWeekStats(creators, range.start, range.end),
      };
    });
  }, [monthlyRanges, creators]);

  const handleDownload = useCallback((range: WeekRange, stats: ReturnType<typeof calculateWeekStats>) => {
    try {
      const csv = generateReportCSV(stats, range.start, range.end);
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      
      // Format filename: performance-report-YYYY-MM-DD-to-YYYY-MM-DD.csv
      const formatDateForFilename = (date: Date): string => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };
      
      a.download = `performance-report-${formatDateForFilename(range.start)}-to-${formatDateForFilename(range.end)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success('Report downloaded', { icon: null });
    } catch (error) {
      console.error('Failed to download report:', error);
      toast.error('Failed to download report', { icon: null });
    }
  }, []);

  return (
    <Card className="overflow-hidden rounded-2xl border border-border bg-surface shadow-md [&>*]:p-0 h-full">
      <div className="p-3 border-b border-border">
        <Text size="2" weight="bold" className="text-gray-12">
          Last 3 Months
        </Text>
      </div>
      <div className="p-3">
        {historyData.length > 0 ? (
          <div className="space-y-0">
            {historyData.map(({ range, stats }) => {
              const isPlaceholder = stats === null;
              
              return (
                <div
                  key={`${range.start.getTime()}-${range.end.getTime()}`}
                  className={`flex items-center gap-2 p-2 transition-colors border-b border-border last:border-b-0 group ${isPlaceholder ? '' : 'hover:bg-gray-50'}`}
                >
                  <div className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${isPlaceholder ? 'bg-gray-2' : 'bg-gray-3'}`}>
                    <ScrollText className={`h-4 w-4 ${isPlaceholder ? 'text-gray-6' : 'text-gray-9'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-gray-12 mb-0.5">
                      {range.label}
                    </p>
                    {isPlaceholder ? (
                      <span className="text-[10px] text-gray-9 italic">
                        Coming soon
                      </span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span className="text-[10px] text-gray-11">
                          <span className="font-medium text-gray-12">{stats.totalViews.toLocaleString()}</span> views
                        </span>
                        <span className="text-[10px] text-gray-11">
                          <span className="font-medium text-gray-12">{stats.totalSpend.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}</span> spend
                        </span>
                        <span className="text-[10px] text-gray-11">
                          <span className="font-medium text-gray-12">{stats.totalPosts}</span> posts
                        </span>
                      </div>
                    )}
                  </div>
                  {!isPlaceholder && (
                    <button
                      onClick={() => handleDownload(range, stats)}
                      className="flex-shrink-0 p-1 text-gray-9 hover:text-gray-12 transition-colors"
                      title="Download CSV report"
                    >
                      <ArrowDownToLine className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-4">
            <Text size="1" className="text-gray-11">No history available</Text>
          </div>
        )}
      </div>
    </Card>
  );
}

function StatsCard({ label, value, hint, accent, color }: { label: string; value: string | number; hint?: string; accent?: string; color?: string }) {
  const display = typeof value === 'number' ? fmt.format(value) : value
  
  const getColorStyles = () => {
    switch (color) {
      case 'blue':
        return { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-600', accent: 'bg-blue-100 text-blue-700' }
      case 'green':
        return { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-600', accent: 'bg-green-100 text-green-700' }
      case 'purple':
        return { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-600', accent: 'bg-purple-100 text-purple-700' }
      case 'orange':
        return { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-600', accent: 'bg-orange-100 text-orange-700' }
      default:
        return { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-600', accent: 'bg-gray-100 text-gray-700' }
    }
  }
  
  const colorStyles = getColorStyles()
  
  return (
    <Card
      variant="classic"
      className={classNames(
        'rounded-2xl border shadow-sm',
        colorStyles.bg,
        colorStyles.border,
        'p-5'
      )}
      role="group"
      aria-label={label}
    >
      <div className="flex items-start justify-between gap-3">
        <Text size="1" className="text-gray-11 font-medium tracking-tight">
          {label}
        </Text>
        {accent && (
          <span className={classNames('text-xs leading-5 px-2 py-0.5 rounded-full font-medium', colorStyles.accent)}>
            {accent}
          </span>
        )}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <Text size="6" weight="bold" className={classNames('tracking-tight', colorStyles.text)} style={{ lineHeight: '1.1' }}>
          {display}
        </Text>
        {hint && (
          <span className="inline-flex items-center gap-1 text-green-600 text-xs font-medium" aria-live="polite">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden />
            {hint}
          </span>
        )}
      </div>
    </Card>
  )
}

export default function OverviewPage() {
  return <OverviewSection />;
}
