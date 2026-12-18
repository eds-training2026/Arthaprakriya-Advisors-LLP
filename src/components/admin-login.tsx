import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, LogOut, ShieldAlert } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { ButterflyMark } from "@/components/butterfly-mark";
import { setMemoryAdminToken } from "@/lib/admin-memory-token";
import { previewPasswordInputSchema } from "@/lib/admin-schema";
import {
  claimPreviewAdmin,
  getAdminAuthStatus,
  loginPreviewAdmin,
  samplePreviewAdmin,
} from "@/lib/catalog.functions";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

const hasSupabaseClientEnv = Boolean(
  import.meta.env["VITE_SUPABASE_URL"] && import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
);

export function AdminLoginView() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchAuthStatus = useServerFn(getAdminAuthStatus);
  const runSamplePreview = useServerFn(samplePreviewAdmin);
  const runClaimPreview = useServerFn(claimPreviewAdmin);
  const runLoginPreview = useServerFn(loginPreviewAdmin);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [copiedAllowSql, setCopiedAllowSql] = useState(false);

  const { data: authStatus, isLoading } = useQuery({
    queryKey: ["admin-auth-status"],
    queryFn: () => fetchAuthStatus(),
  });

  useEffect(() => {
    if (!hasSupabaseClientEnv) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void import("@/integrations/supabase/client").then(({ supabase }) => {
      if (!active) return;
      const { data } = supabase.auth.onAuthStateChange(() => {
        void queryClient.invalidateQueries({ queryKey: ["admin-auth-status"] });
      });
      unsubscribe = () => data.subscription.unsubscribe();
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [queryClient]);

  useEffect(() => {
    if (authStatus?.actor?.isAdmin) {
      void navigate({ to: "/admin" });
    }
  }, [authStatus, navigate]);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    if (!hasSupabaseClientEnv) {
      setErrorMsg(
        "Connect Supabase URL and publishable key in Lovable Cloud (and enable Google in Supabase Auth) to use Google Sign-In.",
      );
      return;
    }
    setGoogleBusy(true);
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/admin/login`,
        },
      });
      if (error) {
        setErrorMsg(error.message);
        setGoogleBusy(false);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not start Google sign-in.");
      setGoogleBusy(false);
    }
  };

  const handlePasswordSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    const parsed = previewPasswordInputSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Enter a valid email and password.");
      return;
    }

    setSubmitting(true);
    try {
      if (hasSupabaseClientEnv && authStatus?.supabaseConfigured) {
        const { supabase } = await import("@/integrations/supabase/client");
        const { error } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        await queryClient.invalidateQueries({ queryKey: ["admin-auth-status"] });
      } else {
        const result = authStatus?.previewClaimed
          ? await runLoginPreview({ data: parsed.data })
          : await runClaimPreview({ data: parsed.data });
        setMemoryAdminToken(result.token);
        await queryClient.invalidateQueries({ queryKey: ["admin-auth-status"] });
        await navigate({ to: "/admin" });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Sign in failed. Please check your credentials.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSampleLogin = async () => {
    setErrorMsg(null);
    setSampleBusy(true);
    try {
      const result = await runSamplePreview();
      setMemoryAdminToken(result.token);
      await queryClient.invalidateQueries({ queryKey: ["admin-auth-status"] });
      await navigate({ to: "/admin" });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not start sample admin session.");
    } finally {
      setSampleBusy(false);
    }
  };

  const handleSignOut = async () => {
    setMemoryAdminToken(null);
    if (hasSupabaseClientEnv) {
      const { supabase } = await import("@/integrations/supabase/client");
      await supabase.auth.signOut();
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-auth-status"] });
  };

  const copyAllowlistSql = async (targetEmail: string) => {
    const safeEmail = targetEmail.trim().toLowerCase().replace(/'/g, "''");
    const sql = `insert into public.admin_users (email, display_name, role)\nvalues ('${safeEmail}', 'Admin User', 'owner')\non conflict (email) do nothing;`;
    try {
      await navigator.clipboard.writeText(sql);
      setCopiedAllowSql(true);
      window.setTimeout(() => setCopiedAllowSql(false), 2500);
    } catch {
      // Ignore clipboard failures in restricted environments.
    }
  };

  const actor = authStatus?.actor ?? null;
  const isPreviewMode = !isLoading && (!hasSupabaseClientEnv || !authStatus?.supabaseConfigured);

  return (
    <main className="admin-auth-shell">
      <div className="admin-auth-topbar">
        <Link to="/" className="admin-back-link">
          <ArrowLeft size={15} />
          <span>Back to Arthaprakriya</span>
        </Link>
      </div>

      <section className="admin-auth-card" aria-labelledby="admin-login-heading">
        <div className="admin-auth-brand">
          <span className="brand-mark" aria-hidden="true">
            <ButterflyMark />
          </span>
          <div className="brand-text">
            <strong>Arthaprakriya</strong>
            <small>Advisors LLP · Admin</small>
          </div>
        </div>

        {actor && !actor.isAdmin ? (
          <div className="admin-restricted-box">
            <div className="admin-restricted-icon" aria-hidden="true">
              <ShieldAlert size={22} />
            </div>
            <h1 id="admin-login-heading">Access restricted</h1>
            <p>
              You are signed in as <strong>{actor.email}</strong>, which is not on the allowlisted
              admin roster yet.
            </p>
            <div className="admin-restricted-actions">
              <button
                type="button"
                className="button-secondary"
                onClick={() => void copyAllowlistSql(actor.email)}
              >
                {copiedAllowSql ? "SQL copied" : "Copy allowlist SQL"}
              </button>
              <button type="button" className="button-primary" onClick={() => void handleSignOut()}>
                <LogOut size={15} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <h1 id="admin-login-heading">Admin sign in</h1>
            <p className="admin-auth-subtitle">
              Manage partner colleges, campus gallery images, quiz questions, match score weights,
              and student enquiries.
            </p>

            {isPreviewMode && (
              <div className="admin-preview-note" role="note">
                <div className="admin-preview-note-copy">
                  <strong>Quick preview access</strong>
                  <span>
                    Supabase credentials are not connected yet. Use the one-click sample login below
                    to explore Colleges, Images, Quiz Questions, Scoring, and Enquiries right away.
                  </span>
                </div>
                <button
                  type="button"
                  className="button-primary admin-sample-btn"
                  onClick={() => void handleSampleLogin()}
                  disabled={sampleBusy || submitting || googleBusy}
                >
                  <span>
                    {sampleBusy ? "Entering Admin Demo…" : "Explore Admin (Sample Login)"}
                  </span>
                  <ArrowRight size={15} />
                </button>
                <small className="admin-preview-sample-meta">
                  Signs in as <code>demo@arthaprakriya.com</code> in preview memory
                </small>
              </div>
            )}

            <button
              type="button"
              className="admin-google-btn"
              onClick={() => void handleGoogleSignIn()}
              disabled={googleBusy || submitting || sampleBusy}
            >
              <GoogleIcon />
              <span>{googleBusy ? "Redirecting to Google…" : "Continue with Google"}</span>
            </button>

            <div className="admin-auth-divider" aria-hidden="true">
              <span>or sign in with password</span>
            </div>

            <form
              className="admin-auth-form"
              onSubmit={(e) => void handlePasswordSubmit(e)}
              noValidate
            >
              <div className="admin-field">
                <label htmlFor="admin-email">Admin email</label>
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="counselor@arthaprakriya.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="admin-field">
                <label htmlFor="admin-password">
                  {isPreviewMode && !authStatus?.previewClaimed
                    ? "Create admin password (min 8 characters)"
                    : "Password"}
                </label>
                <div className="admin-password-wrap">
                  <input
                    id="admin-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      isPreviewMode && !authStatus?.previewClaimed
                        ? "new-password"
                        : "current-password"
                    }
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="admin-password-toggle"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <p className="admin-form-error" role="alert">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                className="button-primary admin-submit-btn"
                disabled={submitting || isLoading}
              >
                <Lock size={15} />
                <span>
                  {submitting
                    ? "Verifying…"
                    : isPreviewMode && !authStatus?.previewClaimed
                      ? "Claim admin access & continue"
                      : "Sign in to dashboard"}
                </span>
              </button>
            </form>

            <p className="admin-auth-foot">
              Only allowlisted admin emails in Supabase (`admin_users` or `ADMIN_EMAILS`) are
              permitted access.
            </p>
          </>
        )}
      </section>
    </main>
  );
}
