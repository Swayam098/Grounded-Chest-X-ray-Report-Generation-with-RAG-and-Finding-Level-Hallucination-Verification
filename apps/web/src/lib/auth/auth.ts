"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface User {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "doctor";
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  setAuth: (user: User, accessToken: string) => void;
  clearAuth: () => void;
  updateUser: (user: Partial<User>) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      setAuth: (user, accessToken) =>
        set({ user, accessToken, isAuthenticated: true }),
      clearAuth: () =>
        set({ user: null, accessToken: null, isAuthenticated: false }),
      updateUser: (updates) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...updates } : null,
        })),
    }),
    {
      name: "cxr-verify-auth",
      partialize: (state) => ({ user: state.user, accessToken: state.accessToken, isAuthenticated: state.isAuthenticated }),
    }
  )
);

// API client with auth
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const { accessToken } = useAuthStore.getState();

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (accessToken) {
    (headers as Record<string, string>)["Authorization"] = `Bearer ${accessToken}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    credentials: "include", // Include cookies for refresh token
  });

  if (response.status === 401) {
    // Try to refresh token
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      // Retry with new token
      const { accessToken: newToken } = useAuthStore.getState();
      (headers as Record<string, string>)["Authorization"] = `Bearer ${newToken}`;
      const retryResponse = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers,
        credentials: "include",
      });
      if (!retryResponse.ok) {
        throw new Error(`API error: ${retryResponse.status}`);
      }
      return retryResponse.json();
    } else {
      // Refresh failed, redirect to login
      useAuthStore.getState().clearAuth();
      if (typeof window !== "undefined") {
        window.location.href = "/login?expired=1";
      }
      throw new Error("Session expired");
    }
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message ?? `API error: ${response.status}`);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}

async function refreshAccessToken(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (response.ok) {
      const data = await response.json();
      useAuthStore.getState().setAuth(useAuthStore.getState().user!, data.access_token);
      return true;
    }
  } catch {
    // Ignore errors
  }
  return false;
}

// Typed API functions
export const api = {
  auth: {
    login: (email: string, password: string) =>
      apiFetch<{ access_token: string; user: User }>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    logout: () =>
      apiFetch<void>("/api/v1/auth/logout", { method: "POST" }),
    me: () =>
      apiFetch<User>("/api/v1/auth/me"),
  },
  studies: {
    list: (params?: URLSearchParams) =>
      apiFetch<{ items: any[]; total: number; page: number; page_size: number }>(
        `/api/v1/studies?${params?.toString() ?? ""}`
      ),
    get: (id: string) =>
      apiFetch<any>(`/api/v1/studies/${id}`),
    upload: (formData: FormData) =>
      apiFetch<{ study_id: string; job_id: string }>("/api/v1/studies", {
        method: "POST",
        body: formData,
        headers: {}, // Let browser set Content-Type for FormData
      }),
  },
  reports: {
    get: (studyId: string) =>
      apiFetch<any>(`/api/v1/studies/${studyId}/report`),
    update: (studyId: string, content: any, baseVersion: number) =>
      apiFetch<any>(`/api/v1/studies/${studyId}/report`, {
        method: "PUT",
        body: JSON.stringify({ content, base_version: baseVersion }),
      }),
    approve: (studyId: string, attestation: boolean) =>
      apiFetch<any>(`/api/v1/studies/${studyId}/report/approve`, {
        method: "POST",
        body: JSON.stringify({ attestation }),
      }),
    reopen: (studyId: string, reason: string) =>
      apiFetch<any>(`/api/v1/studies/${studyId}/report/reopen`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      }),
    versions: (studyId: string) =>
      apiFetch<any[]>(`/api/v1/studies/${studyId}/report/versions`),
    diff: (studyId: string, fromVersion: number, toVersion: number) =>
      apiFetch<any>(`/api/v1/studies/${studyId}/report/diff?from=${fromVersion}&to=${toVersion}`),
    pdf: (studyId: string) =>
      fetch(`${API_BASE}/api/v1/studies/${studyId}/report/pdf`, {
        credentials: "include",
        headers: { Authorization: `Bearer ${useAuthStore.getState().accessToken}` },
      }).then((r) => r.blob()),
  },
  findings: {
    decide: (studyId: string, findingId: string, decision: "accepted" | "rejected", overrideNote?: string) =>
      apiFetch<any>(`/api/v1/studies/${studyId}/findings/${findingId}/decision`, {
        method: "PATCH",
        body: JSON.stringify({ decision, override_note: overrideNote }),
      }),
  },
  heatmap: {
    get: (studyId: string, findingId: string) =>
      fetch(`${API_BASE}/api/v1/studies/${studyId}/findings/${findingId}/heatmap`, {
        credentials: "include",
        headers: { Authorization: `Bearer ${useAuthStore.getState().accessToken}` },
      }).then((r) => r.blob()),
  },
  similarCases: {
    list: (studyId: string) =>
      apiFetch<any[]>(`/api/v1/studies/${studyId}/similar-cases`),
  },
  analytics: {
    summary: (range: string) =>
      apiFetch<any>(`/api/v1/analytics/summary?range=${range}`),
    modelInsights: () =>
      apiFetch<any>("/api/v1/analytics/model-insights"),
  },
  admin: {
    listUsers: () =>
      apiFetch<any[]>("/api/v1/admin/users"),
    createUser: (data: any) =>
      apiFetch<any>("/api/v1/admin/users", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    updateUser: (id: string, data: any) =>
      apiFetch<any>(`/api/v1/admin/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    auditEvents: (params?: URLSearchParams) =>
      apiFetch<{ items: any[]; total: number }>(
        `/api/v1/audit/events?${params?.toString() ?? ""}`
      ),
    exportAudit: (params?: URLSearchParams) =>
      fetch(`${API_BASE}/api/v1/audit/events/export.csv?${params?.toString() ?? ""}`, {
        credentials: "include",
        headers: { Authorization: `Bearer ${useAuthStore.getState().accessToken}` },
      }).then((r) => r.blob()),
  },
};