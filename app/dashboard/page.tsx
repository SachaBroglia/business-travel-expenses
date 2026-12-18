"use client";

import { useRouter } from "next/navigation";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";


export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState<string | null>(null);
  const [role, setRole] = useState<string>("user");

  useEffect(() => {
    const run = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      setEmail(user.email ?? null);

      const { data: prof } = await supabase
        .from("user_profiles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      setRole((prof?.role as string) || "user");

      setLoading(false);
    };

    run();
  }, [router]);

  if (loading) return <p style={{ padding: 40 }}>Caricamento...</p>;

  return (
    <main style={{ padding: 40 }}>
      <div
        style={{
          padding: 12,
          border: "1px solid #ddd",
          borderRadius: 8,
          maxWidth: 700,
          marginBottom: 16,
        }}
      >
        <div>
          Utente: <b>{email}</b>
        </div>
        <div>
          Ruolo: <b>{role}</b>
        </div>
      </div>


      <h1>Home</h1>

      <div style={{ marginTop: 20, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <a href="/trasferte/new">
          <button style={{ padding: "10px 14px" }}>➕ Nuova trasferta</button>
        </a>

        <a href="/trasferte">
          <button style={{ padding: "10px 14px" }}>📄 Elenco trasferte</button>
        </a>

        {role === "manager" && (
  <a href="/impostazioni">
    <button style={{ padding: "10px 14px" }}>⚙️ Impostazioni</button>
  </a>
)}


        <button
          style={{ padding: "10px 14px" }}
          onClick={async () => {
            await supabase.auth.signOut();
            router.refresh();
            router.replace("/login");
          }}
        >
          🚪 Logout
        </button>
      </div>
    </main>
  );
}
