import type { Creator, DateRange } from "./types";
import { FUNCTIONS_URL, safeFetch } from "./api";
import { formatDate, parseStartDate } from "./utils";
import { calculatePayout, calculatePostActivity, calculateStatusFromVideos } from "./calc";
import { constants } from "./tokens";

export interface RefreshCreatorDataResult {
  views?: number;
  peakViews?: number;
  tiktokStats?: {
    videos?: Array<{ views: number; likes?: number; comments?: number; shares?: number; createTime?: number; timestamp?: number; videoId?: string; shortcode?: string; thumbnailUrl?: string; caption?: string }>;
    profilePicUrl?: string;
  };
  instagramStats?: {
    videos?: Array<{ views: number; likes?: number; comments?: number; shares?: number; createTime?: number; timestamp?: number; videoId?: string; shortcode?: string; thumbnailUrl?: string; caption?: string }>;
    profilePicUrl?: string;
  };
}

export function getTotalViews(apiData: RefreshCreatorDataResult): number {
  const allVideos = [
    ...(apiData.tiktokStats?.videos || []),
    ...(apiData.instagramStats?.videos || []),
  ];
  const calculated = allVideos.reduce((sum, v) => sum + (v.views || 0), 0);
  return allVideos.length > 0 ? calculated : (apiData.views ?? 0);
}

