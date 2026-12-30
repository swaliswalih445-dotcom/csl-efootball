import type {
  AuthStatus,
  BracketMatchKey,
  BracketSlotId,
  GroupId,
  LeagueState,
  MatchStage,
  MatchStatus,
  WebsiteImageSlot,
} from '../shared/types';

// Admin bearer token held strictly in memory (never stored in localStorage/sessionStorage).
let memoryAdminToken: string | null = null;

export function setAdminToken(token: string | null): void {
  memoryAdminToken = token;
}

export function getAdminToken(): string | null {
  return memoryAdminToken;
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (memoryAdminToken) {
    headers['Authorization'] = `Bearer ${memoryAdminToken}`;
  }
  return headers;
}

async function handleJson<T>(res: Response): Promise<T> {
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const errMsg =
      payload && typeof payload === 'object' && 'error' in payload && typeof (payload as { error: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return payload as T;
}

export async function fetchLeagueState(): Promise<LeagueState> {
  const res = await fetch('/api/state', { headers: authHeaders() });
  return handleJson<LeagueState>(res);
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const res = await fetch('/api/auth/status', { headers: authHeaders() });
  return handleJson<AuthStatus>(res);
}

export async function setupAdminPassword(password: string): Promise<{ token: string; authenticated: boolean }> {
  const res = await fetch('/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await handleJson<{ token: string; authenticated: boolean }>(res);
  setAdminToken(data.token);
  return data;
}

export async function loginAdmin(password: string): Promise<{ token: string; authenticated: boolean }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await handleJson<{ token: string; authenticated: boolean }>(res);
  setAdminToken(data.token);
  return data;
}

export async function logoutAdmin(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', headers: authHeaders() });
  setAdminToken(null);
}

// Optimize images client-side before uploading (preserves format compatibility & fast loading).
export async function optimizeImageFile(file: File, maxDimension = 1280, quality = 0.86): Promise<File> {
  if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type.toLowerCase())) {
    throw new Error('Only JPG, JPEG, PNG, and WEBP images are supported.');
  }
  if (file.size <= 350 * 1024) {
    return file;
  }
  return new Promise<File>((resolve) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        const scale = Math.min(maxDimension / width, maxDimension / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outputType = file.type === 'image/png' ? 'image/webp' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const ext = outputType === 'image/webp' ? 'webp' : 'jpg';
          const baseName = file.name.replace(/\.[^/.]+$/, '');
          resolve(new File([blob], `${baseName}.${ext}`, { type: outputType }));
        },
        outputType,
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve(file);
    };
    img.src = objUrl;
  });
}

export function uploadImageWithProgress(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ url: string; filename: string; size: number; mime: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload', true);
    if (memoryAdminToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${memoryAdminToken}`);
    }
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100);
          resolve(json);
        } else {
          reject(new Error(json?.error || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during upload.'));
    const formData = new FormData();
    formData.append('image', file);
    xhr.send(formData);
  });
}

export async function createPlayer(input: {
  code: string;
  name: string;
  groupId: GroupId;
  seed: number;
  tagline?: string;
  photoUrl?: string | null;
  teamImageUrl?: string | null;
}): Promise<LeagueState> {
  const res = await fetch('/api/players', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(input),
  });
  return handleJson<LeagueState>(res);
}

export async function updatePlayer(
  id: string,
  input: Partial<{
    code: string;
    name: string;
    groupId: GroupId;
    seed: number;
    tagline: string;
    photoUrl: string | null;
    teamImageUrl: string | null;
    swapWithPlayerId: string;
  }>
): Promise<LeagueState> {
  const res = await fetch(`/api/players/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(input),
  });
  return handleJson<LeagueState>(res);
}

export async function savePlayerImage(id: string, url: string): Promise<LeagueState> {
  const res = await fetch(`/api/players/${encodeURIComponent(id)}/image`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ url }),
  });
  return handleJson<LeagueState>(res);
}

