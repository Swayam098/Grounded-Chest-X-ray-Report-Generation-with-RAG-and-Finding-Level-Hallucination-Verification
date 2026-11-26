"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { useAuthStore, api } from "@/lib/auth/auth";
import { StatusBadgeForwardRef as StatusBadge } from "@/components/ui/StatusBadge";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuth } = useAuthStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [demoMode, setDemoMode] = useState(false);

  const expired = searchParams.get("expired") === "1";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const data = await api.auth.login(email, password);
      setAuth(data.user, data.access_token);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid credentials");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoLogin = async (role: "admin" | "doctor") => {
    setError("");
    setIsLoading(true);
    setDemoMode(true);

    const demoCredentials = {
      admin: { email: "admin@cxr-verify.local", password: "admin123" },
      doctor: { email: "dr.smith@cxr-verify.local", password: "doctor123" },
    };

    try {
      const data = await api.auth.login(demoCredentials[role].email, demoCredentials[role].password);
      setAuth(data.user, data.access_token);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed");
    } finally {
      setIsLoading(false);
      setDemoMode(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Brand Panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-primary flex-col items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/90 to-primary opacity-20" />
        <div className="relative z-10 max-w-md text-center text-white">
          <div className="flex items-center justify-center gap-2 mb-8">
            <span className="font-mono text-3xl font-bold">cxr</span>
            <span className="text-primary-soft">verify</span>
          </div>
          <h1 className="text-4xl font-semibold mb-4">Grounded chest X-ray reports with finding-level verification</h1>
          <p className="text-primary-soft text-lg mb-12">
            Every AI finding is checked against the image and marked supported, uncertain, or removed — with heatmaps and similar cases as evidence.
          </p>
          <div className="space-y-3 text-left max-w-xs mx-auto">
            <div className="flex items-center gap-3 p-3 bg-white/10 rounded-control">
              <CheckCircle2 className="h-5 w-5 text-status-supported-fg" />
              <span>Decision support only — clinician approves</span>
            </div>
            <div className="flex items-center gap-3 p-3 bg-white/10 rounded-control">
              <CheckCircle2 className="h-5 w-5 text-status-supported-fg" />
              <span>Heatmap + bounding box for every finding</span>
            </div>
            <div className="flex items-center gap-3 p-3 bg-white/10 rounded-control">
              <CheckCircle2 className="h-5 w-5 text-status-supported-fg" />
              <span>Similar cases from MIMIC-CXR with full reports</span>
            </div>
            <div className="flex items-center gap-3 p-3 bg-white/10 rounded-control">
              <CheckCircle2 className="h-5 w-5 text-status-supported-fg" />
              <span>Full audit trail of every change</span>
            </div>
          </div>
        </div>
      </div>

      {/* Login Form Panel */}
      <div className="flex-1 flex items-center justify-center p-8 bg-bg">
        <div className="w-full max-w-md">
          <div className="text-center mb-8 hidden lg:block">
            <div className="flex items-center justify-center gap-2 mb-4">
              <span className="font-mono text-2xl font-bold text-primary">cxr</span>
              <span className="text-text-muted">verify</span>
            </div>
            <h2 className="text-2xl font-semibold text-text">Sign in to your account</h2>
          </div>

          {expired && (
            <div className="mb-6 p-3 rounded-control bg-status-info-bg border border-status-info-border text-status-info-fg text-13 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>Your session has expired. Please sign in again.</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-control bg-status-removed-bg border border-status-removed-border text-status-removed-fg text-13 flex items-center gap-2" role="alert">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-13 font-medium text-text-muted mb-1.5">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-control bg-surface border border-border text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-all"
                placeholder="you@hospital.org"
                autoComplete="email"
                autoFocus
                disabled={isLoading}
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-13 font-medium text-text-muted mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-control bg-surface border border-border text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-all pr-12"
                  placeholder="••••••••"
                  autoComplete="current-password"
                  disabled={isLoading}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 rounded-control bg-primary text-white font-medium text-13 hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
              <span>{isLoading ? "Signing in…" : "Sign in"}</span>
            </button>
          </form>

          {/* Demo credentials hint */}
          <div className="mt-6 p-3 rounded-control bg-surface-2 border border-border">
            <p className="text-12 text-text-muted mb-2 font-medium">Demo credentials (auto-fills form):</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleDemoLogin("doctor")}
                disabled={isLoading}
                className="px-3 py-1.5 rounded-control text-12 font-medium text-text-muted hover:bg-surface hover:text-text transition-colors border border-border disabled:opacity-50"
              >
                Doctor (Dr. Smith)
              </button>
              <button
                type="button"
                onClick={() => handleDemoLogin("admin")}
                disabled={isLoading}
                className="px-3 py-1.5 rounded-control text-12 font-medium text-text-muted hover:bg-surface hover:text-text transition-colors border border-border disabled:opacity-50"
              >
                Admin
              </button>
            </div>
            <p className="text-11 text-text-muted mt-2">Passwords: doctor123 / admin123</p>
          </div>
        </div>
      </div>
    </div>
  );
}