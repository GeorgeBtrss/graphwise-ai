import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { createAuthClient } from "@neon/auth";
import { BetterAuthReactAdapter } from "@neon/auth/react/adapters";
import { authProofOrigin } from "@graphwise/shared";

const auth = createAuthClient(`${authProofOrigin}/api/auth`, {
  adapter: BetterAuthReactAdapter(),
});

export function AuthProof() {
  const { data: session, isPending } = auth.useSession();
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setResult("");
  }, [session?.user.id]);
  async function signIn() {
    setBusy(true);
    setResult("");
    try {
      const response = await auth.signIn.social({
        provider: "github",
        callbackURL: `${authProofOrigin}/api/proof/callback`,
        errorCallbackURL: `${authProofOrigin}/auth-proof.html`,
      });
      if (response.error) setResult(response.error.message ?? "Sign-in failed");
    } catch {
      setResult("Sign-in failed");
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    try {
      const response = await auth.signOut();
      setResult(response.error ? "Sign-out failed" : "Signed out");
    } catch {
      setResult("Sign-out failed");
    }
  }
  async function checkPrivate() {
    try {
      const response = await fetch("/api/proof/private");
      const body: unknown = await response.json();
      setResult(
        `Protected endpoint: HTTP ${response.status}\n${JSON.stringify(body)}`,
      );
    } catch {
      setResult("Protected endpoint unavailable");
    }
  }
  return (
    <main
      style={{
        maxWidth: 720,
        margin: "40px auto",
        fontFamily: "system-ui",
        lineHeight: 1.6,
      }}
    >
      <h1>Graphwise isolated auth proof</h1>
      <p>
        Branch: graphwise-auth-proof. This proof does not access Graphwise
        graphs.
      </p>
      <p>
        {isPending
          ? "Checking session…"
          : session?.user
            ? `Signed in as ${session.user.name}`
            : "Signed out"}
      </p>
      <button disabled={busy || isPending} onClick={() => void signIn()}>
        Continue with GitHub
      </button>{" "}
      <button disabled={!session?.user} onClick={() => void signOut()}>
        Sign out
      </button>{" "}
      <button onClick={() => void checkPrivate()}>
        Check protected endpoint
      </button>
      <pre role="status">{result}</pre>
    </main>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing proof root");
createRoot(root).render(<AuthProof />);
