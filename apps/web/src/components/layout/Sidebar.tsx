"use client";

import { clsx } from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ListChecks,
  Brain,
  Users,
  FileText,
  Settings,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";
import type { ForwardRefExoticComponent, RefAttributes } from "react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles?: ("admin" | "doctor")[];
}

const mainNav: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: <LayoutDashboard className="h-5 w-5" />, roles: ["admin", "doctor"] },
  { label: "Worklist", href: "/worklist", icon: <ListChecks className="h-5 w-5" />, roles: ["admin", "doctor"] },
  { label: "Model Insights", href: "/insights", icon: <Brain className="h-5 w-5" />, roles: ["admin", "doctor"] },
];

const adminNav: NavItem[] = [
  { label: "Users", href: "/admin/users", icon: <Users className="h-5 w-5" />, roles: ["admin"] },
  { label: "Audit Log", href: "/admin/audit", icon: <FileText className="h-5 w-5" />, roles: ["admin"] },
];

const bottomNav: NavItem[] = [
  { label: "Settings", href: "/settings", icon: <Settings className="h-5 w-5" />, roles: ["admin", "doctor"] },
];

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: (collapsed: boolean) => void;
  userRole?: "admin" | "doctor";
  className?: string;
}

export const Sidebar = (
  { collapsed = false, onToggle, userRole = "doctor", className }: SidebarProps,
  ref: React.Ref<HTMLElement>
) => {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(collapsed);

  const handleToggle = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    onToggle?.(next);
  };

  const filteredMainNav = mainNav.filter((item) => item.roles?.includes(userRole));
  const filteredAdminNav = adminNav.filter((item) => item.roles?.includes(userRole));
  const filteredBottomNav = bottomNav.filter((item) => item.roles?.includes(userRole));

  const NavLink = ({ item }: { item: NavItem }) => {
    const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
    return (
      <Link
        href={item.href}
        className={clsx(
          "flex items-center gap-3 px-3 py-2 rounded-control transition-colors",
          isActive
            ? "bg-primary-soft text-primary font-medium"
            : "text-text-muted hover:bg-surface-2 hover:text-text",
          isCollapsed && "justify-center"
        )}
        title={isCollapsed ? item.label : undefined}
        aria-current={isActive ? "page" : undefined}
      >
        <span className="flex-shrink-0" aria-hidden="true">{item.icon}</span>
        {!isCollapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  return (
    <aside
      ref={ref}
      className={clsx(
        "fixed left-0 top-0 h-screen bg-surface border-r border-border flex flex-col transition-all duration-200 z-40",
        isCollapsed ? "w-16" : "w-64",
        className
      )}
      role="navigation"
      aria-label="Main navigation"
    >
      {/* Brand / Logo */}
      <div className={clsx("flex items-center justify-between h-16 px-3 border-b border-border", isCollapsed && "justify-center")}>
        {!isCollapsed && (
          <Link href="/dashboard" className="flex items-center gap-2 text-primary font-semibold text-16">
            <span className="font-mono text-18">cxr</span>
            <span className="text-text-muted">verify</span>
          </Link>
        )}
        <button
          onClick={handleToggle}
          className={clsx("p-1.5 rounded-control text-text-muted hover:bg-surface-2 hover:text-text transition-colors", isCollapsed && "mx-auto")}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!isCollapsed}
        >
          {isCollapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 py-3 px-2 overflow-y-auto" aria-label="Main">
        <ul className="space-y-1" role="list">
          {filteredMainNav.map((item) => (
            <li key={item.href}><NavLink item={item} /></li>
          ))}
        </ul>
      </nav>

      {/* Admin Navigation */}
      {filteredAdminNav.length > 0 && !isCollapsed && (
        <>
          <div className="px-3 py-2 border-t border-border">
            <p className="text-10 text-text-muted uppercase tracking-wider px-3">Admin</p>
          </div>
          <nav className="py-2 px-2" aria-label="Admin">
            <ul className="space-y-1" role="list">
              {filteredAdminNav.map((item) => (
                <li key={item.href}><NavLink item={item} /></li>
              ))}
            </ul>
          </nav>
        </>
      )}

      {/* Bottom Navigation */}
      <nav className="p-2 border-t border-border" aria-label="User">
        <ul className="space-y-1" role="list">
          {filteredBottomNav.map((item) => (
            <li key={item.href}><NavLink item={item} /></li>
          ))}
        </ul>
      </nav>
    </aside>
  );
};

Sidebar.displayName = "Sidebar";
export const SidebarForwardRef = Sidebar as ForwardRefExoticComponent<
  SidebarProps & RefAttributes<HTMLElement>
>;