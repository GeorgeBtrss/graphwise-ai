import { useEffect, useState } from "react";
import { sessionResponseSchema, type Account } from "@graphwise/shared";
import { auth } from "./client";
import { App } from "../App";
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
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-800 bg-slate-900/60 px-5 py-3">
        {account && (
          <>
            <strong className="mr-auto text-lg tracking-tight">
              <span className="text-sky-300" aria-hidden="true">
                ◇{" "}
              </span>
              Graphwise
            </strong>
            <span className="max-w-full truncate text-sm text-slate-300">
              Signed in as {account.name}
            </span>
            <button disabled={busy} onClick={() => void signOut()}>
              Sign out
            </button>
          </>
        )}
      </header>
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
        <section className="p-8">
          <h1>Graphwise</h1>
          <p>Sign in to create and reopen your private graphs.</p>
          <button disabled={busy} onClick={() => void signIn()}>
            Continue with GitHub
          </button>
        </section>
      )}
    </div>
  );
}
