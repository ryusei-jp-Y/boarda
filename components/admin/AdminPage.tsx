"use client";

import { FormEvent, useEffect, useState } from "react";
import BoardApp from "@/components/board/Board";

type AuthState = "checking" | "signed-out" | "signed-in";

export default function AdminPage() {
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/admin/session", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = (await response.json()) as {
          authenticated: boolean;
          message?: string;
        };
        setAuthState(payload.authenticated ? "signed-in" : "signed-out");
        if (!response.ok && payload.message) setError(payload.message);
      })
      .catch((cause: unknown) => {
        if (cause instanceof Error && cause.name === "AbortError") return;
        setAuthState("signed-out");
        setError("管理者モードを確認できませんでした");
      });
    return () => controller.abort();
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = (await response.json()) as {
        authenticated: boolean;
        message?: string;
      };
      if (!response.ok || !payload.authenticated) {
        throw new Error(payload.message ?? "ログインできませんでした");
      }
      setPassword("");
      setAuthState("signed-in");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ログインできませんでした");
    } finally {
      setSubmitting(false);
    }
  }

  async function logout() {
    try {
      await fetch("/api/admin/session", { method: "DELETE" });
    } finally {
      setAuthState("signed-out");
      setPassword("");
      setError(null);
    }
  }

  if (authState === "signed-in") {
    return (
      <BoardApp
        adminMode
        onAdminLogout={() => void logout()}
        onAdminUnauthorized={() => {
          setAuthState("signed-out");
          setError("管理者セッションの有効期限が切れました");
        }}
      />
    );
  }

  return (
    <main className="admin-gate">
      <section className="admin-login" aria-labelledby="admin-login-title">
        <p className="admin-login__brand">Boarda</p>
        <h1 id="admin-login-title">管理者モード</h1>
        {authState === "checking" ? (
          <p className="admin-login__status">認証状態を確認しています</p>
        ) : (
          <form onSubmit={login}>
            <label className="field">
              <span>管理者パスワード</span>
              <input
                type="password"
                value={password}
                autoComplete="current-password"
                disabled={submitting}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            {error ? <p className="inline-error" role="alert">{error}</p> : null}
            <button
              type="submit"
              className="button button--primary admin-login__submit"
              disabled={!password || submitting}
            >
              {submitting ? "ログインしています" : "ログイン"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
