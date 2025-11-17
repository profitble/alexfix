export interface Settings {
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
  comment_account_usernames?: string[]; // Array of 10 fake account usernames
  created_at: string;
  updated_at: string;
}

const defaultSettings: Settings = {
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
};

export async function loadSettingsFromAPI(): Promise<Settings> {
  try {
    const res = await fetch('/api/settings', {
      cache: 'no-store',
    });
    
    // Even if res.ok is false, try to parse the response
    // The API should always return valid settings (defaults if needed)
    const data = await res.json();
    
    // If the response has an error field but we got data, still use defaults
    if (data.error && !data.id) {
      console.warn('Settings API returned error, using defaults:', data.error);
      return defaultSettings;
    }
    
    return data;
  } catch (error) {
    // Network errors or JSON parse errors - return defaults silently
    console.warn('Failed to load settings, using defaults:', error);
    return defaultSettings;
  }
}

export async function saveSettingsToAPI(settings: Partial<Settings>): Promise<Settings> {
  const res = await fetch('/api/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error('Failed to save settings');
  }

  const data = await res.json();
  return data;
}

