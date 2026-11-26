"use client";

import { clsx } from "clsx";
import { Search, Upload, Bell, Moon, Sun, User, LogOut, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import type { ForwardRefExoticComponent, RefAttributes } from "react";

interface TopBarProps {
  user?: {
    name: string;
    email: string;
    role: "admin" | "doctor";
  };
  onLogout?: () => void;
  onThemeToggle?: () => void;
  isDark?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export const TopBar = (
  {
    user,
    onLogout,
    onThemeToggle,
    isDark = true,
    className,
  }: TopBarProps,
  ref: React.Ref<HTMLElement>
) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  // Close menus on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header
      ref={ref}
      className={clsx(
        "fixed top-0 right-0 h-16 bg-surface/80 backdrop-blur-sm border-b border-border flex items-center gap-4 px-4 z-30",
        className
      )}
      role="banner"
    >
      {/* Global Search */}
      <div className="relative flex-1 max-w-md hidden sm:block">
        <label htmlFor="global-search" className="sr-only">Search studies</label>
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" aria-hidden="true" />
        <input
          id="global-search"
          type="search"
          placeholder="Search accession or patient ref…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2 rounded-control bg-surface-2 border border-border text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-all"
          autoComplete="off"
        />
      </div>

      {/* Upload Button */}
      <Link
        href="/worklist?upload=1"
        className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-control bg-primary text-primary-foreground font-medium text-13 hover:bg-primary-hover transition-colors"
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        <span>Upload</span>
      </Link>

      {/* Theme Toggle */}
      <button
        onClick={onThemeToggle}
        className="p-2 rounded-control text-text-muted hover:bg-surface-2 hover:text-text transition-colors"
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      >
        {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>

      {/* Notifications */}
      <div className="relative" ref={notificationsRef}>
        <button
          onClick={() => setShowNotifications(!showNotifications)}
          className="relative p-2 rounded-control text-text-muted hover:bg-surface-2 hover:text-text transition-colors"
          aria-label="Notifications"
          aria-expanded={showNotifications}
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {/* Notification badge - would be dynamic in real app */}
          {/* <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-status-removed-fg text-10 font-medium text-white flex items-center justify-center">3</span> */}
        </button>

        {showNotifications && (
          <div className="absolute right-0 top-full mt-2 w-72 bg-surface border border-border rounded-card shadow-lg py-2 z-50">
            <p className="px-4 py-2 text-13 font-medium text-text-muted border-b border-border">Notifications</p>
            <div className="py-2">
              <p className="px-4 py-3 text-13 text-text-muted text-center">No new notifications</p>
            </div>
          </div>
        )}
      </div>

      {/* User Menu */}
      <div className="relative" ref={userMenuRef}>
        <button
          onClick={() => setShowUserMenu(!showUserMenu)}
          className="flex items-center gap-2 p-1.5 rounded-control hover:bg-surface-2 transition-colors"
          aria-label="User menu"
          aria-expanded={showUserMenu}
        >
          <div className="h-8 w-8 rounded-full bg-primary-soft flex items-center justify-center">
            <User className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <span className="hidden sm:block text-13 font-medium text-text truncate max-w-[120px]">{user?.name}</span>
        </button>

        {showUserMenu && (
          <div className="absolute right-0 top-full mt-2 w-48 bg-surface border border-border rounded-card shadow-lg py-1 z-50">
            <div className="px-4 py-2 border-b border-border">
              <p className="text-13 font-medium text-text truncate">{user?.name}</p>
              <p className="text-12 text-text-muted truncate">{user?.email}</p>
              <span className="inline-block mt-1 px-2 py-0.5 rounded-control text-10 bg-primary-soft text-primary font-medium">
                {user?.role}
              </span>
            </div>
            <Link
              href="/settings"
              className="flex items-center gap-2 px-4 py-2 text-13 text-text-muted hover:bg-surface-2 hover:text-text"
              onClick={() => setShowUserMenu(false)}
            >
              <User className="h-4 w-4" aria-hidden="true" />
              Profile
            </Link>
            <button
              onClick={onLogout}
              className="flex items-center gap-2 w-full px-4 py-2 text-13 text-status-removed-fg hover:bg-surface-2"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

TopBar.displayName = "TopBar";
export const TopBarForwardRef = TopBar as ForwardRefExoticComponent<
  TopBarProps & RefAttributes<HTMLElement>
>;