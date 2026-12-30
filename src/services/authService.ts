import { authApi, getApiToken, setApiToken } from '@/services/api';
import type { AvatarTheme, CustomerProfileDraft } from '@/utils/customerProfileUtils';

export type UserRole = 'customer' | 'fisherman';

export type AuthUser = {
  id: string;
  fullName: string;
  phone: string;
  role: UserRole;
  email?: string;
  city?: string;
  address?: string;
  avatarTheme?: AvatarTheme;
  phoneVerified?: boolean;
};

export type CustomerProfileSnapshot = CustomerProfileDraft & { role: 'customer' };

const STORAGE_KEY = 'fishmate_auth_session_v1';

let activeSession: AuthUser | null = null;
let pendingResetPhone: string | null = null;
let pendingResetOtp: string | null = null;
let lastDevOtp: string | null = null;

function mapApiUser(raw: any): AuthUser {
  const customerProfile = raw?.customer_profile;
  return {
    id: String(raw?.id ?? ''),
    fullName: String(raw?.full_name ?? raw?.name ?? ''),
    phone: String(raw?.phone ?? ''),
    role: raw?.role === 'fisherman' ? 'fisherman' : 'customer',
    email: raw?.email ?? '',
    city: customerProfile?.city ?? raw?.city ?? '',
    address: customerProfile?.address ?? raw?.address ?? '',
    avatarTheme: (customerProfile?.avatar_theme ?? raw?.avatar_theme ?? 'aqua') as AvatarTheme,
    phoneVerified: Boolean(raw?.phone_verified ?? raw?.phone_verified_at),
  };
}

function persistSession(token: string | null, user: AuthUser | null) {
  try {
    const ls = (globalThis as any)?.localStorage;
    if (!ls) return;
    if (token && user) {
      ls.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
    } else {
      ls.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in non-browser runtimes
  }
}

function hydrateSessionFromStorage() {
  if (activeSession && getApiToken()) return;
  try {
    const ls = (globalThis as any)?.localStorage;
    if (!ls) return;
    const raw = ls.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed?.user) {
      setApiToken(parsed.token);
      activeSession = parsed.user;
    }
  } catch {
    // Ignore invalid storage
  }
}

hydrateSessionFromStorage();

export function normalizePhone(raw: string): string {
  const value = raw.replace(/[\s()-]/g, '');
  if (value.startsWith('+94')) return '0' + value.slice(3);
  if (value.startsWith('94') && value.length === 11) return '0' + value.slice(2);
  return value;
}

export function validPhone(phone: string): boolean {
  return /^07\d{8}$/.test(normalizePhone(phone));
}

export function maskPhone(phone: string): string {
  const normalized = normalizePhone(phone);
  return normalized.length > 4
    ? `${normalized.slice(0, 3)} ••• ${normalized.slice(-4)}`
    : normalized;
}

export function getSession(): AuthUser | null {
  hydrateSessionFromStorage();
  return activeSession;
}

export function getToken(): string | null {
  hydrateSessionFromStorage();
  return getApiToken();
}

export function getLastDevOtp(): string | null {
  return lastDevOtp;
}

export function setSessionUser(user: AuthUser | null, token?: string | null) {
  activeSession = user;
  if (token !== undefined) {
    setApiToken(token);
  }
  persistSession(getApiToken(), activeSession);
}

export function clearSession() {
  activeSession = null;
  setApiToken(null);
  persistSession(null, null);
}

export async function loginUser(phone: string, password: string): Promise<AuthUser> {
  const normalized = normalizePhone(phone);
  const res = await authApi.login(normalized, password);
  const user = mapApiUser(res.user);
  setApiToken(res.token);
  activeSession = user;
  persistSession(res.token, user);
  return user;
}

export async function registerUser(payload: {
  fullName: string;
  phone: string;
  role: UserRole;
  password: string;
  email?: string;
}): Promise<{ user: AuthUser; devOtp?: string | null }> {
  const normalized = normalizePhone(payload.phone);
  const res = await authApi.register({
    full_name: payload.fullName.trim(),
    phone: normalized,
    role: payload.role,
    password: payload.password,
    ...(payload.email ? { email: payload.email.trim().toLowerCase() } : {}),
  });
  lastDevOtp = res?.dev_otp ? String(res.dev_otp) : null;
  return {
    user: mapApiUser(res.user),
    devOtp: lastDevOtp,
  };
}

export async function resendOtpCode(
  phone: string,
  purpose: 'register' | 'password_reset' | 'login' = 'register',
): Promise<{ devOtp?: string | null }> {
  const normalized = normalizePhone(phone);
  const res = await authApi.sendOtp(normalized, purpose);
  lastDevOtp = res?.dev_otp ? String(res.dev_otp) : null;
  return { devOtp: lastDevOtp };
}

export async function verifyOtpCode(
  phone: string,
  otp: string,
  purpose: 'register' | 'password_reset' = 'register',
): Promise<{ verified: boolean; user?: AuthUser | null }> {
  const normalized = normalizePhone(phone);
  const res = await authApi.verifyOtp(normalized, otp, purpose);
  if (purpose === 'password_reset') {
    pendingResetPhone = normalized;
    pendingResetOtp = otp;
  } else if (res?.token && res?.user) {
    const user = mapApiUser(res.user);
    setApiToken(res.token);
    activeSession = user;
    persistSession(res.token, user);
    return { verified: true, user };
  }
  return { verified: Boolean(res?.verified), user: res?.user ? mapApiUser(res.user) : null };
}

export async function requestPasswordRecovery(phone: string): Promise<{ devOtp?: string | null }> {
  const normalized = normalizePhone(phone);
  pendingResetPhone = null;
  pendingResetOtp = null;
  const res = await authApi.forgotPassword(normalized);
  lastDevOtp = res?.dev_otp ? String(res.dev_otp) : null;
  return { devOtp: lastDevOtp };
}

export function canResetPassword(phone: string): boolean {
  return Boolean(pendingResetOtp && pendingResetPhone === normalizePhone(phone));
}

export async function confirmPasswordReset(phone: string, newPassword: string): Promise<void> {
  const normalized = normalizePhone(phone);
  if (!pendingResetOtp || pendingResetPhone !== normalized) {
    throw new Error('Verification required before changing your password.');
  }
  await authApi.resetPassword({
    phone: normalized,
    otp: pendingResetOtp,
    password: newPassword,
    password_confirmation: newPassword,
  });
  pendingResetPhone = null;
  pendingResetOtp = null;
}

export async function refreshCurrentUser(): Promise<AuthUser | null> {
  if (!getToken()) return null;
  try {
    const raw = await authApi.me();
    const user = mapApiUser(raw);
    activeSession = user;
    persistSession(getApiToken(), user);
    return user;
  } catch {
    return activeSession;
  }
}

export async function logoutUser(): Promise<void> {
  try {
    if (getToken()) {
      await authApi.logout();
    }
  } catch {
    // Clear local session even if token already expired
  } finally {
    clearSession();
  }
}
