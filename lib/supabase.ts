import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import type { Creator } from './types';
import { generateTrendData } from './helpers';
import { calculateStatusFromVideos } from './calc';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://gyznucswehgrffjhhjxq.supabase.co';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5em51Y3N3ZWhncmZmamhoanhxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjIyMzcwNzQsImV4cCI6MjA3NzgxMzA3NH0.qwcD7tSlqk7XHp3E-hHJNRRTscic-1bDjg7UpIDV2uU';

export const supabase = createSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export async function saveCreatorToSupabase(creator: Creator): Promise<void> {
  let createdAt = creator.createdAt;
  if (createdAt && !createdAt.includes('T') && !createdAt.includes('Z')) {
    try {
      const date = new Date(createdAt);
      if (!isNaN(date.getTime())) {
        createdAt = date.toISOString();
      } else {
        createdAt = new Date().toISOString();
      }
    } catch {
      createdAt = new Date().toISOString();
    }
  } else if (!createdAt) {
    createdAt = new Date().toISOString();
  }

  const { error } = await supabase
    .from('creators')
    .upsert({
      id: creator.id,
      name: creator.name,
      instagram_url: creator.instagramUrl || '',
      tiktok_url: creator.tiktokUrl || '',
      total_views: creator.totalViews,
      peak_views: creator.peakViews,
      status: creator.status,
      post_activity: creator.postActivity,
      post_activity_days: creator.postActivityDays || [false, false, false, false, false, false, false],
      payout: creator.payout,
      created_at: createdAt,
      profile_picture_url: creator.profilePictureUrl || null,
      videos: creator.videos || [],
      start_date: creator.startDate || null,
    }, {
      onConflict: 'id'
    });

  if (error) {
    throw new Error(`Failed to save creator: ${error.message}`);
  }
}

export async function saveCreatorsToSupabase(creators: Creator[]): Promise<void> {
  const creatorsData = creators.map(creator => {
    let createdAt = creator.createdAt;
    if (createdAt && !createdAt.includes('T') && !createdAt.includes('Z')) {
      try {
        const date = new Date(createdAt);
        if (!isNaN(date.getTime())) {
          createdAt = date.toISOString();
        } else {
          createdAt = new Date().toISOString();
        }
      } catch {
        createdAt = new Date().toISOString();
      }
    } else if (!createdAt) {
      createdAt = new Date().toISOString();
    }

    return {
      id: creator.id,
      name: creator.name,
      instagram_url: creator.instagramUrl || '',
      tiktok_url: creator.tiktokUrl || '',
      total_views: creator.totalViews,
      peak_views: creator.peakViews,
      status: creator.status,
      post_activity: creator.postActivity,
      post_activity_days: creator.postActivityDays || [false, false, false, false, false, false, false],
      payout: creator.payout,
      created_at: createdAt,
      profile_picture_url: creator.profilePictureUrl || null,
      videos: creator.videos || [],
      start_date: creator.startDate || null,
    };
  });

  const { error } = await supabase
    .from('creators')
    .upsert(creatorsData, {
      onConflict: 'id'
    });

  if (error) {
    throw new Error(`Failed to save creators: ${error.message}`);
  }
}

export async function loadCreatorsFromSupabase(): Promise<Creator[]> {
  const { data, error } = await supabase
    .from('creators')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load creators: ${error.message}`);
  }

  if (!data) {
    return [];
  }

  const creators: Creator[] = data.map((row: {
    id: string;
    name: string;
    status?: string;
    post_activity?: number;
    post_activity_days?: boolean[];
    total_views?: number;
    peak_views?: number;
    instagram_url?: string;
    tiktok_url?: string;
    payout?: number;
    created_at?: string;
    profile_picture_url?: string;
    videos?: Array<{ views: number; likes?: number; comments?: number; shares?: number; createTime?: number; timestamp?: number; videoId?: string; shortcode?: string; thumbnailUrl?: string; caption?: string }>;
    start_date?: string;
  }) => {
    const videos = row.videos || [];
    const trendData = videos.length > 0 ? generateTrendData(videos) : [];
    
    let startDate = row.start_date || undefined;
    if (startDate && (startDate.includes('-') && startDate.includes('T'))) {
      try {
        const date = new Date(startDate);
        if (!isNaN(date.getTime())) {
          const month = date.getUTCMonth() + 1;
          const day = date.getUTCDate();
          startDate = `${month}/${day}`;
        }
      } catch {
        startDate = undefined;
      }
    }
    
    const dbStatus = (row.status || 'attention') as "active" | "trial" | "attention";
    const computedStatus = videos && videos.length > 0
      ? calculateStatusFromVideos(videos, dbStatus)
      : dbStatus;
    
    return {
      id: row.id,
      name: row.name,
      status: computedStatus,
      postActivity: row.post_activity || 0,
      postActivityDays: row.post_activity_days || [false, false, false, false, false, false, false],
      totalViews: row.total_views || 0,
      peakViews: row.peak_views || 0,
      viewsTrendData: trendData,
      instagramUrl: row.instagram_url || '',
      tiktokUrl: row.tiktok_url || '',
      payout: row.payout || 0,
      createdAt: row.created_at || '',
      profilePictureUrl: row.profile_picture_url || undefined,
      videos: videos,
      startDate: startDate,
    };
  });

  return creators;
}

export async function deleteCreatorsFromSupabase(ids: string[]): Promise<void> {
  const { error } = await supabase
    .from('creators')
    .delete()
    .in('id', ids);

  if (error) {
    throw new Error(`Failed to delete creators: ${error.message}`);
  }
}

