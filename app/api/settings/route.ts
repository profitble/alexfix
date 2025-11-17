import { NextRequest } from 'next/server';
import { supabase } from '@/lib/supabase';

interface Settings {
  id: string;
  project_name: string;
  profile_picture_url: string | null;
  brand_colors: {
    green: string;
    red: string;
    blue: string;
  };
  payout_rate_per_thousand: number;
  user_email: string | null;
  comment_account_usernames?: string[];
  created_at: string;
  updated_at: string;
}

export async function GET(req: NextRequest) {
  try {
    const { data: settings, error } = await supabase
      .from('settings')
      .select('*')
      .eq('id', 'default')
      .single();

    if (error) {
      // If no settings exist (PGRST116) or table doesn't exist (42P01), return defaults
      if (error.code === 'PGRST116' || error.code === '42P01' || error.message?.includes('does not exist')) {
        return new Response(
          JSON.stringify({
            id: 'default',
            project_name: 'Kalshi UGC',
            profile_picture_url: null,
            brand_colors: {
              green: '#28954a',
              red: '#ea2258',
              blue: '#1754D8',
            },
            payout_rate_per_thousand: 2,
            user_email: null,
            comment_account_usernames: [],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      // Log the error but still return defaults
      console.error('Settings fetch error:', error);
      return new Response(
        JSON.stringify({
          id: 'default',
          project_name: 'Kalshi UGC',
          profile_picture_url: null,
          brand_colors: {
            green: '#28954a',
            red: '#ea2258',
            blue: '#1754D8',
          },
          payout_rate_per_thousand: 2,
          user_email: null,
          comment_account_usernames: [],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify(settings),
      { 
        status: 200, 
        headers: { 
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        } 
      }
    );
  } catch (error) {
    console.error('Failed to fetch settings:', error);
    // Always return defaults instead of error
    return new Response(
      JSON.stringify({
        id: 'default',
        project_name: 'Kalshi UGC',
        profile_picture_url: null,
        brand_colors: {
          green: '#28954a',
          red: '#ea2258',
          blue: '#1754D8',
        },
        payout_rate_per_thousand: 2,
        user_email: null,
        comment_account_usernames: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as Partial<Settings>;
    
    const updateData: Partial<Settings> = {
      updated_at: new Date().toISOString(),
    };

    if (body.project_name !== undefined) {
      updateData.project_name = body.project_name;
    }
    if (body.profile_picture_url !== undefined) {
      updateData.profile_picture_url = body.profile_picture_url;
    }
    if (body.brand_colors !== undefined) {
      updateData.brand_colors = body.brand_colors;
    }
    if (body.payout_rate_per_thousand !== undefined) {
      updateData.payout_rate_per_thousand = body.payout_rate_per_thousand;
    }
    if (body.user_email !== undefined) {
      updateData.user_email = body.user_email;
    }
    if (body.comment_account_usernames !== undefined) {
      updateData.comment_account_usernames = body.comment_account_usernames;
    }

    const { data, error } = await supabase
      .from('settings')
      .upsert({
        id: 'default',
        ...updateData,
      }, {
        onConflict: 'id'
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return new Response(
      JSON.stringify(data),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Failed to update settings:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to update settings' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

