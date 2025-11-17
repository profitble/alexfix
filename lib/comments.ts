import { loadSettingsFromAPI, saveSettingsToAPI } from './settings';

const MORETHANPANEL_API_KEY = process.env.MORETHANPANEL_API_KEY || '';
const MORETHANPANEL_BASE_URL = 'https://morethanpanel.com/api/v2';
const APIFY_API_TOKEN = process.env.APIFY_API_TOKEN || '';
const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL || '';

// MoreThanPanel API Functions

export interface PanelService {
  service: number;
  name: string;
  type: string;
  category: string;
  rate: string;
  min: string;
  max: string;
  refill: boolean;
  cancel: boolean;
}

export interface PanelOrderStatus {
  charge?: string;
  start_count?: string;
  status?: string;
  remains?: string;
  currency?: string;
  error?: string;
}

export interface PanelBalance {
  balance: string;
  currency: string;
}

export async function getPanelServices(): Promise<PanelService[]> {
  if (!MORETHANPANEL_API_KEY) {
    throw new Error('MORETHANPANEL_API_KEY not configured');
  }

  const response = await fetch(MORETHANPANEL_BASE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key: MORETHANPANEL_API_KEY,
      action: 'services',
    }),
  });

  if (!response.ok) {
    throw new Error(`MoreThanPanel API error: ${response.statusText}`);
  }

  return response.json();
}

export async function addPanelOrder(
  serviceId: number,
  link: string,
  quantity: number
): Promise<{ order: number }> {
  if (!MORETHANPANEL_API_KEY) {
    throw new Error('MORETHANPANEL_API_KEY not configured');
  }

  const response = await fetch(MORETHANPANEL_BASE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key: MORETHANPANEL_API_KEY,
      action: 'add',
      service: serviceId,
      link,
      quantity,
    }),
  });

  if (!response.ok) {
    throw new Error(`MoreThanPanel API error: ${response.statusText}`);
  }

  return response.json();
}

export async function getPanelOrderStatus(orderId: number): Promise<PanelOrderStatus> {
  if (!MORETHANPANEL_API_KEY) {
    throw new Error('MORETHANPANEL_API_KEY not configured');
  }

  const response = await fetch(MORETHANPANEL_BASE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key: MORETHANPANEL_API_KEY,
      action: 'status',
      order: orderId,
    }),
  });

  if (!response.ok) {
    throw new Error(`MoreThanPanel API error: ${response.statusText}`);
  }

  return response.json();
}

export async function getPanelBalance(): Promise<PanelBalance> {
  if (!MORETHANPANEL_API_KEY) {
    throw new Error('MORETHANPANEL_API_KEY not configured');
  }

  const response = await fetch(MORETHANPANEL_BASE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key: MORETHANPANEL_API_KEY,
      action: 'balance',
    }),
  });

  if (!response.ok) {
    throw new Error(`MoreThanPanel API error: ${response.statusText}`);
  }

  return response.json();
}

// Apify Functions

export interface ApifyComment {
  username: string;
  text: string;
  likes: number;
  commentId: string;
  timestamp?: number;
}

export async function scrapeTikTokComments(videoUrl: string): Promise<ApifyComment[]> {
  if (!APIFY_API_TOKEN) {
    throw new Error('APIFY_API_TOKEN not configured');
  }

  // Extract video ID from URL
  const videoIdMatch = videoUrl.match(/\/video\/(\d+)/);
  if (!videoIdMatch) {
    throw new Error('Invalid TikTok video URL');
  }

  const videoId = videoIdMatch[1];

  const response = await fetch(
    `https://api.apify.com/v2/acts/clockworks~tiktok-comments-scraper/run-sync-get-dataset-items`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${APIFY_API_TOKEN}`,
      },
      body: JSON.stringify({
        videoUrls: [videoUrl],
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Apify API error: ${response.statusText}`);
  }

  const data = await response.json();
  
  // Transform Apify response to our format
  return (data || []).map((comment: any) => ({
    username: comment.user?.uniqueId || comment.username || '',
    text: comment.text || '',
    likes: comment.diggCount || comment.likes || 0,
    commentId: comment.id || comment.cid || '',
    timestamp: comment.createTime || comment.timestamp,
  }));
}

export async function scrapeInstagramComments(postUrl: string): Promise<ApifyComment[]> {
  if (!APIFY_API_TOKEN) {
    throw new Error('APIFY_API_TOKEN not configured');
  }

  // For Instagram, we'd use a different Apify actor
  // This is a placeholder - you'll need to find the correct Instagram comments scraper
  const response = await fetch(
    `https://api.apify.com/v2/acts/YOUR_INSTAGRAM_ACTOR/run-sync-get-dataset-items`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${APIFY_API_TOKEN}`,
      },
      body: JSON.stringify({
        postUrls: [postUrl],
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Apify API error: ${response.statusText}`);
  }

  const data = await response.json();
  
  return (data || []).map((comment: any) => ({
    username: comment.username || comment.owner?.username || '',
    text: comment.text || '',
    likes: comment.likeCount || comment.likes || 0,
    commentId: comment.id || comment.pk || '',
    timestamp: comment.createdAt || comment.timestamp,
  }));
}

// Discord Functions

export async function sendDiscordNotification(message: string): Promise<void> {
  if (!DISCORD_WEBHOOK_URL) {
    console.warn('DISCORD_WEBHOOK_URL not configured, skipping notification');
    return;
  }

  try {
    await fetch(DISCORD_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: message,
      }),
    });
  } catch (error) {
    console.error('Failed to send Discord notification:', error);
  }
}

// Fake Account Username Helpers

export async function getFakeAccountUsernames(): Promise<string[]> {
  const settings = await loadSettingsFromAPI();
  return settings.comment_account_usernames || [];
}

export async function setFakeAccountUsernames(usernames: string[]): Promise<void> {
  await saveSettingsToAPI({ comment_account_usernames: usernames });
}