export async function deletePlayerImage(id: string): Promise<LeagueState> {
  const res = await fetch(`/api/players/${encodeURIComponent(id)}/image`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  return handleJson<LeagueState>(res);
}

export async function savePlayerTeamImage(id: string, url: string): Promise<LeagueState> {
  const res = await fetch(`/api/players/${encodeURIComponent(id)}/team-image`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ url }),
  });
  return handleJson<LeagueState>(res);
}

export async function deletePlayerTeamImage(id: string): Promise<LeagueState> {
  const res = await fetch(`/api/players/${encodeURIComponent(id)}/team-image`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  return handleJson<LeagueState>(res);
}

export async function deletePlayer(id: string): Promise<LeagueState> {
  const res = await fetch(`/api/players/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  return handleJson<LeagueState>(res);
}

export async function updateGroup(
  id: GroupId,
  input: Partial<{ name: string; subtitle: string; imageUrl: string | null }>
): Promise<LeagueState> {
  const res = await fetch(`/api/groups/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(input),
  });
  return handleJson<LeagueState>(res);
}

export async function createMatch(input: {
  label: string;
  stage: MatchStage;
  groupId?: GroupId | null;
  player1Id: string;
  player2Id: string;
  date: string;
  time: string;
  notes?: string;
}): Promise<LeagueState> {
  const res = await fetch('/api/matches', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(input),
  });
  return handleJson<LeagueState>(res);
}

export async function updateMatch(
  id: string,
  input: Partial<{
    label: string;
    date: string;
    time: string;
    player1Id: string | null;
    player2Id: string | null;
    status: MatchStatus;
    notes: string;
  }>
): Promise<LeagueState> {
  const res = await fetch(`/api/matches/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(input),
  });
  return handleJson<LeagueState>(res);
}

export async function saveMatchResult(
  id: string,
  input: {
    score1: number | null;
    score2: number | null;
    penalty1?: number | null;
    penalty2?: number | null;
    status: MatchStatus;
  }
): Promise<LeagueState> {
  const res = await fetch(`/api/matches/${encodeURIComponent(id)}/result`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(input),
  });
  return handleJson<LeagueState>(res);
}

export async function deleteMatch(id: string): Promise<LeagueState> {
  const res = await fetch(`/api/matches/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  return handleJson<LeagueState>(res);
}

export async function saveSiteImage(slot: WebsiteImageSlot, url: string): Promise<LeagueState> {
  const res = await fetch(`/api/site-images/${encodeURIComponent(slot)}`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ url }),
  });
  return handleJson<LeagueState>(res);
}

export async function deleteSiteImage(slot: WebsiteImageSlot): Promise<LeagueState> {
  const res = await fetch(`/api/site-images/${encodeURIComponent(slot)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  return handleJson<LeagueState>(res);
}

export async function resetTournament(): Promise<LeagueState> {
  const res = await fetch('/api/tournament/reset', {
    method: 'POST',
    headers: authHeaders(),
  });
  return handleJson<LeagueState>(res);
}

export async function updateBracketSlot(
  slotId: BracketSlotId,
  playerId: string | null
): Promise<LeagueState> {
  const res = await fetch('/api/bracket/slot', {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ slotId, playerId }),
  });
  return handleJson<LeagueState>(res);
}

export async function updateBracketMatch(
  key: BracketMatchKey,
  input: {
    score1: number | null;
    score2: number | null;
    date: string;
    time: string;
    notes?: string;
    winnerId?: string | null;
    advanceToSlot?: BracketSlotId | null;
  }
): Promise<LeagueState> {
  const res = await fetch(`/api/bracket/match/${encodeURIComponent(key)}`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(input),
  });
  return handleJson<LeagueState>(res);
}

export async function resetManualBracket(): Promise<LeagueState> {
  const res = await fetch('/api/bracket/reset', {
    method: 'POST',
    headers: authHeaders(),
  });
  return handleJson<LeagueState>(res);
}
