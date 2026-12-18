"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function UserBar() {
  const [email, setEmail] = useState<string | null>(null);
  const [role, setRole] = useState<string>("user");

  useEffect(() => {
    const run = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      setEmail(user.email ?? null);

      const { data: prof } = await supabase
        .from("user_profiles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      setRole((prof?.role as string) || "user");
    };

    run();
  }, []);

  if (!email) return null;

  return (
    <div style={{ padding: 10, border: "1px solid #ddd", borderRadius: 8, marginBottom: 14 }}>
      Utente: <b>{email}</b> — Ruolo: <b>{role}</b>
    </div>
  );
}
