import { useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { SiteFooter, SiteHeader } from "@/components/reoship-site";
import { api } from "@/lib/api";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Login | Reoship" },
      {
        name: "description",
        content: "Sign in to your approved Reoship workspace.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pendingApproval, setPendingApproval] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter a valid work email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }

    setError("");
    setPendingApproval(false);
    setSubmitting(true);
    try {
      const res = await api.login(cleanEmail, password);
      window.localStorage.setItem("reoship_token", res.token);
      void navigate({ to: "/request" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sign in failed.";
      if (/pending approval/i.test(message)) {
        setPendingApproval(true);
      } else {
        setError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col stitch-scope bg-light-inverse-surface text-light-inverse-on-surface">
      <SiteHeader />

      <main className="relative flex-1 flex items-center justify-center px-page-margin py-14 sm:py-20 overflow-hidden">
        <div className="access-glow absolute inset-0 pointer-events-none" aria-hidden="true" />

        <div className="relative z-10 w-full max-w-md">
          <div className="stitch-card rounded-xl bg-light-background text-light-on-surface border border-light-outline-variant p-6 sm:p-8 flex flex-col gap-6 shadow-xl">
            <div className="flex flex-col gap-1.5">
              <h1 className="font-display text-headline-md text-light-on-surface">
                Sign in to Reoship
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Access your live procurement workspace.
              </p>
            </div>

            {pendingApproval ? (
              <div
                role="status"
                className="rounded-lg border border-warning/40 bg-warning/10 p-3.5 flex flex-col gap-1"
              >
                <strong className="font-label text-label-lg text-light-on-surface">
                  Access pending approval
                </strong>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Waitlisted accounts cannot sign in until approved by our team.
                </p>
              </div>
            ) : null}

            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface">Work email</span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError("");
                    if (pendingApproval) setPendingApproval(false);
                  }}
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-dark-secondary-container focus:bg-light-background focus:outline-none"
                  placeholder="you@company.com"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface">Password</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-dark-secondary-container focus:bg-light-background focus:outline-none"
                />
              </label>

              {error ? (
                <p role="alert" className="font-body text-body-sm text-light-error">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-dark-secondary-container px-5 py-3 font-label text-label-lg text-dark-on-secondary-container hover:opacity-90 disabled:opacity-60 transition-opacity duration-state-change ease-state-change cursor-pointer"
              >
                <span>{submitting ? "Signing in…" : "Sign in"}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="pt-4 border-t border-light-outline-variant flex flex-col gap-2.5 text-body-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-light-on-surface-variant">Need access?</span>
                <Link to="/waitlist" className="text-light-primary font-medium hover:underline">
                  Join the waitlist
                </Link>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-light-on-surface-variant">Want to preview the flow?</span>
                <Link to="/workspace" className="text-light-primary font-medium hover:underline">
                  Open interactive demo →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
