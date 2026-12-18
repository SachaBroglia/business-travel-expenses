"use client";

import { useRouter } from "next/navigation";

import { useState } from "react";
import { supabase } from "../../lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const updatePassword = async () => {
    setMsg(null);
    setLoading(true);

    const { error } = await supabase.auth.updateUser({ password });

    setLoading(false);

    if (error) {
      setMsg("Errore: " + error.message);
      return;
    }

    setMsg("✅ Password aggiornata! Ora puoi fare login.");
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <main style={{ padding: 40, maxWidth: 420 }}>
      <h1>Reset Password</h1>

      <label style={{ display: "block", marginTop: 16 }}>
        Nuova password
        <input
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="minimo 6 caratteri"
          style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
        />
      </label>

      <button
        onClick={updatePassword}
        disabled={loading || password.length < 6}
        style={{ padding: "10px 14px", marginTop: 14 }}
      >
        {loading ? "..." : "Aggiorna password"}
      </button>

      {msg && <p style={{ marginTop: 14 }}>{msg}</p>}
    </main>
  );
}
