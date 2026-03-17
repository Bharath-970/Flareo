'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  isEmailVerified?: boolean;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  currency: string;
  timezone: string;
  subscription?: {
    tier: string;
    status: string;
    cloudAccountLimit: number;
    currentPeriodEnd?: string;
  };
}

export interface AuthState {
  user: AuthUser | null;
  organization: Organization | null;
  role: string | null;

  setAuth: (params: {
    user: AuthUser;
    organization: Organization;
    role: string;
  }) => void;
  clearAuth: () => void;
  setOrganization: (org: Organization) => void;
  isAuthenticated: () => boolean;
}

// Tokens are stored exclusively in httpOnly cookies set by the backend.
// Only non-sensitive profile data is persisted here in localStorage.
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      organization: null,
      role: null,

      setAuth: ({ user, organization, role }) => {
        set({ user, organization, role });
      },

      clearAuth: () => {
        set({ user: null, organization: null, role: null });
      },

      setOrganization: (org) => set({ organization: org }),

      isAuthenticated: () => !!get().user,
    }),
    {
      name: 'flareo-auth',
      partialize: (state) => ({
        user: state.user,
        organization: state.organization,
        role: state.role,
      }),
    },
  ),
);
