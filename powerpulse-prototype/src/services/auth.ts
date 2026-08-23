export type AuthUser = {
  id: string;
  name: string;
  email: string;
  isFromKosovo: boolean;
};

export type AuthResponse = {
  user?: AuthUser;
  token?: string;
  requiresEmailConfirmation?: boolean;
};

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

function getConfig() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env.');
  }
  return { url: SUPABASE_URL.replace(/\/$/, ''), key: SUPABASE_ANON_KEY };
}

function toAuthUser(user: any): AuthUser {
  return {
    id: user.id,
    name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'PowerPulse user',
    email: user.email,
    isFromKosovo: Boolean(user.user_metadata?.is_from_kosovo),
  };
}

async function request(path: string, body: Record<string, unknown> = {}, headers: Record<string, string> = {}, method = 'POST') {
  const config = getConfig();
  let response: Response;
  try {
    response = await fetch(`${config.url}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', apikey: config.key, ...headers },
      ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error('Cannot reach Supabase. Check your internet connection and Supabase URL.');
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error_description || result.msg || result.message || 'Authentication failed.');
  return result;
}

export async function register(input: { name: string; email: string; password: string; isFromKosovo: boolean }): Promise<AuthResponse> {
  const result = await request(`/auth/v1/signup?redirect_to=${encodeURIComponent('powerpulse://auth/callback')}`, {
    email: input.email,
    password: input.password,
    data: { full_name: input.name, is_from_kosovo: input.isFromKosovo },
  });
  if (!result.access_token) {
    return { requiresEmailConfirmation: true };
  }
  return { user: toAuthUser(result.user), token: result.access_token };
}

export async function login(input: { email: string; password: string }): Promise<AuthResponse> {
  const result = await request('/auth/v1/token?grant_type=password', input);
  return { user: toAuthUser(result.user), token: result.access_token };
}

export async function userFromAccessToken(token: string): Promise<AuthUser> {
  const result = await request('/auth/v1/user', {}, { Authorization: `Bearer ${token}` }, 'GET');
  return toAuthUser(result);
}
