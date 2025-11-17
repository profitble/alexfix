import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const ENSEMBLE_API_TOKEN = Deno.env.get('ENSEMBLE_API_TOKEN') || ''
const ENSEMBLE_API_BASE = 'https://ensembledata.com/apis'

async function fetchWithTimeout(url: string, options: RequestInit, ms: number = 130000): Promise<Response> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), ms)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timeout)
  }
}

function mergeStatus(a: 'SUCCESS' | 'PARTIAL' | 'FAILED', b: 'SUCCESS' | 'PARTIAL' | 'FAILED'): 'SUCCESS' | 'PARTIAL' | 'FAILED' {
  if (a === 'FAILED' && b === 'FAILED') return 'FAILED'
  if (a === 'SUCCESS' && b === 'SUCCESS') return 'SUCCESS'
  return 'PARTIAL'
}

async function getTiktokStats(username: string, startDate?: string): Promise<{ status: 'SUCCESS' | 'PARTIAL' | 'FAILED', stats?: any, videos?: any[] }> {
  if (!ENSEMBLE_API_TOKEN) {
    return { status: 'FAILED' }
  }

  try {
    const cleanUsername = username.replace('@', '')

    const profileUrl = new URL(`${ENSEMBLE_API_BASE}/tt/user/info`)
    profileUrl.searchParams.set('username', cleanUsername)
    profileUrl.searchParams.set('token', ENSEMBLE_API_TOKEN)

    const profileResponse = await fetchWithTimeout(
      profileUrl.toString(),
      { method: 'GET' },
      130000
    )

    if (!profileResponse.ok) {
      if (profileResponse.status === 429) {
        return { status: 'FAILED' }
      }
      if (profileResponse.status === 503 || profileResponse.status === 491) {
        return { status: 'FAILED' }
      }
      return { status: 'FAILED' }
    }

    const profileData = await profileResponse.json()
    if (!profileData?.data) {
      return { status: 'FAILED' }
    }

    const user = profileData.data.user
    const stats = profileData.data.stats

    const postsUrl = new URL(`${ENSEMBLE_API_BASE}/tt/user/posts`)
    postsUrl.searchParams.set('username', cleanUsername)
    postsUrl.searchParams.set('depth', '10')
    postsUrl.searchParams.set('token', ENSEMBLE_API_TOKEN)

    const postsResponse = await fetchWithTimeout(
      postsUrl.toString(),
      { method: 'GET' },
      130000
    )

    let videos: any[] = []
    if (postsResponse.ok) {
      const postsData = await postsResponse.json()
      if (postsData?.data && Array.isArray(postsData.data)) {
        videos = postsData.data.map((post: any) => ({
          views: post.statistics?.play_count || 0,
          likes: post.statistics?.digg_count || 0,
          shares: post.statistics?.share_count || 0,
          comments: post.statistics?.comment_count || 0,
          videoUrl: post.video?.play_addr?.url_list?.[0] || null,
          createTime: post.create_time || null,
          videoId: post.aweme_id || post.id || null,
          thumbnailUrl: post.video?.cover?.url_list?.[0] || post.video?.origin_cover?.url_list?.[0] || null,
          caption: post.desc || null,
        }))

        if (startDate) {
          const startDateObj = new Date(startDate)
          videos = videos.filter((video: any) => {
            if (!video.createTime) return false
            const videoDate = new Date(video.createTime * 1000)
            return videoDate >= startDateObj
          })
        }
      }
    }

    return {
      status: videos.length > 0 ? 'SUCCESS' : 'PARTIAL',
      stats: {
        fans: stats?.followerCount || stats?.follower_count || 0,
        following: stats?.followingCount || stats?.following_count || 0,
        heart: stats?.heartCount || stats?.heart || stats?.total_favorited || 0,
        videoCount: stats?.videoCount || stats?.aweme_count || 0,
        diggCount: stats?.diggCount || 0,
        playCount: 0,
        profilePicUrl: user?.avatar_larger?.url_list?.[0] || user?.avatar_medium?.url_list?.[0] || user?.avatar_thumb?.url_list?.[0] || null,
      },
      videos
    }
  } catch (error: any) {
    return { status: 'FAILED' }
  }
}

