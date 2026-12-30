import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, customerApi } from '@/services/api';
import {
  getSession,
  getToken,
  setSessionUser,
  type CustomerProfileSnapshot,
} from '@/services/authService';
import { mapCustomerProfile } from '@/services/mappers';
import {
  sanitizeCustomerProfile,
  validateCustomerProfile,
  type CustomerProfileDraft,
  type ProfileFieldErrors,
} from '@/utils/customerProfileUtils';

type SaveResult = { ok: true } | { ok: false; errors: ProfileFieldErrors; message?: string };

type CustomerProfileContextValue = {
  profile: CustomerProfileSnapshot | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  saveProfile: (draft: CustomerProfileDraft) => Promise<SaveResult>;
};

const Context = createContext<CustomerProfileContextValue | null>(null);

function initialProfileFromSession(): CustomerProfileSnapshot | null {
  const session = getSession();
  if (!session || session.role !== 'customer') return null;
  return {
    role: 'customer',
    fullName: session.fullName,
    phone: session.phone,
    email: session.email ?? '',
    city: session.city ?? '',
    address: session.address ?? '',
    avatarTheme: session.avatarTheme ?? 'aqua',
  };
}

export function CustomerProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<CustomerProfileSnapshot | null>(() =>
    initialProfileFromSession(),
  );
  const [loading, setLoading] = useState(false);

  const refreshProfile = useCallback(async () => {
    const session = getSession();
    if (!getToken() || !session || session.role !== 'customer') {
      setProfile(null);
      return;
    }
    setLoading(true);
    try {
      const raw = await customerApi.getProfile();
      const mapped = mapCustomerProfile(raw);
      setProfile(mapped);
      setSessionUser({
        ...session,
        fullName: mapped.fullName,
        phone: mapped.phone,
        email: mapped.email,
        city: mapped.city,
        address: mapped.address,
        avatarTheme: mapped.avatarTheme,
      });
    } catch {
      // Keep session snapshot if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const saveProfile = useCallback(async (draft: CustomerProfileDraft): Promise<SaveResult> => {
    const normalized = sanitizeCustomerProfile(draft);
    const errors = validateCustomerProfile(normalized);
    if (Object.keys(errors).length > 0) return { ok: false, errors };

    try {
      const raw = await customerApi.updateProfile({
        full_name: normalized.fullName,
        phone: normalized.phone,
        email: normalized.email || null,
        city: normalized.city || null,
        address: normalized.address || null,
        avatar_theme: normalized.avatarTheme,
      });
      const mapped = mapCustomerProfile(raw);
      setProfile(mapped);
      const session = getSession();
      if (session) {
        setSessionUser({
          ...session,
          fullName: mapped.fullName,
          phone: mapped.phone,
          email: mapped.email,
          city: mapped.city,
          address: mapped.address,
          avatarTheme: mapped.avatarTheme,
        });
      }
      return { ok: true };
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Unable to save profile.';
      return { ok: false, errors: {}, message };
    }
  }, []);

  const value = useMemo(
    () => ({ profile, loading, refreshProfile, saveProfile }),
    [profile, loading, refreshProfile, saveProfile],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useCustomerProfile() {
  const value = useContext(Context);
  if (!value) throw new Error('useCustomerProfile must be used inside CustomerProfileProvider');
  return value;
}
