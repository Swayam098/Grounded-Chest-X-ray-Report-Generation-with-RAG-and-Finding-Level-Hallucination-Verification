"use client";

import { clsx } from "clsx";
import { SidebarForwardRef as Sidebar } from "./Sidebar";
import { TopBarForwardRef as TopBar } from "./TopBar";
import { useState, useEffect } from "react";
import type { ForwardRefExoticComponent, RefAttributes, ReactNode } from "react";

interface AppShellProps {
  children: ReactNode;
  user?: {
    full_name: string;
    email: string;
    role: "admin" | "doctor";
  };
  onLogout?: () => void;
  onThemeToggle?: () => void;
  isDark?: boolean;
}

export const AppShell = ({
  children,
  user,
  onLogout,
  onThemeToggle,
  isDark = true,
}: AppShellProps) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Apply dark class to html element
  useEffect(() => {
    const html = document.documentElement;
    if (isDark) {
      html.classList.add("dark");
    } else {
      html.classList.remove("dark");
    }
  }, [isDark]);

  const sidebarWidth = sidebarCollapsed ? 64 : 256; // w-16 = 64px, w-64 = 256px

  return (
    <div className="min-h-screen bg-bg">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={setSidebarCollapsed}
        userRole={user?.role}
      />
      <div className={clsx("flex-1 flex flex-col min-w-0 transition-all duration-200", isDark ? "dark" : "light")}>
        <TopBar
          user={user ? { name: user.full_name, email: user.email, role: user.role } : undefined}
          onLogout={onLogout}
          onThemeToggle={onThemeToggle}
          isDark={isDark}
        />
        <main
          className="flex-1 pt-16 pb-8"
          style={{ marginLeft: sidebarWidth, width: `calc(100% - ${sidebarWidth}px)` } as React.CSSProperties}
          role="main"
        >
          {/* Decision support notice - always visible in workspace */}
          <div className="fixed top-16 left-0 right-0 z-20 bg-primary-soft border-b border-primary px-4 py-2" role="status" aria-live="polite">
            <div className="max-w-7xl mx-auto flex items-center gap-2">
              <span className="text-primary font-medium text-13">Decision support only.</span>
              <span className="text-text-muted text-13">A clinician must review and approve this report.</span>
            </div>
          </div>
          <div className="pt-12 px-4 max-w-7xl mx-auto w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

AppShell.displayName = "AppShell";
export const AppShellForwardRef = AppShell as ForwardRefExoticComponent<
  AppShellProps & RefAttributes<HTMLDivElement>
>;