export async function fetchCreatorData(
  instagramUrl: string,
  tiktokUrl: string,
  startDate?: string | null
): Promise<RefreshCreatorDataResult | null> {
  try {
    const response = await safeFetch(`${FUNCTIONS_URL}/refresh-creator-data`, {
      method: 'POST',
      body: JSON.stringify({
        instagram_url: instagramUrl,
        tiktok_url: tiktokUrl,
        start_date: startDate,
      }),
    });

    if (!response.ok) {
      if (response.status === 429 || response.status === 503) {
        throw new Error('RATE_LIMIT');
      }
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    return data.results?.[0] || null;
  } catch (error) {
    if (error instanceof Error && error.message === 'RATE_LIMIT') {
      throw error;
    }
    return null;
  }
}

export function generateTrendData(
  videos: Array<{ views: number; createTime?: number; timestamp?: number }>
): { value: number }[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dayOfWeek = today.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : dayOfWeek === 1 ? 0 : 1 - dayOfWeek;
  const currentWeekMonday = new Date(today);
  currentWeekMonday.setDate(today.getDate() + mondayOffset);
  currentWeekMonday.setHours(0, 0, 0, 0);
  
  const previousWeekMonday = new Date(currentWeekMonday);
  previousWeekMonday.setDate(currentWeekMonday.getDate() - 7);
  
  const trendData: { value: number }[] = [];
  
  const calculateCumulativeViewsForDay = (startDate: Date, endDate: Date): number => {
    return videos
      .filter((video) => {
        const timestamp = video.createTime || video.timestamp;
        if (!timestamp) return false;
        const videoDate = new Date(timestamp * 1000);
        return videoDate >= startDate && videoDate <= endDate;
      })
      .reduce((sum, video) => sum + (video.views || 0), 0);
  };
  
  for (let day = 0; day < 7; day++) {
    const previousWeekDay = new Date(previousWeekMonday);
    previousWeekDay.setDate(previousWeekMonday.getDate() + day);
    const previousWeekDayEnd = new Date(previousWeekDay);
    previousWeekDayEnd.setHours(23, 59, 59, 999);
    
    const cumulativeViews = calculateCumulativeViewsForDay(previousWeekMonday, previousWeekDayEnd);
    trendData.push({ value: cumulativeViews });
  }
  
  for (let day = 0; day < 7; day++) {
    const currentWeekDay = new Date(currentWeekMonday);
    currentWeekDay.setDate(currentWeekMonday.getDate() + day);
    const currentWeekDayEnd = new Date(currentWeekDay);
    currentWeekDayEnd.setHours(23, 59, 59, 999);
    
    if (currentWeekDayEnd > today) {
      currentWeekDayEnd.setTime(today.getTime());
  }

    const cumulativeViews = calculateCumulativeViewsForDay(currentWeekMonday, currentWeekDayEnd);
    trendData.push({ value: cumulativeViews });
  }
  
  return trendData;
}

export function updateCreatorFromApiData(
  creator: Creator,
  apiData: RefreshCreatorDataResult,
  dateRange: DateRange
): Creator {
  let updatedCreator = { ...creator };

  if (apiData.instagramStats?.profilePicUrl) {
    updatedCreator.profilePictureUrl = apiData.instagramStats.profilePicUrl;
  } else if (apiData.tiktokStats?.profilePicUrl) {
    updatedCreator.profilePictureUrl = apiData.tiktokStats.profilePicUrl;
  }

    const allVideos = [
      ...(apiData.tiktokStats?.videos || []),
      ...(apiData.instagramStats?.videos || [])
    ];
  
  const totalViews = getTotalViews(apiData);
  
  if (totalViews > 0 || (apiData.tiktokStats?.videos?.length || apiData.instagramStats?.videos?.length)) {
    const peakViews = allVideos.reduce((max, video) => Math.max(max, video.views || 0), 0);
    const trendData = generateTrendData(allVideos);
    const { days, dayFlags } = calculatePostActivity(allVideos);

    updatedCreator = {
      ...updatedCreator,
      totalViews,
      peakViews,
      viewsTrendData: trendData,
      payout: calculatePayout(totalViews),
      postActivity: days,
      postActivityDays: dayFlags,
      status: calculateStatusFromVideos(allVideos, updatedCreator.status), // Compute dynamically from videos, preserve trial
      videos: allVideos,
    };
  }

  return updatedCreator;
}

export function createCreatorFromFormData(
  formData: { name: string; instagramUrl: string; tiktokUrl: string; startDate?: string },
  id: string
): Creator {
  return {
    id,
    name: formData.name,
    status: 'attention', // Default to attention instead of inactive
    postActivity: 0,
    totalViews: 0,
    peakViews: 0,
    viewsTrendData: [],
    instagramUrl: formData.instagramUrl,
    tiktokUrl: formData.tiktokUrl,
    payout: 0,
    createdAt: formatDate(new Date().toISOString()),
    startDate: formData.startDate,
  };
}

export function exportCreatorsToCSV(creators: Creator[]): void {
  if (creators.length === 0) {
    throw new Error('No creators available to export');
  }

  const headers = ['name', 'instagram_url', 'tiktok_url', 'created_at'];
  const rows = creators.map(creator => [
    creator.name,
    creator.instagramUrl || '',
    creator.tiktokUrl || '',
    creator.createdAt || ''
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `creator_export_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}

export async function refreshCreatorsData(
  creators: Creator[],
  dateRange: DateRange,
  onProgress?: (updated: Creator) => void
): Promise<{ creators: Creator[]; failedCount: number }> {
  const MAX_RETRIES = constants.retry.maxAttempts;
  const RETRY_DELAY_MS = constants.retry.baseDelayMs;
  
  const refreshWithRetry = async (creator: Creator, attempt: number = 0): Promise<{ creator: Creator; success: boolean }> => {
    try {
      const startDate = creator.startDate 
        ? parseStartDate(creator.startDate) 
        : (creator.createdAt ? parseStartDate(creator.createdAt) : null);
      
      const apiData = await fetchCreatorData(
        creator.instagramUrl,
        creator.tiktokUrl,
        startDate
      );
      
      if (apiData) {
        const updatedCreator = updateCreatorFromApiData(creator, apiData, dateRange);
        if (onProgress) {
          onProgress(updatedCreator);
        }
        return { creator: updatedCreator, success: true };
      }
      
      if (attempt < MAX_RETRIES) {
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS * (attempt + 1)));
        return refreshWithRetry(creator, attempt + 1);
      }
      
      return { creator, success: false };
    } catch (error) {
      if (attempt < MAX_RETRIES && error instanceof Error && error.message !== 'RATE_LIMIT') {
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS * (attempt + 1)));
        return refreshWithRetry(creator, attempt + 1);
      }
      return { creator, success: false };
    }
  };
  
  const refreshPromises = creators.map(creator => refreshWithRetry(creator));
  const results = await Promise.all(refreshPromises);
  
  const refreshedCreators = results.map(r => r.creator);
  const failedCount = results.filter(r => !r.success).length;
  
  return { creators: refreshedCreators, failedCount };
}

// Panel API functions
const PANEL_API_URL = 'https://morethanpanel.com/api/v2';

export interface PanelOrderResponse {
  order: number;
}

export interface PanelOrderStatus {
  charge: string;
  start_count: string;
  status: string;
  remains: string;
  currency: string;
}

export async function createPanelOrder(
  apiKey: string,
  service: number,
  link: string,
  quantity: number
): Promise<PanelOrderResponse> {
  const response = await fetch(PANEL_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      key: apiKey,
      action: 'add',
      service,
      link,
      quantity,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Panel API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data;
}

export async function getPanelOrderStatus(
  apiKey: string,
  orderId: number
): Promise<PanelOrderStatus> {
  const response = await fetch(PANEL_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      key: apiKey,
      action: 'status',
      order: orderId,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Panel API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data;
}

