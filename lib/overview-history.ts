import type { Creator } from "./types";
import { calculatePayout } from "./calc";
import { constants } from "./tokens";

export interface WeekRange {
  start: Date;
  end: Date;
  label: string; // "1/1 - 1/7"
}

export interface WeekStats {
  totalViews: number;
  totalSpend: number;
  complianceRate: number;
  totalPosts: number;
  expectedPosts: number;
  activeCreators: number;
  creatorsOnboardedThisMonth: number;
  creatorBreakdown: Array<{
    name: string;
    status: string;
    views: number;
    spend: number;
    posts: number;
    expectedPosts: number;
    peakVideoViews: number;
    instagramHandle: string;
    tiktokHandle: string;
    onboardingDate: string | null;
  }>;
}

/**
 * Generate date ranges for the past N weeks (excluding current week)
 * Each week is Monday-Sunday
 */
export function getWeekRanges(weeksBack: number): WeekRange[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dayOfWeek = today.getDay();
  
  // Calculate current week's Monday
  const currentWeekMondayOffset = dayOfWeek === 0 ? -6 : dayOfWeek === 1 ? 0 : 1 - dayOfWeek;
  const currentWeekMonday = new Date(today);
  currentWeekMonday.setDate(today.getDate() + currentWeekMondayOffset);
  currentWeekMonday.setHours(0, 0, 0, 0);
  
  const ranges: WeekRange[] = [];
  
  for (let i = 1; i <= weeksBack; i++) {
    const weekMonday = new Date(currentWeekMonday);
    weekMonday.setDate(currentWeekMonday.getDate() - (i * 7));
    weekMonday.setHours(0, 0, 0, 0);
    
    const weekSunday = new Date(weekMonday);
    weekSunday.setDate(weekMonday.getDate() + 6);
    weekSunday.setHours(23, 59, 59, 999);
    
    const formatDate = (date: Date): string => {
      const month = date.getMonth() + 1;
      const day = date.getDate();
      return `${month}/${day}`;
    };
    
    ranges.push({
      start: weekMonday,
      end: weekSunday,
      label: `${formatDate(weekMonday)} - ${formatDate(weekSunday)}`,
    });
  }
  
  return ranges;
}

/**
 * Generate date ranges for the last 3 months (October, November, December)
 * Returns month ranges with isPlaceholder flag
 */
export function getMonthlyRanges(): Array<WeekRange & { isPlaceholder: boolean; monthName: string }> {
  const today = new Date();
  const currentYear = today.getFullYear();
  
  const months = [
    { month: 9, name: 'October', year: currentYear, startDay: 23 }, // October (month 9, 0-indexed) - starts Oct 23
    { month: 10, name: 'November', year: currentYear }, // November
    { month: 11, name: 'December', year: currentYear }, // December
  ];
  
  return months.map(({ month, name, year, startDay }) => {
    // October starts on the 23rd, other months start on the 1st
    const monthStart = new Date(year, month, startDay || 1);
    monthStart.setHours(0, 0, 0, 0);
    
    const monthEnd = new Date(year, month + 1, 0); // Last day of the month
    monthEnd.setHours(23, 59, 59, 999);
    
    // Check if this month is in the future or hasn't completed yet (placeholder)
    // October is always shown with data, November and December are placeholders
    const isPlaceholder = month === 9 ? false : monthEnd >= today;
    
    return {
      start: monthStart,
      end: monthEnd,
      label: name,
      isPlaceholder,
      monthName: name,
    };
  });
}

/**
 * Calculate all metrics for a given week range
 */
