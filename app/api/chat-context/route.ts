import {
  McpError,
  ErrorCode,
} from '@modelcontextprotocol/sdk/types.js';
import { loadCreatorsFromSupabase } from '@/lib/supabase';
import {
  calculatePayout,
  calculateStatusFromVideos,
  filterVideosByDateRange,
  getWeekRange,
  calculateEngagementRate,
  calculatePostActivityForLast7Days,
} from '@/lib/calc';
import type { Creator, DateRange } from '@/lib/types';
import { constants } from '@/lib/tokens';

// List available tools handler
async function listTools() {
  return {
    tools: [
      {
        name: 'get_creators',
        description: 'Get all creators with optional filters by status or date range. Returns creator list with basic stats.',
        inputSchema: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              enum: ['active', 'trial', 'attention'],
              description: 'Filter creators by status',
            },
            dateRange: {
              type: 'string',
              enum: ['this-week', 'last-week', 'this-month', 'all-time'],
              description: 'Filter videos by date range (default: this-week)',
            },
            includeVideos: {
              type: 'boolean',
              description: 'Whether to include video data in response (default: false)',
            },
          },
        },
      },
      {
        name: 'get_creator_details',
        description: 'Get detailed information about a specific creator including all videos, stats, and payout breakdown.',
        inputSchema: {
          type: 'object',
          properties: {
            creatorId: {
              type: 'string',
              description: 'The ID of the creator to get details for',
            },
            creatorName: {
              type: 'string',
              description: 'The name of the creator (alternative to creatorId)',
            },
            dateRange: {
              type: 'string',
              enum: ['this-week', 'last-week'],
              description: 'Filter videos by date range (default: this-week)',
            },
          },
          required: ['creatorId'],
        },
      },
      {
        name: 'get_analytics',
        description: 'Get aggregated analytics across all creators for a specified timeframe. Returns totalViews (total views across all creators), totalSpend (total payout amount), totalPosts (number of posts), totalCreators, activeCreators, complianceRate, and averages. Example: Returns {totalViews: 2176604, totalSpend: 4351.96, totalPosts: 14, ...} for this-week.',
        inputSchema: {
          type: 'object',
          properties: {
            dateRange: {
              type: 'string',
              enum: ['this-week', 'last-week', 'this-month', 'all-time'],
              description: 'Date range for analytics (default: this-week)',
            },
          },
        },
      },
      {
        name: 'get_videos',
        description: 'Get videos across all creators with optional filters by platform, date range, or minimum views.',
        inputSchema: {
          type: 'object',
          properties: {
            dateRange: {
              type: 'string',
              enum: ['this-week', 'last-week'],
              description: 'Filter videos by date range (default: this-week)',
            },
            platform: {
              type: 'string',
              enum: ['tiktok', 'instagram', 'all'],
              description: 'Filter by platform (default: all)',
            },
            minViews: {
              type: 'number',
              description: 'Minimum views threshold',
            },
            limit: {
              type: 'number',
              description: 'Maximum number of videos to return (default: 50)',
            },
          },
        },
      },
      {
        name: 'calculate_metrics',
        description: 'Calculate metrics for a creator: payout, status, post activity. Uses existing calculation functions.',
        inputSchema: {
          type: 'object',
          properties: {
            creatorId: {
              type: 'string',
              description: 'The ID of the creator',
            },
            views: {
              type: 'number',
              description: 'Total views to calculate payout for',
            },
            videos: {
              type: 'array',
              description: 'Array of video objects with createTime/timestamp',
              items: {
                type: 'object',
                properties: {
                  createTime: {
                    type: 'number',
                    description: 'Unix timestamp for TikTok videos',
                  },
                  timestamp: {
                    type: 'number',
                    description: 'Unix timestamp for Instagram videos',
                  },
                  views: {
                    type: 'number',
                    description: 'Number of views',
                  },
                },
              },
            },
          },
        },
      },
      {
        name: 'search_creators',
        description: 'Search creators by name, Instagram URL, or TikTok URL.',
        inputSchema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'Search query',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'get_top_creators',
        description: 'Get top N creators ranked by views, payout, or posts. Supports week or month timeframes.',
        inputSchema: {
          type: 'object',
          properties: {
            limit: {
              type: 'number',
              description: 'Number of top creators to return (default: 5)',
            },
            sortBy: {
              type: 'string',
              enum: ['views', 'payout', 'posts', 'peakViews'],
              description: 'Sort by metric (default: views)',
            },
            timeframe: {
              type: 'string',
              enum: ['this-week', 'last-week', 'this-month', 'all-time'],
              description: 'Timeframe for ranking (default: this-week)',
            },
          },
        },
      },
      {
        name: 'get_top_videos',
        description: 'Get top N videos across all creators ranked by views. Supports filtering by platform and timeframe.',
        inputSchema: {
          type: 'object',
          properties: {
            limit: {
              type: 'number',
              description: 'Number of top videos to return (default: 3)',
            },
            platform: {
              type: 'string',
              enum: ['tiktok', 'instagram', 'all'],
              description: 'Filter by platform (default: all)',
            },
            timeframe: {
              type: 'string',
              enum: ['this-week', 'last-week', 'this-month', 'all-time'],
              description: 'Timeframe for ranking (default: this-week)',
            },
          },
        },
      },
      {
        name: 'compare_creators',
        description: 'Compare two creators side-by-side with metrics like views, payouts, posts, and engagement.',
        inputSchema: {
          type: 'object',
          properties: {
            creatorId1: {
              type: 'string',
              description: 'ID or name of first creator',
            },
            creatorId2: {
              type: 'string',
              description: 'ID or name of second creator',
            },
            timeframe: {
              type: 'string',
              enum: ['this-week', 'last-week', 'this-month', 'all-time'],
              description: 'Timeframe for comparison (default: this-week)',
            },
          },
          required: ['creatorId1', 'creatorId2'],
        },
      },
      {
        name: 'get_month_analytics',
        description: 'Get month-to-date analytics for a specific creator or all creators. Includes views, payouts, posts, and engagement.',
        inputSchema: {
          type: 'object',
          properties: {
            creatorId: {
              type: 'string',
              description: 'Optional creator ID. If not provided, returns aggregate for all creators',
            },
            creatorName: {
              type: 'string',
              description: 'Optional creator name (alternative to creatorId)',
            },
          },
        },
      },
      {
        name: 'get_engagement_metrics',
        description: 'Calculate engagement rate and metrics for a creator based on likes, comments, shares, and views.',
        inputSchema: {
          type: 'object',
          properties: {
            creatorId: {
              type: 'string',
              description: 'Creator ID',
            },
            creatorName: {
              type: 'string',
              description: 'Creator name (alternative to creatorId)',
            },
            timeframe: {
              type: 'string',
              enum: ['this-week', 'last-week', 'this-month', 'all-time'],
              description: 'Timeframe for engagement calculation (default: this-month)',
            },
          },
        },
      },
      {
        name: 'get_platform_comparison',
        description: 'Compare TikTok vs Instagram performance: views, posts, engagement rates, and average metrics.',
        inputSchema: {
          type: 'object',
          properties: {
            timeframe: {
              type: 'string',
              enum: ['this-week', 'last-week', 'this-month', 'all-time'],
              description: 'Timeframe for comparison (default: this-week)',
            },
          },
        },
      },
      {
        name: 'get_week_comparison',
        description: 'Compare this week vs last week metrics: views, posts, payouts, and growth percentages.',
        inputSchema: {
          type: 'object',
          properties: {
            creatorId: {
              type: 'string',
              description: 'Optional creator ID. If not provided, compares all creators',
            },
          },
        },
      },
      {
        name: 'get_post_activity',
        description: 'Get detailed post activity breakdown: days posted, post activity flags, and posting frequency.',
        inputSchema: {
          type: 'object',
          properties: {
            creatorId: {
              type: 'string',
              description: 'Creator ID',
            },
            creatorName: {
              type: 'string',
              description: 'Creator name (alternative to creatorId)',
            },
            days: {
              type: 'number',
              description: 'Number of days to analyze (default: 7)',
            },
          },
        },
      },
      {
        name: 'get_video_payout_breakdown',
        description: 'Get detailed payout breakdown for a specific video including weekly progression and total earnings.',
        inputSchema: {
          type: 'object',
          properties: {
            creatorId: {
              type: 'string',
              description: 'Creator ID',
            },
            videoId: {
              type: 'string',
              description: 'Video ID (for TikTok) or shortcode (for Instagram)',
            },
            shortcode: {
              type: 'string',
              description: 'Instagram shortcode (alternative to videoId)',
            },
          },
        },
      },
    ],
  };
}