async function getInstagramStats(username: string, startDate?: string): Promise<{ status: 'SUCCESS' | 'PARTIAL' | 'FAILED', stats?: any, videos?: any[] }> {
  if (!ENSEMBLE_API_TOKEN) {
    return { status: 'FAILED' }
  }

  try {
    const cleanUsername = username.replace('@', '')

    const detailedUrl = new URL(`${ENSEMBLE_API_BASE}/instagram/user/detailed-info`)
    detailedUrl.searchParams.set('username', cleanUsername)
    detailedUrl.searchParams.set('token', ENSEMBLE_API_TOKEN)

    const detailedResponse = await fetchWithTimeout(
      detailedUrl.toString(),
      { method: 'GET' },
      130000
    )

    if (!detailedResponse.ok) {
      if (detailedResponse.status === 429) {
        return { status: 'FAILED' }
      }
      if (detailedResponse.status === 503 || detailedResponse.status === 491) {
        return { status: 'FAILED' }
      }
      return { status: 'FAILED' }
    }

    const detailedData = await detailedResponse.json()
    if (!detailedData?.data) {
      return { status: 'FAILED' }
    }

    const profile = detailedData.data
    let posts: any[] = []

    if (profile.edge_owner_to_timeline_media?.edges) {
      posts = profile.edge_owner_to_timeline_media.edges.map((edge: any) => {
        const node = edge.node
        return {
          views: node.is_video ? (node.video_view_count || node.edge_liked_by?.count || 0) : 0,
          likes: node.edge_liked_by?.count || 0,
          comments: node.edge_media_to_comment?.count || 0,
          videoUrl: node.display_url || null,
          timestamp: node.taken_at_timestamp || null,
          shortcode: node.shortcode || null,
          thumbnailUrl: node.display_url || node.thumbnail_src || null,
          caption: node.edge_media_to_caption?.edges?.[0]?.node?.text || null,
        }
      })
    }

    const userInfoUrl = new URL(`${ENSEMBLE_API_BASE}/instagram/user/info`)
    userInfoUrl.searchParams.set('username', cleanUsername)
    userInfoUrl.searchParams.set('token', ENSEMBLE_API_TOKEN)

    const userInfoResponse = await fetchWithTimeout(
      userInfoUrl.toString(),
      { method: 'GET' },
      10000
    )

    if (userInfoResponse.ok) {
      const userInfoData = await userInfoResponse.json()
      const userId = userInfoData?.data?.pk

      if (userId) {
        const reelsUrl = new URL(`${ENSEMBLE_API_BASE}/instagram/user/reels`)
        reelsUrl.searchParams.set('user_id', userId.toString())
        reelsUrl.searchParams.set('depth', '10')
        reelsUrl.searchParams.set('token', ENSEMBLE_API_TOKEN)

        const reelsResponse = await fetchWithTimeout(
          reelsUrl.toString(),
          { method: 'GET' },
          130000
        )

        if (reelsResponse.ok) {
          const reelsData = await reelsResponse.json()
          if (reelsData?.data?.items) {
            const reels = reelsData.data.items.map((item: any) => ({
              views: item.view_count || item.play_count || 0,
              likes: item.like_count || 0,
              thumbnailUrl: item.image_versions2?.candidates?.[0]?.url || item.cover_media?.cropped_image_version?.url || null,
              caption: item.caption?.text || item.caption_text || null,
              comments: item.comment_count || 0,
              videoUrl: null,
              timestamp: item.taken_at || null,
              shortcode: item.code || item.shortcode || null,
            }))
            posts = [...posts, ...reels]
          }
        }
      }
    }

    if (startDate) {
      const startDateObj = new Date(startDate)
      posts = posts.filter((post: any) => {
        if (!post.timestamp) return false
        const postDate = new Date(post.timestamp * 1000)
        return postDate >= startDateObj
      })
    }

    return {
      status: 'SUCCESS',
      stats: {
        followersCount: profile.edge_followed_by?.count || 0,
        followsCount: profile.edge_follow?.count || 0,
        postsCount: profile.edge_owner_to_timeline_media?.count || 0,
        profilePicUrl: profile.profile_pic_url_hd || profile.profile_pic_url || null,
      },
      videos: posts
    }
  } catch (error: any) {
    return { status: 'FAILED' }
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const creatorId = url.searchParams.get('creatorId')
    
    let creators = []
    let supabase = null
    
    if (req.method === 'POST') {
      const body = await req.json()
      
      if (body.instagram_url || body.tiktok_url) {
        creators = [{
          id: 'temp',
          instagram_url: body.instagram_url,
          tiktok_url: body.tiktok_url,
          total_views: 0,
          peak_views: 0,
          start_date: body.start_date,
        }]
      }
    } else {
      supabase = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      )
      
      let query = supabase.from('creators').select('id, instagram_url, tiktok_url, total_views, peak_views')
      
      if (creatorId) {
        query = query.eq('id', creatorId)
      }

      const { data, error } = await query
      
      if (error) throw error
      if (!data || data.length === 0) {
        return new Response(
          JSON.stringify({ message: 'No creators found' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
      
      creators = data
    }

    const results = []

    for (const creator of creators) {
      let views = 0
      let peakViews = creator.peak_views || 0
      let tiktokStats = null
      let instagramStats = null
      let tiktokVideos: any[] = []
      let tiktokStatus: 'SUCCESS' | 'PARTIAL' | 'FAILED' | null = null
      let instagramStatus: 'SUCCESS' | 'PARTIAL' | 'FAILED' | null = null

      const startDate = creator.start_date || null

      if (creator.tiktok_url) {
        const tiktokMatch = creator.tiktok_url.match(/tiktok\.com\/@([^/?]+)/)
        if (tiktokMatch) {
          const tiktokResult = await getTiktokStats(tiktokMatch[1], startDate)
          tiktokStatus = tiktokResult.status
          if (tiktokResult.status === 'SUCCESS' && tiktokResult.stats) {
            tiktokStats = tiktokResult.stats
            tiktokVideos = tiktokResult.videos || []
          }
        }
      }

      let instagramVideos: any[] = []
      if (creator.instagram_url) {
        const instagramMatch = creator.instagram_url.match(/instagram\.com\/([^/?]+)/)
        if (instagramMatch) {
          const instagramResult = await getInstagramStats(instagramMatch[1], startDate)
          instagramStatus = instagramResult.status
          if (instagramResult.status === 'SUCCESS' && instagramResult.stats) {
            instagramStats = instagramResult.stats
            instagramVideos = instagramResult.videos || []
          }
        }
      }

      const allVideos = [...tiktokVideos, ...instagramVideos]
      const totalVideoViews = allVideos.reduce((sum, video) => {
        const videoViews = video.views || 0
        if (videoViews > 0 && sum + videoViews > Number.MAX_SAFE_INTEGER) {
          return Number.MAX_SAFE_INTEGER
        }
        return sum + videoViews
      }, 0)
      views = Math.max(0, totalVideoViews)

      let overallStatus: 'SUCCESS' | 'PARTIAL' | 'FAILED' = 'SUCCESS'
      if (tiktokStatus && instagramStatus) {
        overallStatus = mergeStatus(tiktokStatus, instagramStatus)
      } else if (tiktokStatus) {
        overallStatus = tiktokStatus
      } else if (instagramStatus) {
        overallStatus = instagramStatus
      }

      if (tiktokStats || instagramStats) {
        peakViews = Math.max(peakViews, views)
      }

      if (creator.id !== 'temp' && supabase) {
        const { error: updateError } = await supabase
          .from('creators')
          .update({
            total_views: views,
            peak_views: peakViews,
            videos: allVideos,
          })
          .eq('id', creator.id)

        if (updateError) {
          results.push({ creatorId: creator.id, error: updateError.message, status: 'FAILED' })
        } else {
          await supabase
            .from('creator_views_trend')
            .insert({
              creator_id: creator.id,
              value: views,
            })
        }
      }

      results.push({ 
        creatorId: creator.id, 
        success: overallStatus !== 'FAILED', 
        status: overallStatus,
        tiktokStatus,
        instagramStatus,
        views, 
        peakViews,
        tiktokStats: tiktokStats ? {
          ...tiktokStats,
          videos: tiktokVideos
        } : null,
        instagramStats: instagramStats ? {
          ...instagramStats,
          profilePicUrl: instagramStats.profilePicUrl
        } : null
      })
    }

    return new Response(
      JSON.stringify({ results, processed: results.length }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
