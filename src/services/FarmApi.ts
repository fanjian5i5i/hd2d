import type { PlayerGender, SaveData, UserProfile } from '../game/SaveState';

const TOKEN_STORAGE_KEY = 'hd2d_farm_session_token';

export interface AuthResponse {
  token: string;
  user: UserProfile;
  save: SaveData | null;
  savedAt: string | null;
}

export interface MeResponse {
  user: UserProfile;
  save: SaveData | null;
  savedAt: string | null;
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in private browsing
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  const authToken = token ?? getStoredToken();
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg = typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export async function registerAccount(params: {
  username: string;
  password: string;
  gender: PlayerGender;
  farmName: string;
}): Promise<AuthResponse> {
  const res = await apiRequest<AuthResponse>(
    '/api/register',
    {
      method: 'POST',
      body: JSON.stringify(params),
    },
    null,
  );
  setStoredToken(res.token);
  return res;
}

export async function loginAccount(params: {
  username: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await apiRequest<AuthResponse>(
    '/api/login',
    {
      method: 'POST',
      body: JSON.stringify(params),
    },
    null,
  );
  setStoredToken(res.token);
  return res;
}

export async function fetchCurrentSession(): Promise<MeResponse | null> {
  const token = getStoredToken();
  if (!token) return null;
  try {
    return await apiRequest<MeResponse>('/api/me', { method: 'GET' }, token);
  } catch {
    setStoredToken(null);
    return null;
  }
}

export async function logoutAccount(): Promise<void> {
  const token = getStoredToken();
  if (token) {
    await apiRequest('/api/logout', { method: 'POST' }, token).catch(() => {});
  }
  setStoredToken(null);
}

export async function saveGameState(save: SaveData): Promise<{ ok: boolean; savedAt: string }> {
  return apiRequest<{ ok: boolean; savedAt: string }>('/api/save', {
    method: 'PUT',
    body: JSON.stringify({ save }),
  });
}