// Helper functions
function getMonthRange(): { start: Date; end: Date } {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const monthStart = new Date(currentYear, currentMonth, 1);
  monthStart.setHours(0, 0, 0, 0);
  const monthEnd = new Date(now);
  monthEnd.setHours(23, 59, 59, 999);
  return { start: monthStart, end: monthEnd };
}

function filterVideosByTimeframe(
  videos: Array<{ createTime?: number; timestamp?: number; views?: number; likes?: number; comments?: number; shares?: number; videoId?: string; shortcode?: string; caption?: string; thumbnailUrl?: string }>,
  timeframe: 'this-week' | 'last-week' | 'this-month' | 'all-time'
): typeof videos {
  if (!videos || videos.length === 0) return [];
  if (timeframe === 'all-time') return videos;
  
  let start: Date;
  let end: Date;
  
  if (timeframe === 'this-month') {
    const range = getMonthRange();
    start = range.start;
    end = range.end;
  } else {
    const range = getWeekRange(timeframe as DateRange);
    start = range.start;
    end = range.end;
  }
  
  return videos.filter((video) => {
    const timestamp = video.createTime || video.timestamp;
    if (!timestamp) return false;
    const videoDate = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
    return videoDate >= start && videoDate <= end;
  });
}

// Simple Levenshtein distance calculation for fuzzy matching
function levenshteinDistance(str1: string, str2: string): number {
  const s1 = str1.toLowerCase();
  const s2 = str2.toLowerCase();
  const matrix: number[][] = [];

  for (let i = 0; i <= s2.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= s1.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= s2.length; i++) {
    for (let j = 1; j <= s1.length; j++) {
      if (s2.charAt(i - 1) === s1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[s2.length][s1.length];
}

// Calculate similarity score (0-1, where 1 is exact match)
function similarityScore(str1: string, str2: string): number {
  const maxLength = Math.max(str1.length, str2.length);
  if (maxLength === 0) return 1;
  const distance = levenshteinDistance(str1, str2);
  return 1 - distance / maxLength;
}

function findCreator(creators: Creator[], identifier: string): Creator | undefined {
  const identifierLower = identifier.toLowerCase();
  
  // First, try exact matches
  const exactMatch = creators.find(
    (c) =>
      c.id === identifier ||
      c.name.toLowerCase() === identifierLower ||
      c.instagramUrl.toLowerCase().includes(identifierLower) ||
      c.tiktokUrl.toLowerCase().includes(identifierLower)
  );
  
  if (exactMatch) return exactMatch;
  
  // If no exact match, try fuzzy matching on names
  // Calculate similarity scores for all creators
  const scoredCreators = creators.map((creator) => ({
    creator,
    score: Math.max(
      similarityScore(creator.name, identifier),
      creator.instagramUrl ? similarityScore(creator.instagramUrl.split('/').pop() || '', identifier) : 0,
      creator.tiktokUrl ? similarityScore(creator.tiktokUrl.split('/').pop() || '', identifier) : 0
    ),
  }));
  
  // Sort by score (highest first) and return the best match if score is above threshold
  scoredCreators.sort((a, b) => b.score - a.score);
  const bestMatch = scoredCreators[0];
  
  // Threshold: require at least 60% similarity (adjustable)
  // Also check if the identifier is a substring of the name (partial match)
  if (bestMatch && (
    bestMatch.score >= 0.6 || 
    bestMatch.creator.name.toLowerCase().includes(identifierLower) ||
    identifierLower.includes(bestMatch.creator.name.toLowerCase())
  )) {
    return bestMatch.creator;
  }
  
  return undefined;
}

// Handle tool calls handler
async function callTool(name: string, args: Record<string, unknown>) {
  try {
    switch (name) {
      case 'get_creators': {
        const creators = await loadCreatorsFromSupabase();
        let filtered = creators;

        // Filter by status
        if (args?.status) {
          filtered = filtered.filter((c) => c.status === args.status);
        }

        // Filter by date range if specified
        const dateRange = (args?.dateRange as string) || 'this-week';
        if (args?.includeVideos !== true) {
          // Return creators without full video data for performance
          filtered = filtered.map((c) => {
            const { videos: _videos, ...rest } = c;
            return rest;
          });
        } else {
          // Filter videos by date range
          filtered = filtered.map((creator) => {
            if (!creator.videos || creator.videos.length === 0) return creator;
            const filteredVideos = dateRange === 'this-month' || dateRange === 'all-time'
              ? filterVideosByTimeframe(creator.videos, dateRange as 'this-week' | 'last-week' | 'this-month' | 'all-time')
              : filterVideosByDateRange(creator.videos, dateRange as DateRange);
            return {
              ...creator,
              videos: filteredVideos.map((v) => ({ ...v, views: v.views || 0 })),
            };
          });
        }

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  creators: filtered,
                  count: filtered.length,
                  totalCreators: creators.length,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'get_creator_details': {
        const creators = await loadCreatorsFromSupabase();
        const creatorId = args?.creatorId as string;
        const creatorName = args?.creatorName as string | undefined;
        const dateRange = (args?.dateRange as DateRange) || 'this-week';

        let creator: Creator | undefined;
        if (creatorId) {
          creator = creators.find((c) => c.id === creatorId);
        } else if (creatorName) {
          creator = creators.find((c) => c.name.toLowerCase() === creatorName.toLowerCase());
        }

        if (!creator) {
          throw new McpError(
            ErrorCode.InvalidRequest,
            `Creator not found: ${creatorId || creatorName}`
          );
        }

        // Filter videos by date range
        const filteredVideos = creator.videos
          ? filterVideosByDateRange(creator.videos, dateRange)
          : [];

        const weekViews = filteredVideos.reduce((sum, v) => sum + (v.views || 0), 0);
        const weekPayout = calculatePayout(weekViews);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  creator: {
                    ...creator,
                    videos: filteredVideos,
                  },
                  weekStats: {
                    views: weekViews,
                    payout: weekPayout,
                    videoCount: filteredVideos.length,
                  },
                  allTimeStats: {
                    totalViews: creator.totalViews,
                    peakViews: creator.peakViews,
                    payout: creator.payout,
                    videoCount: creator.videos?.length || 0,
                  },
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'get_analytics': {
        const creators = await loadCreatorsFromSupabase();
        const dateRange = (args?.dateRange as string) || 'this-week';

        let totalViews = 0;
        let totalSpend = 0;
        let totalPosts = 0;

        creators.forEach((creator) => {
          if (!creator.videos || creator.videos.length === 0) return;
          // Use filterVideosByDateRange for 'this-week'/'last-week' to match overview page exactly
          // Use filterVideosByTimeframe for 'this-month'/'all-time'
          const filteredVideos = dateRange === 'this-week' || dateRange === 'last-week'
            ? filterVideosByDateRange(creator.videos, dateRange as DateRange)
            : filterVideosByTimeframe(creator.videos, dateRange as 'this-month' | 'all-time');
          const periodViews = filteredVideos.reduce((sum, video) => sum + (video.views || 0), 0);
          totalViews += periodViews;
          totalSpend += calculatePayout(periodViews);
          totalPosts += filteredVideos.length;
        });

        const totalCreators = creators.length;
        const activeCreators = creators.filter((c) => c.status === 'active').length;
        const complianceRate = totalCreators > 0 ? (activeCreators / totalCreators) * 100 : 0;

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  timeframe: dateRange,
                  totalViews,
                  totalSpend,
                  totalPosts,
                  totalCreators,
                  activeCreators,
                  complianceRate: Math.round(complianceRate * 10) / 10,
                  averageViewsPerCreator: totalCreators > 0 ? Math.round(totalViews / totalCreators) : 0,
                  averagePostsPerCreator: totalCreators > 0 ? Math.round(totalPosts / totalCreators * 10) / 10 : 0,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'get_videos': {
        const creators = await loadCreatorsFromSupabase();
        const dateRange = (args?.dateRange as DateRange) || 'this-week';
        const platform = (args?.platform as string) || 'all';
        const minViews = args?.minViews as number | undefined;
        const limit = (args?.limit as number) || 50;

        const allVideos: Array<{
          creatorId: string;
          creatorName: string;
          creatorTiktokUrl?: string;
          creatorInstagramUrl?: string;
          platform: 'tiktok' | 'instagram';
          views: number;
          likes?: number;
          comments?: number;
          shares?: number;
          createTime?: number;
          timestamp?: number;
          videoId?: string;
          shortcode?: string;
          caption?: string;
          thumbnailUrl?: string;
        }> = [];

        creators.forEach((creator) => {
          if (!creator.videos || creator.videos.length === 0) return;
          const filteredVideos = filterVideosByDateRange(creator.videos, dateRange);

          filteredVideos.forEach((video) => {
            const isTikTok = video.createTime !== undefined && video.createTime !== null;
            const videoPlatform = isTikTok ? 'tiktok' : 'instagram';

            if (platform !== 'all' && platform !== videoPlatform) return;
            if (minViews && (video.views || 0) < minViews) return;

            allVideos.push({
              creatorId: creator.id,
              creatorName: creator.name,
              creatorTiktokUrl: creator.tiktokUrl,
              creatorInstagramUrl: creator.instagramUrl,
              platform: videoPlatform,
              views: video.views || 0,
              likes: video.likes,
              comments: video.comments,
              shares: video.shares,
              createTime: video.createTime,
              timestamp: video.timestamp,
              videoId: video.videoId,
              shortcode: video.shortcode,
              caption: video.caption,
              thumbnailUrl: video.thumbnailUrl,
            });
          });
        });

        // Sort by views descending
        allVideos.sort((a, b) => b.views - a.views);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  videos: allVideos.slice(0, limit),
                  total: allVideos.length,
                  returned: Math.min(allVideos.length, limit),
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'calculate_metrics': {
        const creatorId = args?.creatorId as string;
        const views = args?.views as number | undefined;
        const videos = args?.videos as Array<{ createTime?: number; timestamp?: number }> | undefined;

        let payout = 0;
        let status: string = 'attention';

        if (views !== undefined) {
          payout = calculatePayout(views);
        }

        if (videos && videos.length > 0) {
          status = calculateStatusFromVideos(videos, 'attention');
        }

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  creatorId,
                  payout,
                  status,
                  views: views || 0,
                  videoCount: videos?.length || 0,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'search_creators': {
        const query = (args?.query as string)?.toLowerCase() || '';
        const creators = await loadCreatorsFromSupabase();

        const results = creators.filter((creator) => {
          const nameMatch = creator.name.toLowerCase().includes(query);
          const instagramMatch = creator.instagramUrl.toLowerCase().includes(query);
          const tiktokMatch = creator.tiktokUrl.toLowerCase().includes(query);
          return nameMatch || instagramMatch || tiktokMatch;
        });

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  results: results.map((c) => ({
                    id: c.id,
                    name: c.name,
                    status: c.status,
                    instagramUrl: c.instagramUrl,
                    tiktokUrl: c.tiktokUrl,
                    totalViews: c.totalViews,
                  })),
                  count: results.length,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'get_top_creators': {
        const creators = await loadCreatorsFromSupabase();
        const limit = (args?.limit as number) || 5;
        const sortBy = (args?.sortBy as string) || 'views';
        const timeframe = (args?.timeframe as string) || 'this-week';

        const creatorsWithMetrics = creators.map((creator) => {
          const filteredVideos = filterVideosByTimeframe(creator.videos || [], timeframe as 'this-week' | 'last-week' | 'this-month' | 'all-time');
          const views = filteredVideos.reduce((sum, v) => sum + (v.views || 0), 0);
          const payout = calculatePayout(views);
          const posts = filteredVideos.length;

          return {
            ...creator,
            timeframeViews: views,
            timeframePayout: payout,
            timeframePosts: posts,
          };
        });

        let sorted = creatorsWithMetrics;
        if (sortBy === 'views') {
          sorted = creatorsWithMetrics.sort((a, b) => b.timeframeViews - a.timeframeViews);
        } else if (sortBy === 'payout') {
          sorted = creatorsWithMetrics.sort((a, b) => b.timeframePayout - a.timeframePayout);
        } else if (sortBy === 'posts') {
          sorted = creatorsWithMetrics.sort((a, b) => b.timeframePosts - a.timeframePosts);
        } else if (sortBy === 'peakViews') {
          sorted = creatorsWithMetrics.sort((a, b) => b.peakViews - a.peakViews);
        }

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  creators: sorted.slice(0, limit).map((c) => ({
                    id: c.id,
                    name: c.name,
                    status: c.status,
                    views: c.timeframeViews,
                    payout: c.timeframePayout,
                    posts: c.timeframePosts,
                    peakViews: c.peakViews,
                  })),
                  total: creators.length,
                  returned: Math.min(creators.length, limit),
                  sortBy,
                  timeframe,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'get_top_videos': {
        const creators = await loadCreatorsFromSupabase();
        const limit = (args?.limit as number) || 3;
        const platform = (args?.platform as string) || 'all';
        const timeframe = (args?.timeframe as string) || 'this-week';

        const allVideos: Array<{
          creatorId: string;
          creatorName: string;
          creatorTiktokUrl?: string;
          creatorInstagramUrl?: string;
          platform: 'tiktok' | 'instagram';
          views: number;
          likes?: number;
          comments?: number;
          shares?: number;
          createTime?: number;
          timestamp?: number;
          videoId?: string;
          shortcode?: string;
          caption?: string;
          thumbnailUrl?: string;
        }> = [];

        creators.forEach((creator) => {
          if (!creator.videos || creator.videos.length === 0) return;
          const filteredVideos = filterVideosByTimeframe(creator.videos, timeframe as 'this-week' | 'last-week' | 'this-month' | 'all-time');

          filteredVideos.forEach((video) => {
            const isTikTok = video.createTime !== undefined && video.createTime !== null;
            const videoPlatform = isTikTok ? 'tiktok' : 'instagram';

            if (platform !== 'all' && platform !== videoPlatform) return;

            allVideos.push({
              creatorId: creator.id,
              creatorName: creator.name,
              creatorTiktokUrl: creator.tiktokUrl,
              creatorInstagramUrl: creator.instagramUrl,
              platform: videoPlatform,
              views: video.views || 0,
              likes: video.likes,
              comments: video.comments,
              shares: video.shares,
              createTime: video.createTime,
              timestamp: video.timestamp,
              videoId: video.videoId,
              shortcode: video.shortcode,
              caption: video.caption,
              thumbnailUrl: video.thumbnailUrl,
            });
          });
        });

        allVideos.sort((a, b) => b.views - a.views);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  videos: allVideos.slice(0, limit),
                  total: allVideos.length,
                  returned: Math.min(allVideos.length, limit),
                  platform,
                  timeframe,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'compare_creators': {
        const creators = await loadCreatorsFromSupabase();
        const creatorId1 = args?.creatorId1 as string;
        const creatorId2 = args?.creatorId2 as string;
        const timeframe = (args?.timeframe as string) || 'this-week';

        const creator1 = findCreator(creators, creatorId1);
        const creator2 = findCreator(creators, creatorId2);

        if (!creator1 || !creator2) {
          throw new McpError(
            ErrorCode.InvalidRequest,
            `Creator not found: ${!creator1 ? creatorId1 : creatorId2}`
          );
        }

        const getMetrics = (creator: Creator) => {
          const filteredVideos = filterVideosByTimeframe(creator.videos || [], timeframe as 'this-week' | 'last-week' | 'this-month' | 'all-time');
          const views = filteredVideos.reduce((sum, v) => sum + (v.views || 0), 0);
          const payout = calculatePayout(views);
          const posts = filteredVideos.length;
          const videosWithViews = filteredVideos.filter((v) => (v.views || 0) > 0) as Array<{ views: number; likes?: number; comments?: number; shares?: number }>;
          const engagement = calculateEngagementRate(videosWithViews);
          const { days } = calculatePostActivityForLast7Days(filteredVideos);

          return {
            views,
            payout,
            posts,
            engagementRate: Math.round(engagement * 10) / 10,
            postActivityDays: days,
            peakViews: creator.peakViews,
            status: creator.status,
          };
        };

        const metrics1 = getMetrics(creator1);
        const metrics2 = getMetrics(creator2);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  creator1: {
                    id: creator1.id,
                    name: creator1.name,
                    ...metrics1,
                  },
                  creator2: {
                    id: creator2.id,
                    name: creator2.name,
                    ...metrics2,
                  },
                  comparison: {
                    viewsDifference: metrics1.views - metrics2.views,
                    payoutDifference: metrics1.payout - metrics2.payout,
                    postsDifference: metrics1.posts - metrics2.posts,
                  },
                  timeframe,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'get_month_analytics': {
        const creators = await loadCreatorsFromSupabase();
        const creatorId = args?.creatorId as string | undefined;
        const creatorName = args?.creatorName as string | undefined;

        if (creatorId || creatorName) {
          const creator = creatorId
            ? creators.find((c) => c.id === creatorId)
            : findCreator(creators, creatorName || '');

          if (!creator) {
            throw new McpError(
              ErrorCode.InvalidRequest,
              `Creator not found: ${creatorId || creatorName}`
            );
          }

          const monthVideos = filterVideosByTimeframe(creator.videos || [], 'this-month');
          const monthViews = monthVideos.reduce((sum, v) => sum + (v.views || 0), 0);
          const monthPayout = calculatePayout(monthViews);
          const monthPosts = monthVideos.length;
          const videosWithViews = monthVideos.filter((v) => (v.views || 0) > 0) as Array<{ views: number; likes?: number; comments?: number; shares?: number }>;
          const engagement = calculateEngagementRate(videosWithViews);

          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    creator: {
                      id: creator.id,
                      name: creator.name,
                    },
                    monthToDate: {
                      views: monthViews,
                      payout: monthPayout,
                      posts: monthPosts,
                      engagementRate: Math.round(engagement * 10) / 10,
                      averageViewsPerPost: monthPosts > 0 ? Math.round(monthViews / monthPosts) : 0,
                    },
                  },
                  null,
                  2
                ),
              },
            ],
          };
        }

        // Aggregate for all creators
        let totalViews = 0;
        let totalSpend = 0;
        let totalPosts = 0;

        creators.forEach((creator) => {
          if (!creator.videos || creator.videos.length === 0) return;
          const monthVideos = filterVideosByTimeframe(creator.videos, 'this-month');
          const monthViews = monthVideos.reduce((sum, video) => sum + (video.views || 0), 0);
          totalViews += monthViews;
          totalSpend += calculatePayout(monthViews);
          totalPosts += monthVideos.length;
        });

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  monthToDate: {
                    totalViews,
                    totalSpend,
                    totalPosts,
                    totalCreators: creators.length,
                    averageViewsPerCreator: creators.length > 0 ? Math.round(totalViews / creators.length) : 0,
                    averagePostsPerCreator: creators.length > 0 ? Math.round(totalPosts / creators.length * 10) / 10 : 0,
                  },
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'get_engagement_metrics': {
        const creators = await loadCreatorsFromSupabase();
        const creatorId = args?.creatorId as string | undefined;
        const creatorName = args?.creatorName as string | undefined;
        const timeframe = (args?.timeframe as string) || 'this-month';

        if (!creatorId && !creatorName) {
          throw new McpError(ErrorCode.InvalidRequest, 'Creator ID or name is required');
        }

        const creator = creatorId
          ? creators.find((c) => c.id === creatorId)
          : findCreator(creators, creatorName || '');

        if (!creator) {
          throw new McpError(
            ErrorCode.InvalidRequest,
            `Creator not found: ${creatorId || creatorName}`
          );
        }

        const filteredVideos = filterVideosByTimeframe(creator.videos || [], timeframe as 'this-week' | 'last-week' | 'this-month' | 'all-time');
        const videosWithViews = filteredVideos.filter((v) => (v.views || 0) > 0) as Array<{ views: number; likes?: number; comments?: number; shares?: number }>;
        const engagementRate = calculateEngagementRate(videosWithViews);

        const totalViews = filteredVideos.reduce((sum, v) => sum + (v.views || 0), 0);
        const totalLikes = filteredVideos.reduce((sum, v) => sum + (v.likes || 0), 0);
        const totalComments = filteredVideos.reduce((sum, v) => sum + (v.comments || 0), 0);
        const totalShares = filteredVideos.reduce((sum, v) => sum + (v.shares || 0), 0);
        const totalEngagement = totalLikes + totalComments + totalShares;

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  creator: {
                    id: creator.id,
                    name: creator.name,
                  },
                  engagement: {
                    engagementRate: Math.round(engagementRate * 10) / 10,
                    totalViews,
                    totalLikes,
                    totalComments,
                    totalShares,
                    totalEngagement,
                    averageEngagementPerVideo: filteredVideos.length > 0 ? Math.round(totalEngagement / filteredVideos.length) : 0,
                  },
                  timeframe,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'get_platform_comparison': {
        const creators = await loadCreatorsFromSupabase();
        const timeframe = (args?.timeframe as string) || 'this-week';

        let tiktokViews = 0;
        let tiktokPosts = 0;
        let tiktokLikes = 0;
        let tiktokComments = 0;
        let instagramViews = 0;
        let instagramPosts = 0;
        let instagramLikes = 0;
        let instagramComments = 0;

        creators.forEach((creator) => {
          if (!creator.videos || creator.videos.length === 0) return;
          const filteredVideos = filterVideosByTimeframe(creator.videos, timeframe as 'this-week' | 'last-week' | 'this-month' | 'all-time');

          filteredVideos.forEach((video) => {
            const isTikTok = video.createTime !== undefined && video.createTime !== null;
            const views = video.views || 0;
            const likes = video.likes || 0;
            const comments = video.comments || 0;

            if (isTikTok) {
              tiktokViews += views;
              tiktokPosts += 1;
              tiktokLikes += likes;
              tiktokComments += comments;
            } else {
              instagramViews += views;
              instagramPosts += 1;
              instagramLikes += likes;
              instagramComments += comments;
            }
          });
        });

        const tiktokEngagement = tiktokViews > 0 ? ((tiktokLikes + tiktokComments) / tiktokViews) * 100 : 0;
        const instagramEngagement = instagramViews > 0 ? ((instagramLikes + instagramComments) / instagramViews) * 100 : 0;

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  tiktok: {
                    views: tiktokViews,
                    posts: tiktokPosts,
                    likes: tiktokLikes,
                    comments: tiktokComments,
                    engagementRate: Math.round(tiktokEngagement * 10) / 10,
                    averageViewsPerPost: tiktokPosts > 0 ? Math.round(tiktokViews / tiktokPosts) : 0,
                  },
                  instagram: {
                    views: instagramViews,
                    posts: instagramPosts,
                    likes: instagramLikes,
                    comments: instagramComments,
                    engagementRate: Math.round(instagramEngagement * 10) / 10,
                    averageViewsPerPost: instagramPosts > 0 ? Math.round(instagramViews / instagramPosts) : 0,
                  },
                  comparison: {
                    totalViewsDifference: tiktokViews - instagramViews,
                    totalPostsDifference: tiktokPosts - instagramPosts,
                    viewsPerPostDifference: (tiktokPosts > 0 ? tiktokViews / tiktokPosts : 0) - (instagramPosts > 0 ? instagramViews / instagramPosts : 0),
                  },
                  timeframe,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'get_week_comparison': {
        const creators = await loadCreatorsFromSupabase();
        const creatorId = args?.creatorId as string | undefined;

        let thisWeekViews = 0;
        let thisWeekPosts = 0;
        let thisWeekPayout = 0;
        let lastWeekViews = 0;
        let lastWeekPosts = 0;
        let lastWeekPayout = 0;

        const creatorsToCompare = creatorId
          ? creators.filter((c) => c.id === creatorId)
          : creators;

        // Calculate daily breakdown for chart
        const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const today = new Date();
        const dayOfWeek = today.getDay();
        const mondayOffset = dayOfWeek === 0 ? -6 : dayOfWeek === 1 ? 0 : 1 - dayOfWeek;
        const currentWeekMonday = new Date(today);
        currentWeekMonday.setDate(today.getDate() + mondayOffset);
        currentWeekMonday.setHours(0, 0, 0, 0);
        
        const previousWeekMonday = new Date(currentWeekMonday);
        previousWeekMonday.setDate(currentWeekMonday.getDate() - 7);
        
        const formatWeekLabel = (mondayDate: Date): string => {
          const startMonth = mondayDate.getMonth() + 1;
          const startDay = mondayDate.getDate();
          const sundayDate = new Date(mondayDate);
          sundayDate.setDate(mondayDate.getDate() + 6);
          const endMonth = sundayDate.getMonth() + 1;
          const endDay = sundayDate.getDate();
          return `${startMonth}/${startDay} - ${endMonth}/${endDay}`;
        };
        
        const weekLabels = {
          currentWeek: formatWeekLabel(currentWeekMonday),
          previousWeek: formatWeekLabel(previousWeekMonday),
        };
        
        const currentWeekDays: number[] = [0, 0, 0, 0, 0, 0, 0];
        const previousWeekDays: number[] = [0, 0, 0, 0, 0, 0, 0];

        creatorsToCompare.forEach((creator) => {
          if (!creator.videos || creator.videos.length === 0) return;

          const thisWeekVideos = filterVideosByTimeframe(creator.videos, 'this-week');
          const lastWeekVideos = filterVideosByTimeframe(creator.videos, 'last-week');

          const thisWeekViewsForCreator = thisWeekVideos.reduce((sum, v) => sum + (v.views || 0), 0);
          const lastWeekViewsForCreator = lastWeekVideos.reduce((sum, v) => sum + (v.views || 0), 0);

          thisWeekViews += thisWeekViewsForCreator;
          thisWeekPosts += thisWeekVideos.length;
          thisWeekPayout += calculatePayout(thisWeekViewsForCreator);

          lastWeekViews += lastWeekViewsForCreator;
          lastWeekPosts += lastWeekVideos.length;
          lastWeekPayout += calculatePayout(lastWeekViewsForCreator);

          // Calculate daily breakdown
          creator.videos.forEach((video) => {
            const timestamp = video.createTime || video.timestamp;
            if (!timestamp) return;
            
            const videoDate = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
            const videoLocalDate = new Date(
              videoDate.getFullYear(),
              videoDate.getMonth(),
              videoDate.getDate(),
              0, 0, 0, 0
            );
            
            const views = video.views || 0;
            
            if (videoLocalDate >= currentWeekMonday && videoLocalDate < new Date(currentWeekMonday.getTime() + 7 * 24 * 60 * 60 * 1000)) {
              const dayIndex = Math.floor((videoLocalDate.getTime() - currentWeekMonday.getTime()) / (24 * 60 * 60 * 1000));
              if (dayIndex >= 0 && dayIndex < 7) {
                currentWeekDays[dayIndex] += views;
              }
            } else if (videoLocalDate >= previousWeekMonday && videoLocalDate < currentWeekMonday) {
              const dayIndex = Math.floor((videoLocalDate.getTime() - previousWeekMonday.getTime()) / (24 * 60 * 60 * 1000));
              if (dayIndex >= 0 && dayIndex < 7) {
                previousWeekDays[dayIndex] += views;
              }
            }
          });
        });

        const viewsGrowth = lastWeekViews > 0 ? ((thisWeekViews - lastWeekViews) / lastWeekViews) * 100 : 0;
        const postsGrowth = lastWeekPosts > 0 ? ((thisWeekPosts - lastWeekPosts) / lastWeekPosts) * 100 : 0;
        const payoutGrowth = lastWeekPayout > 0 ? ((thisWeekPayout - lastWeekPayout) / lastWeekPayout) * 100 : 0;

        const chartData = dayLabels.map((day, index) => ({
          day,
          thisWeek: currentWeekDays[index],
          lastWeek: previousWeekDays[index],
        }));

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  thisWeek: {
                    views: thisWeekViews,
                    posts: thisWeekPosts,
                    payout: thisWeekPayout,
                  },
                  lastWeek: {
                    views: lastWeekViews,
                    posts: lastWeekPosts,
                    payout: lastWeekPayout,
                  },
                  growth: {
                    viewsGrowth: Math.round(viewsGrowth * 10) / 10,
                    postsGrowth: Math.round(postsGrowth * 10) / 10,
                    payoutGrowth: Math.round(payoutGrowth * 10) / 10,
                  },
                  creatorId: creatorId || 'all',
                  chartData: chartData,
                  weekLabels: weekLabels,
                  growthPercentage: Math.round(viewsGrowth * 10) / 10,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'get_post_activity': {
        const creators = await loadCreatorsFromSupabase();
        const creatorId = args?.creatorId as string | undefined;
        const creatorName = args?.creatorName as string | undefined;
        const days = (args?.days as number) || 7;

        if (!creatorId && !creatorName) {
          throw new McpError(ErrorCode.InvalidRequest, 'Creator ID or name is required');
        }

        const creator = creatorId
          ? creators.find((c) => c.id === creatorId)
          : findCreator(creators, creatorName || '');

        if (!creator) {
          throw new McpError(
            ErrorCode.InvalidRequest,
            `Creator not found: ${creatorId || creatorName}`
          );
        }

        const now = new Date();
        const daysAgo = new Date(now);
        daysAgo.setDate(now.getDate() - days);
        daysAgo.setHours(0, 0, 0, 0);

        const recentVideos = (creator.videos || []).filter((video) => {
          const timestamp = video.createTime || video.timestamp;
          if (!timestamp) return false;
          const videoDate = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
          return videoDate >= daysAgo;
        });

        const { days: activeDays, dayFlags } = calculatePostActivityForLast7Days(recentVideos);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  creator: {
                    id: creator.id,
                    name: creator.name,
                  },
                  postActivity: {
                    daysActive: activeDays,
                    daysAnalyzed: days,
                    dayFlags,
                    totalPosts: recentVideos.length,
                    averagePostsPerDay: days > 0 ? Math.round((recentVideos.length / days) * 10) / 10 : 0,
                  },
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'get_video_payout_breakdown': {
        const creators = await loadCreatorsFromSupabase();
        const creatorId = args?.creatorId as string;
        const videoId = args?.videoId as string | undefined;
        const shortcode = args?.shortcode as string | undefined;

        if (!creatorId) {
          throw new McpError(ErrorCode.InvalidRequest, 'Creator ID is required');
        }

        const creator = creators.find((c) => c.id === creatorId);
        if (!creator) {
          throw new McpError(ErrorCode.InvalidRequest, `Creator not found: ${creatorId}`);
        }

        const video = (creator.videos || []).find(
          (v) => v.videoId === videoId || v.shortcode === shortcode
        );

        if (!video) {
          throw new McpError(
            ErrorCode.InvalidRequest,
            `Video not found: ${videoId || shortcode}`
          );
        }

        const views = video.views || 0;
        const totalPayout = calculatePayout(views);

        // Calculate week-based breakdown
        const timestamp = video.createTime || video.timestamp;
        let videoWeek = 1;
        if (timestamp) {
          const videoDate = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
          const currentDay = videoDate.getDate();
          videoWeek = Math.min(Math.ceil(currentDay / constants.week.divisor), constants.week.maxWeeksPerMonth);
        }

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  video: {
                    videoId: video.videoId,
                    shortcode: video.shortcode,
                    views,
                    caption: video.caption,
                  },
                  payout: {
                    totalPayout,
                    views,
                    cpmRate: constants.payout.ratePerThousandViews,
                    videoWeek,
                  },
                },
                null,
                2
              ),
            },
          ],
        };
      }

      default:
        throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
    }
  } catch (error) {
    if (error instanceof McpError) {
      throw error;
    }
    throw new McpError(
      ErrorCode.InternalError,
      `Error executing tool ${name}: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

// For Next.js API route, we handle HTTP requests
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { method, params } = body;

    if (method === 'tools/list') {
      const response = await listTools();
      return Response.json(response);
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments || {};
      
      if (!toolName) {
        return Response.json({ error: 'Tool name is required' }, { status: 400 });
      }

      const response = await callTool(toolName, toolArgs);
      return Response.json(response);
    }

    return Response.json({ error: 'Unknown method' }, { status: 400 });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  return Response.json({
    name: 'kalshi-creator-data',
    version: '0.1.0',
    description: 'MCP server for querying Kalshi creator data from Supabase',
  });
}