export function calculateWeekStats(
  creators: Creator[],
  weekStart: Date,
  weekEnd: Date
): WeekStats {
  let totalViews = 0;
  let totalSpend = 0;
  let totalPosts = 0;
  let totalExpectedPosts = 0;
  let activeCreators = 0;
  let creatorsOnboardedThisMonth = 0;
  
  const creatorBreakdown: WeekStats['creatorBreakdown'] = [];
  
  // Helper to check if creator was onboarded in the report month
  const parseStartDate = (startDateStr: string | undefined, year: number): Date | null => {
    if (!startDateStr) return null;
    const parts = startDateStr.split('/');
    if (parts.length !== 2) return null;
    const month = parseInt(parts[0], 10) - 1; // 0-indexed
    const day = parseInt(parts[1], 10);
    if (isNaN(month) || isNaN(day)) return null;
    return new Date(year, month, day, 0, 0, 0, 0);
  };
  
  const reportMonth = weekStart.getMonth();
  const reportYear = weekStart.getFullYear();
  
  // Helper to calculate expected posts for a creator in the date range
  const calculateExpectedPosts = (creator: Creator, start: Date, end: Date): number => {
    // Get the effective start date (onboarding + 2 days for setup)
    const year = start.getFullYear();
    const onboardingDate = parseStartDate(creator.startDate, year);
    
    // If creator hasn't onboarded yet, no expected posts
    if (!onboardingDate) {
      return 0;
    }
    
    // Add 2 days for setup period
    const effectiveStartDate = new Date(onboardingDate);
    effectiveStartDate.setDate(onboardingDate.getDate() + 2);
    effectiveStartDate.setHours(0, 0, 0, 0);
    
    // Use the later of: report start date or effective start date
    const actualStart = effectiveStartDate > start ? effectiveStartDate : start;
    
    // If effective start is after the report end, no expected posts
    if (actualStart > end) {
      return 0;
    }
    
    // Count all days from actualStart to end (creators are expected to post daily)
    let expected = 0;
    const current = new Date(actualStart);
    
    while (current <= end) {
      expected++;
      current.setDate(current.getDate() + 1);
    }
    
    return expected;
  };
  
  creators.forEach((creator) => {
    // Check if creator was onboarded this month
    const onboardingDate = parseStartDate(creator.startDate, reportYear);
    if (onboardingDate && onboardingDate.getMonth() === reportMonth) {
      creatorsOnboardedThisMonth++;
    }
    
    // Calculate expected posts for this creator
    const creatorExpectedPosts = calculateExpectedPosts(creator, weekStart, weekEnd);
    totalExpectedPosts += creatorExpectedPosts;
    
    // Filter videos for this week
    const weekVideos = creator.videos?.filter((video) => {
      const timestamp = video.createTime || video.timestamp;
      if (!timestamp) return false;
      const date = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
      return date >= weekStart && date <= weekEnd;
    }) || [];
    
    if (weekVideos.length === 0 && creatorExpectedPosts === 0) {
      // No videos and no expected posts, skip this creator
      if (creator.status === 'active') {
        activeCreators++;
      }
      return;
    }
    
    const creatorViews = weekVideos.reduce((sum, video) => sum + (video.views || 0), 0);
    const creatorSpend = calculatePayout(creatorViews);
    const creatorPosts = weekVideos.length;
    const peakVideoViews = weekVideos.length > 0 ? Math.max(...weekVideos.map(v => v.views || 0), 0) : 0;
    
    totalViews += creatorViews;
    totalSpend += creatorSpend;
    totalPosts += creatorPosts;
    
    if (creator.status === 'active') {
      activeCreators++;
    }
    
    // Extract handles from URLs
    const extractHandle = (url: string): string => {
      try {
        if (url.includes('instagram.com/')) {
          const match = url.match(/instagram\.com\/([^/?]+)/);
          return match ? `@${match[1]}` : '';
        }
        if (url.includes('tiktok.com/')) {
          const match = url.match(/tiktok\.com\/@?([^/?]+)/);
          return match ? `@${match[1]}` : '';
        }
        return '';
      } catch {
        return '';
      }
    };
    
    creatorBreakdown.push({
      name: creator.name,
      status: creator.status,
      views: creatorViews,
      spend: creatorSpend,
      posts: creatorPosts,
      expectedPosts: creatorExpectedPosts,
      peakVideoViews,
      instagramHandle: extractHandle(creator.instagramUrl),
      tiktokHandle: extractHandle(creator.tiktokUrl),
      onboardingDate: creator.startDate || null,
    });
  });
  
  const complianceRate = totalExpectedPosts > 0 
    ? (totalPosts / totalExpectedPosts) * 100 
    : 0;
  
  return {
    totalViews,
    totalSpend,
    complianceRate,
    totalPosts,
    expectedPosts: totalExpectedPosts,
    activeCreators,
    creatorsOnboardedThisMonth,
    creatorBreakdown: creatorBreakdown.sort((a, b) => b.views - a.views), // Sort by views descending
  };
}

/**
 * Format date as M/D/YYYY
 */
function formatDateFull(date: Date): string {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const year = date.getFullYear();
  return `${month}/${day}/${year}`;
}

/**
 * Escape CSV values (handle commas and quotes)
 */
function escapeCSV(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Format number with commas
 */
function formatNumber(num: number): string {
  return num.toLocaleString('en-US');
}

/**
 * Format currency
 */
function formatCurrency(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

/**
 * Generate professional CSV report for a week
 */
export function generateReportCSV(
  weekStats: WeekStats,
  weekStart: Date,
  weekEnd: Date
): string {
  const lines: string[] = [];
  
  // Header
  lines.push('PERFORMANCE REPORT');
  lines.push(`Period,${formatDateFull(weekStart)} - ${formatDateFull(weekEnd)}`);
  lines.push(','); // Separator line
  
  // Summary section
  lines.push('SUMMARY');
  lines.push('Metric,Value');
  lines.push(`Total Views,${escapeCSV(formatNumber(weekStats.totalViews))}`);
  lines.push(`Total Spend,${escapeCSV(formatCurrency(weekStats.totalSpend))}`);
  lines.push(`Creator Compliance Rate,${weekStats.complianceRate.toFixed(1)}%`);
  lines.push(`Total Posts,${escapeCSV(formatNumber(weekStats.totalPosts))}`);
  lines.push(`Expected Posts,${escapeCSV(formatNumber(weekStats.expectedPosts))}`);
  lines.push(`Active Creators,${escapeCSV(formatNumber(weekStats.activeCreators))}`);
  lines.push(`Creators Onboarded,${escapeCSV(formatNumber(weekStats.creatorsOnboardedThisMonth))}`);
  lines.push(','); // Separator line
  
  // Creator breakdown section
  lines.push('CREATOR BREAKDOWN');
  lines.push('Creator Name,Status,Views,Spend,Posts,Expected Posts,Peak Video Views,Instagram Handle,TikTok Handle,Onboarded');
  
  weekStats.creatorBreakdown.forEach((creator) => {
    const row = [
      escapeCSV(creator.name),
      creator.status,
      escapeCSV(formatNumber(creator.views)),
      escapeCSV(formatCurrency(creator.spend)),
      escapeCSV(formatNumber(creator.posts)),
      escapeCSV(formatNumber(creator.expectedPosts)),
      escapeCSV(formatNumber(creator.peakVideoViews)),
      creator.instagramHandle || '',
      creator.tiktokHandle || '',
      creator.onboardingDate || '',
    ];
    lines.push(row.join(','));
  });
  
  return lines.join('\n');
}

