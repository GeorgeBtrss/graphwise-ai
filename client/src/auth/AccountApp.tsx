import { useEffect, useState } from "react";
import { sessionResponseSchema, type Account } from "@graphwise/shared";
import { auth } from "./client";
import { App } from "../App";
import { Brand } from "../components/Brand";
import { useGraphStore } from "../stores/graphStore";

export function AccountApp() {
  const { data: session, isPending } = auth.useSession();
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(() =>
    new URLSearchParams(location.search).has("error")
      ? "Sign-in could not be verified. Start a new GitHub sign-in."
      : "",
  );
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const subject = session?.user.id;
  useEffect(() => {
    let active = true;
    setLoading(true);
    setAccount(null);
    useGraphStore.getState().reset();
    fetch("/api/auth/session")
      .then(async (response) => {
        if (!response.ok) throw new Error("Session verification unavailable");
        return sessionResponseSchema.parse(await response.json());
      })
      .then((data) => {
        if (active) setAccount(data.account);
      })
      .catch(() => {
        if (active)
          setError(
            "Session verification unavailable. Retry before editing graphs.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [subject, refresh]);
  useEffect(() => {
    const expired = () => {
      setAccount(null);
      useGraphStore.getState().reset();
      setRefresh((value) => value + 1);
    };
    window.addEventListener("graphwise:unauthorized", expired);
    return () => window.removeEventListener("graphwise:unauthorized", expired);
  }, []);
  async function signIn() {
    setBusy(true);
    setError("");
    history.replaceState(null, "", "/");
    try {
      const response = await auth.signIn.social({
        provider: "github",
        callbackURL: `${location.origin}/api/auth/callback`,
        errorCallbackURL: `${location.origin}/`,
      });
      if (response.error) setError("Sign-in failed. Try again.");
    } catch {
      setError("Sign-in failed. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    if (
      useGraphStore.getState().dirty &&
      !window.confirm("Discard unsaved changes and sign out?")
    )
      return;
    setBusy(true);
    setError("");
    try {
      const response = await auth.signOut();
      if (response.error) throw new Error("Sign-out failed");
      setAccount(null);
      useGraphStore.getState().reset();
      setRefresh((value) => value + 1);
    } catch {
      setError("Sign-out failed. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex h-full flex-col">
      {account && (
        <header className="app-bar">
          <Brand />
          <button
            className="account"
            popoverTarget="account-actions"
            aria-label={"Account options for " + account.name}
          >
            <span className="truncate text-sm">
              Signed in as {account.name}
            </span>
            <span className="avatar">
              {account.name.slice(0, 1).toUpperCase()}
            </span>
            <span aria-hidden="true">⌄</span>
          </button>
          <div popover="auto" id="account-actions">
            <button
              popoverTarget="account-actions"
              popoverTargetAction="hide"
              disabled={busy}
              onClick={() => void signOut()}
            >
              Sign out
            </button>
          </div>
        </header>
      )}
      {error && (
        <p role="alert" className="p-4">
          {error}{" "}
          <button
            onClick={() => {
              setError("");
              setRefresh((value) => value + 1);
            }}
          >
            Retry
          </button>
        </p>
      )}
      {loading || isPending ? (
        <p role="status">Checking session…</p>
      ) : account ? (
        <App key={account.id} />
      ) : (
        <section className="welcome">
          <div>
            <Brand />
            <h1>
              Design your systems.
              <br />
              <span className="text-[var(--accent)]">See the connections.</span>
            </h1>
            <p>Sign in to create and reopen your private graphs.</p>
            <button
              className="primary"
              disabled={busy}
              onClick={() => void signIn()}
            >
              Continue with GitHub
            </button>
          </div>
          <svg viewBox="0 0 480 400" aria-hidden="true" className="w-full">
            <defs>
              <pattern
                id="grid"
                width="20"
                height="20"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="10" cy="10" r="1.3" fill="#42617a" />
              </pattern>
            </defs>
            <rect width="480" height="400" fill="url(#grid)" />
            <path
              d="M240 88V165 M240 221C240 274 110 256 110 310 M240 221C240 274 370 256 370 310"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
            />
            {["Web client", "API gateway", "Auth", "Database"].map(
              (name, i) => (
                <g
                  key={name}
                  transform={`translate(${[240, 240, 110, 370][i]},${[60, 193, 338, 338][i]})`}
                >
                  <rect
                    x="-88"
                    y="-28"
                    width="176"
                    height="56"
                    rx="12"
                    fill={i === 1 ? "var(--selected)" : "var(--panel)"}
                    stroke={i === 1 ? "var(--accent)" : "#506984"}
                  />
                  <text
                    textAnchor="middle"
                    y="6"
                    fill="currentColor"
                    fontWeight="600"
                  >
                    {name}
                  </text>
                  {i > 0 && <circle cy="-28" r="5" fill="var(--accent)" />}
                  {i < 2 && <circle cy="28" r="5" fill="var(--accent)" />}
                </g>
              ),
            )}
          </svg>
        </section>
      )}
    </div>
  );
}
