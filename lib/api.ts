const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://gyznucswehgrffjhhjxq.supabase.co'
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5em51Y3N3ZWhncmZmamhoanhxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjIyMzcwNzQsImV4cCI6MjA3NzgxMzA3NH0.qwcD7tSlqk7XHp3E-hHJNRRTscic-1bDjg7UpIDV2uU'
export const FUNCTIONS_URL = `${SUPABASE_URL}/functions/v1`

export const getHeaders = () => ({
  'Content-Type': 'application/json',
  'apikey': SUPABASE_ANON_KEY,
  'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
})

export async function safeFetch(url: string, options: RequestInit = {}): Promise<Response> {
  return fetch(url, {
      ...options,
      headers: {
        ...getHeaders(),
        ...options.headers,
      },
    })
}

