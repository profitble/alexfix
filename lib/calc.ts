import type { DateRange } from "./types";
import { constants } from "./tokens";

let dynamicPayoutRate: number | null = null;

export function setDynamicPayoutRate(rate: number) {
  dynamicPayoutRate = rate;
}

export function getDynamicPayoutRate() {
  return dynamicPayoutRate;
}

export function calculatePayout(totalViews: number, customRate?: number): number {
  if (totalViews < 1000) return 0;
  const rate = customRate ?? dynamicPayoutRate ?? constants.payout.ratePerThousandViews;
  return (totalViews / constants.payout.viewsPerThousand) * rate;
}

export function getWeekRange(dateRange: DateRange): { start: Date; end: Date } {
  const today = new Date();

  if (dateRange === "this-week") {
    const start = new Date(today);
    start.setDate(today.getDate() - 6);
    start.setHours(0, 0, 0, 0);

    const end = new Date(today);
    end.setHours(23, 59, 59, 999);

    return { start, end };
  }

  const dow = today.getDay();
  const mondayOffset = dow === 0 ? -13 : dow === 6 ? -12 : dow - 1 - 7;

  const monday = new Date(today);
  monday.setDate(today.getDate() + mondayOffset);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  return { start: monday, end: sunday };
}

export function calculateStatusFromVideos(
  videos: Array<{ createTime?: number; timestamp?: number }>,
  currentStatus?: "active" | "trial" | "attention"
): "active" | "trial" | "attention" {
  if (currentStatus === "trial") return "trial";
  if (!videos?.length) return currentStatus || "attention";

  const { start, end } = getWeekRange("this-week");

  const last7 = videos.filter(video => {
    const timestamp = video.createTime || video.timestamp;
    if (!timestamp) return false;
    const date = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
    return date >= start && date <= end;
  });

  const { days } = calculatePostActivityForLast7Days(last7);

  if (days >= 4) return "active";
  if (days >= constants.status.attentionThreshold) return "attention";
  return currentStatus || "attention";
}

export function calculateStatusFromPostActivity(postActivity: number): "active" | "attention" {
  return postActivity >= constants.status.activeThreshold ? "active" : "attention";
}

export function filterVideosByDateRange(
  videos: Array<{ views: number; likes?: number; comments?: number; shares?: number; createTime?: number; timestamp?: number; videoId?: string; shortcode?: string; thumbnailUrl?: string; caption?: string }>,
  dateRange: DateRange
): Array<{ views: number; likes?: number; comments?: number; shares?: number; createTime?: number; timestamp?: number; videoId?: string; shortcode?: string; thumbnailUrl?: string; caption?: string }> {
  if (!videos?.length) return [];

  const { start, end } = getWeekRange(dateRange);

  return videos.filter(video => {
    const timestamp = video.createTime || video.timestamp;
    if (!timestamp) return false;
    const date = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
    return date >= start && date <= end;
  });
}

export function calculatePostActivityForLast7Days(
  videos: Array<{ createTime?: number; timestamp?: number }>
): { days: number; dayFlags: boolean[] } {
  const { start, end } = getWeekRange("this-week");

  const dayFlags = Array(7).fill(false);
  const seen = new Set<number>();

  videos.forEach(video => {
    const timestamp = video.createTime || video.timestamp;
    if (!timestamp) return;

    const date = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
    if (date < start || date > end) return;

    date.setHours(0, 0, 0, 0);

    const index = Math.floor((date.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    if (index >= 0 && index < 7) seen.add(index);
  });

  seen.forEach(i => (dayFlags[i] = true));

  return { days: seen.size, dayFlags };
}

export function calculatePostActivity(
  videos: Array<{ likes?: number; comments?: number; shares?: number; createTime?: number; timestamp?: number }>
): { days: number; dayFlags: boolean[] } {
  return calculatePostActivityForLast7Days(videos);
}

export function calculateEngagementRate(
  videos: Array<{ views: number; likes?: number; comments?: number; shares?: number }>
): number {
  if (!videos?.length) return 0;

  const totalEngagement = videos.reduce((s, v) => s + (v.likes || 0) + (v.comments || 0) + (v.shares || 0), 0);
  const totalViews = videos.reduce((s, v) => s + (v.views || 0), 0);

  if (totalViews === 0) return 0;

  return (totalEngagement / totalViews) * constants.percentage.multiplier;
}
