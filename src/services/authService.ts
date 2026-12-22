export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  role: 'user' | 'analyst' | 'admin';
  avatarInitials: string;
  createdAt: string;
}

export interface AuthSession {
  user: User;
  token: string;
  expiresAt: number;
}

const SESSION_STORAGE_KEY = 'hidden_emotion_session';
const API_URL = import.meta.env.VITE_API_URL || '/api';

function toUser(payload: any): User {
  const name = payload.name || payload.email.split('@')[0];
  return {
    id: payload.id,
    name,
    username: payload.username || name.toLowerCase().replace(/\s+/g, '.'),
    email: payload.email,
    role: payload.role || 'user',
    avatarInitials: name.split(/\s+/).map((part: string) => part[0]).join('').slice(0, 2).toUpperCase(),
    createdAt: payload.createdAt || new Date().toISOString()
  };
}

function saveSession(payload: any): User {
  const user = toUser(payload.user);
  const session: AuthSession = {
    user,
    token: payload.access_token,
    expiresAt: Date.now() + 8 * 60 * 60 * 1000
  };
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  return user;
}

async function authenticate(path: string, body: Record<string, string>): Promise<User> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  } catch {
    throw new Error('Authentication server is unavailable. Start the backend with: python run_backend.py');
  }
  if (!response.ok) {
    const detail = (await response.json().catch(() => null))?.detail;
    throw new Error(detail || 'Authentication failed. Ensure the FastAPI server is running.');
  }
  return saveSession(await response.json());
}

export function getCurrentSession(): AuthSession | null {
  try {
    const session: AuthSession = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || 'null');
    if (!session || session.expiresAt <= Date.now()) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export async function login(usernameOrEmail: string, password: string): Promise<User> {
  return authenticate('/auth/login', { identity: usernameOrEmail.trim().toLowerCase(), password });
}

export async function signup(
  name: string,
  username: string,
  email: string,
  password: string,
  role: 'user' | 'analyst' | 'admin' = 'user'
): Promise<User> {
  if (!name.trim()) throw new Error('Enter your name.');
  return authenticate('/auth/register', { name: name.trim(), username: username.trim().toLowerCase(), email: email.trim().toLowerCase(), password, role });
}

export function logout(): void {
  localStorage.removeItem(SESSION_STORAGE_KEY);
}

export function getAllUsers(): User[] {
  const session = getCurrentSession();
  return session ? [session.user] : [];
}
