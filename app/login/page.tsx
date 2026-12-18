"use client";

import { useRouter } from "next/navigation";

import { useState } from "react";
import { supabase } from "../../lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const signIn = async () => {
    try {

      setMsg(null);
      setLoading(true);

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });


      if (error) {
        setMsg("Errore: " + error.message);
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch (e: unknown) {
      setMsg("Errore (catch): " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setLoading(false);
    }
  };

  const signUp = async () => {
    try {

      setMsg(null);
      setLoading(true);

      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard` },
      });


      if (error) {
        setMsg("Errore: " + error.message);
        return;
      }

      setMsg("✅ Account creato! Controlla la mail se è richiesta conferma.");
    } catch (e: unknown) {
      setMsg("Errore (catch): " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setLoading(false);
    }
  };

  const forgotPassword = async () => {
    try {

      setMsg(null);
      setLoading(true);

      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;

      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
      });


      if (error) {
        setMsg("Errore: " + error.message);
        return;
      }

      setMsg("📩 Ti ho inviato una mail per reimpostare la password.");
    } catch (e: unknown) {
      setMsg("Errore (catch): " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setLoading(false);
    }
  };

  const disabledEmail = !email.includes("@");
  const disabledPass = password.length < 6;

  return (
    <main style={{ padding: 40, maxWidth: 420 }}>
      <h1>Login</h1>

      <label style={{ display: "block", marginTop: 16 }}>
        Email
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nome@azienda.com"
          style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
        />
      </label>

      <label style={{ display: "block", marginTop: 12 }}>
        Password
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="********"
          style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
        />
      </label>

      <div style={{ marginTop: 14, display: "flex", gap: 10 }}>
        <button
          type="button"
          onClick={signIn}
          disabled={loading || disabledEmail || disabledPass}
          style={{ padding: "10px 14px" }}
        >
          {loading ? "..." : "Accedi"}
        </button>

        <button
          type="button"
          onClick={signUp}
          disabled={loading || disabledEmail || disabledPass}
          style={{ padding: "10px 14px" }}
        >
          {loading ? "..." : "Crea account"}
        </button>
      </div>

      <div style={{ marginTop: 14 }}>
        <button
          type="button"
          onClick={forgotPassword}
          disabled={loading || disabledEmail}
          style={{ padding: "10px 14px" }}
        >
          {loading ? "..." : "Password dimenticata?"}
        </button>
      </div>

      {msg && <p style={{ marginTop: 14 }}>{msg}</p>}
    </main>
  );
}
