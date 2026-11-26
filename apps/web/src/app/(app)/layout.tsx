"use client";

import { useEffect } from "react";
import { AppShellForwardRef as AppShell } from "@/components/layout/AppShell";
import { useAuthStore } from "@/lib/auth/auth";
import { api } from "@/lib/auth/auth";
import { useRouter, usePathname } from "next/navigation";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, accessToken, isAuthenticated, setAuth, clearAuth } = useAuthStore();

  // Verify auth on mount and route changes
  useEffect(() => {
    const verifyAuth = async () => {
      // Skip auth check for public routes
      if (pathname.startsWith("/login")) return;

      if (!isAuthenticated || !accessToken) {
        router.push("/login");
        return;
      }

      try {
        // Validate token by fetching current user
        const userData = await api.auth.me();
        setAuth(userData, accessToken);
      } catch {
        clearAuth();
        router.push("/login?expired=1");
      }
    };

    verifyAuth();
  }, [pathname, isAuthenticated, accessToken, router, setAuth, clearAuth]);

  // Don't render anything until auth is verified
  if (pathname.startsWith("/login")) {
    return <>{children}</>;
  }

  if (!isAuthenticated) {
    return null; // Will redirect via useEffect
  }

  const handleLogout = async () => {
    try {
      await api.auth.logout();
    } catch {
      // Ignore logout errors
    }
    clearAuth();
    router.push("/login");
  };

  const handleThemeToggle = () => {
    const html = document.documentElement;
    const isDark = html.classList.toggle("dark");
    localStorage.setItem("theme", isDark ? "dark" : "light");
  };

  // Check for saved theme preference
  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = savedTheme === "dark" || (!savedTheme && prefersDark);
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  return (
    <AppShell
      user={user!}
      onLogout={handleLogout}
      onThemeToggle={handleThemeToggle}
      isDark={document.documentElement.classList.contains("dark")}
    >
      {children}
    </AppShell>
  );
}