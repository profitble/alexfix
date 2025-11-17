import { NextRequest } from 'next/server';
import { supabase } from '@/lib/supabase';
import type { CommentAssignment } from '@/lib/types';
import { loadCreatorsFromSupabase } from '@/lib/supabase';
import { getFakeAccountUsernames, scrapeTikTokComments, scrapeInstagramComments, addPanelOrder, sendDiscordNotification } from '@/lib/comments';

// Transform database row to CommentAssignment
function transformAssignment(row: any): CommentAssignment {
  return {
    id: row.id,
    creatorId: row.creator_id,
    videoId: row.video_id || undefined,
    videoUrl: row.video_url,
    platform: row.platform,
    fakeAccountUsername: row.fake_account_username,
    status: row.status,
    assignedAt: row.assigned_at,
    commentedAt: row.commented_at || undefined,
    commentText: row.comment_text || undefined,
    commentId: row.comment_id || undefined,
    likesOrderId: row.likes_order_id || undefined,
    createdAt: row.created_at,
  };
}

// Transform CommentAssignment to database row
function transformToDb(assignment: Partial<CommentAssignment>): any {
  return {
    id: assignment.id,
    creator_id: assignment.creatorId,
    video_id: assignment.videoId || null,
    video_url: assignment.videoUrl,
    platform: assignment.platform,
    fake_account_username: assignment.fakeAccountUsername,
    status: assignment.status,
    assigned_at: assignment.assignedAt,
    commented_at: assignment.commentedAt || null,
    comment_text: assignment.commentText || null,
    comment_id: assignment.commentId || null,
    likes_order_id: assignment.likesOrderId || null,
    created_at: assignment.createdAt,
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const platform = searchParams.get('platform');
    const creatorId = searchParams.get('creator_id');
    const dateRange = searchParams.get('date_range') || 'this-week';

    let query = supabase
      .from('comment_assignments')
      .select('*')
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }
    if (platform) {
      query = query.eq('platform', platform);
    }
    if (creatorId) {
      query = query.eq('creator_id', creatorId);
    }

    // Filter by date range if needed
    if (dateRange === 'this-week') {
      const today = new Date();
      const dayOfWeek = today.getDay();
      const mondayOffset = dayOfWeek === 0 ? -6 : dayOfWeek === 1 ? 0 : 1 - dayOfWeek;
      const monday = new Date(today);
      monday.setDate(today.getDate() + mondayOffset);
      monday.setHours(0, 0, 0, 0);
      query = query.gte('created_at', monday.toISOString());
    } else if (dateRange === 'last-week') {
      const today = new Date();
      const dayOfWeek = today.getDay();
      const mondayOffset = dayOfWeek === 0 ? -6 : dayOfWeek === 1 ? 0 : 1 - dayOfWeek;
      const lastMonday = new Date(today);
      lastMonday.setDate(today.getDate() + mondayOffset - 7);
      lastMonday.setHours(0, 0, 0, 0);
      const lastSunday = new Date(lastMonday);
      lastSunday.setDate(lastMonday.getDate() + 6);
      lastSunday.setHours(23, 59, 59, 999);
      query = query.gte('created_at', lastMonday.toISOString()).lte('created_at', lastSunday.toISOString());
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    const assignments = (data || []).map(transformAssignment);

    return new Response(
      JSON.stringify({ assignments }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Failed to fetch assignments:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch assignments' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;

    if (action === 'auto-assign') {
      // Auto-assign logic: find videos that need 10 comments
      const creators = await loadCreatorsFromSupabase();
      const fakeUsernames = await getFakeAccountUsernames();

      if (fakeUsernames.length === 0) {
        return new Response(
          JSON.stringify({ error: 'No fake account usernames configured' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const assignments: CommentAssignment[] = [];

      for (const creator of creators) {
        if (!creator.videos || creator.videos.length === 0) continue;

        for (const video of creator.videos) {
          // Check if video already has 10 assignments
          const { data: existing } = await supabase
            .from('comment_assignments')
            .select('id')
            .eq('creator_id', creator.id)
            .eq('video_id', video.videoId || video.shortcode || '');

          const existingCount = existing?.length || 0;
          if (existingCount >= 10) continue;

          // Determine platform
          const platform = video.createTime !== undefined ? 'tiktok' : 'instagram';
          let videoUrl = '';
          if (platform === 'tiktok' && video.videoId) {
            const tiktokHandle = creator.tiktokUrl.match(/@?([^/?]+)/)?.[1] || 'user';
            videoUrl = `https://www.tiktok.com/@${tiktokHandle}/video/${video.videoId}`;
          } else if (platform === 'instagram' && video.shortcode) {
            videoUrl = `https://www.instagram.com/p/${video.shortcode}/`;
          } else {
            videoUrl = platform === 'tiktok' ? creator.tiktokUrl : creator.instagramUrl;
          }

          // Assign 10 fake accounts (round-robin)
          const needed = 10 - existingCount;
          for (let i = 0; i < needed; i++) {
            const usernameIndex = (existingCount + i) % fakeUsernames.length;
            const fakeUsername = fakeUsernames[usernameIndex];

            const assignment: CommentAssignment = {
              id: `assignment-${Date.now()}-${i}`,
              creatorId: creator.id,
              videoId: video.videoId || video.shortcode,
              videoUrl,
              platform,
              fakeAccountUsername: fakeUsername,
              status: 'pending',
              assignedAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            };

            const dbRow = transformToDb(assignment);
            const { error } = await supabase
              .from('comment_assignments')
              .insert(dbRow);

            if (!error) {
              assignments.push(assignment);
            }
          }

          // Send Discord notification
          await sendDiscordNotification(
            `New video posted by ${creator.name}!\n` +
            `Platform: ${platform}\n` +
            `Video: ${videoUrl}\n` +
            `10 comments assigned to fake accounts.`
          );
        }
      }

      return new Response(
        JSON.stringify({ assignments, count: assignments.length }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    } else {
      // Create manual assignment
      const assignment: CommentAssignment = {
        id: body.id || `assignment-${Date.now()}`,
        creatorId: body.creatorId,
        videoId: body.videoId,
        videoUrl: body.videoUrl,
        platform: body.platform,
        fakeAccountUsername: body.fakeAccountUsername,
        status: body.status || 'pending',
        assignedAt: body.assignedAt || new Date().toISOString(),
        createdAt: body.createdAt || new Date().toISOString(),
      };

      const dbRow = transformToDb(assignment);
      const { data, error } = await supabase
        .from('comment_assignments')
        .insert(dbRow)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return new Response(
        JSON.stringify({ assignment: transformAssignment(data) }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
  } catch (error) {
    console.error('Failed to create assignment:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to create assignment' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, action } = body;

    if (action === 'check-comments') {
      // Trigger Apify scraper to check comments
      const { data: assignment } = await supabase
        .from('comment_assignments')
        .select('*')
        .eq('id', id)
        .single();

      if (!assignment) {
        return new Response(
          JSON.stringify({ error: 'Assignment not found' }),
          { status: 404, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const comments = assignment.platform === 'tiktok'
        ? await scrapeTikTokComments(assignment.video_url)
        : await scrapeInstagramComments(assignment.video_url);

      // Find matching comment by username
      const matchingComment = comments.find(
        (c) => c.username.toLowerCase() === assignment.fake_account_username.toLowerCase()
      );

      if (matchingComment) {
        const { data: updated, error } = await supabase
          .from('comment_assignments')
          .update({
            comment_id: matchingComment.commentId,
            commented_at: new Date().toISOString(),
            comment_text: matchingComment.text,
            status: 'verified',
          })
          .eq('id', id)
          .select()
          .single();

        if (error) throw error;

        return new Response(
          JSON.stringify({
            assignment: transformAssignment(updated),
            comment: matchingComment,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      } else {
        return new Response(
          JSON.stringify({
            assignment: transformAssignment(assignment),
            comment: null,
            message: 'Comment not found',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
    } else if (action === 'bot-likes') {
      // Trigger MoreThanPanel API to bot likes
      const { serviceId, quantity } = body;
      const { data: assignment } = await supabase
        .from('comment_assignments')
        .select('*')
        .eq('id', id)
        .single();

      if (!assignment) {
        return new Response(
          JSON.stringify({ error: 'Assignment not found' }),
          { status: 404, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (!assignment.comment_id) {
        return new Response(
          JSON.stringify({ error: 'Comment ID not found. Please check comments first.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      // Construct comment URL for MoreThanPanel
      const commentUrl = assignment.platform === 'tiktok'
        ? `${assignment.video_url}#comment-${assignment.comment_id}`
        : `${assignment.video_url}#comment-${assignment.comment_id}`;

      const orderResult = await addPanelOrder(serviceId, commentUrl, quantity);

      const { data: updated, error } = await supabase
        .from('comment_assignments')
        .update({
          likes_order_id: String(orderResult.order),
          status: 'likes_botted',
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      return new Response(
        JSON.stringify({
          assignment: transformAssignment(updated),
          orderId: orderResult.order,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    } else {
      // Regular update
      const updateData: any = {};
      if (body.status !== undefined) updateData.status = body.status;
      if (body.commentText !== undefined) updateData.comment_text = body.commentText;
      if (body.commentId !== undefined) updateData.comment_id = body.commentId;
      if (body.commentedAt !== undefined) updateData.commented_at = body.commentedAt;

      const { data, error } = await supabase
        .from('comment_assignments')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      return new Response(
        JSON.stringify({ assignment: transformAssignment(data) }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
  } catch (error) {
    console.error('Failed to update assignment:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to update assignment' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return new Response(
        JSON.stringify({ error: 'Assignment ID required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const { error } = await supabase
      .from('comment_assignments')
      .delete()
      .eq('id', id);

    if (error) {
      throw error;
    }

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Failed to delete assignment:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to delete assignment' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

