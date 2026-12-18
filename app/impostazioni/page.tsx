"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import UserBar from "@/components/UserBar";

type Impostazioni = {
  id: number;
  tariffa_km: number;
  colazione_massimale: number;
  pranzo_massimale: number;
  cena_massimale: number;
  hotel_massimale: number | null;
};

export default function ImpostazioniPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [who, setWho] = useState<{ email: string | null; role: string }>({
    email: null,
    role: "user",
  });

  const [tariffaKm, setTariffaKm] = useState("0.40");
  const [colazioneMax, setColazioneMax] = useState("6");
  const [pranzoMax, setPranzoMax] = useState("15");
  const [cenaMax, setCenaMax] = useState("25");
  const [hotelMax, setHotelMax] = useState("");

  useEffect(() => {
    let active = true;
    const run = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) {
        setLoading(false);
        setMsg("Accesso richiesto.");
        return;
      }
      const { data: prof } = await supabase.from("user_profiles")
        .select("role").eq("user_id", user.id).maybeSingle();
      const { data, error } = await supabase.from("impostazioni")
        .select("*").eq("id", 1).single();
      if (!active) return;
      setWho({ email: user.email ?? null, role: prof?.role ?? "user" });
      setLoading(false);
      if (error) {
        setMsg("Errore caricamento: " + error.message);
        return;
      }
      const row = data as Impostazioni;
      setTariffaKm(String(row.tariffa_km ?? 0.4));
      setColazioneMax(String(row.colazione_massimale ?? 6));
      setPranzoMax(String(row.pranzo_massimale ?? 15));
      setCenaMax(String(row.cena_massimale ?? 25));
      setHotelMax(row.hotel_massimale === null ? "" : String(row.hotel_massimale));
      setReady(true);
    };
    void run();
    return () => { active = false; };
  }, []);

  const salva = async () => {
    setSaving(true);
    setMsg(null);

    const payload = {
      tariffa_km: Number(tariffaKm || 0),
      colazione_massimale: Number(colazioneMax || 0),
      pranzo_massimale: Number(pranzoMax || 0),
      cena_massimale: Number(cenaMax || 0),
      hotel_massimale: hotelMax === "" ? null : Number(hotelMax),
      updated_at: new Date().toISOString(),
    };

    if ([payload.tariffa_km, payload.colazione_massimale, payload.pranzo_massimale,
      payload.cena_massimale, payload.hotel_massimale ?? 0].some((v) => !Number.isFinite(v) || v < 0)) {
      setSaving(false);
      setMsg("Gli importi devono essere numeri non negativi.");
      return;
    }

    const { data, error } = await supabase
      .from("impostazioni")
      .update(payload)
      .eq("id", 1)
      .select()
      .maybeSingle();

    setSaving(false);

    if (error) {
      setMsg("❌ Non puoi salvare (solo manager): " + error.message);
      return;
    }
    if (!data) {
      setMsg("🔒 Non autorizzato: nessuna riga aggiornata (solo manager).");
      return;
    }

    setMsg("✅ Salvato!");
  };

  if (loading) return <p style={{ padding: 40 }}>Caricamento...</p>;

  const isManager = ready && who.role === "manager";

  return (
    <main style={{ padding: 40, maxWidth: 520 }}>
      <h1>Impostazioni</h1>
      <UserBar />

      <p style={{ marginTop: 6 }}>
        Qui puoi definire tariffa €/km e massimali. Solo i manager possono salvare.
      </p>

      <div style={{ marginTop: 18, display: "grid", gap: 12 }}>
        <label>
          Tariffa €/km
          <input
            type="number"
            step="0.01"
            min="0"
            value={tariffaKm}
            onChange={(e) => setTariffaKm(e.target.value)}
            disabled={!isManager}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Massimale colazione (€)
          <input
            type="number"
            step="0.01"
            min="0"
            value={colazioneMax}
            onChange={(e) => setColazioneMax(e.target.value)}
            disabled={!isManager}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Massimale pranzo (€)
          <input
            type="number"
            step="0.01"
            min="0"
            value={pranzoMax}
            onChange={(e) => setPranzoMax(e.target.value)}
            disabled={!isManager}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Massimale cena (€)
          <input
            type="number"
            step="0.01"
            min="0"
            value={cenaMax}
            onChange={(e) => setCenaMax(e.target.value)}
            disabled={!isManager}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Massimale hotel per notte (€) (opzionale)
          <input
            type="number"
            step="0.01"
            min="0"
            value={hotelMax}
            onChange={(e) => setHotelMax(e.target.value)}
            placeholder="lascia vuoto se non c'è limite"
            disabled={!isManager}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>
      </div>

      <div style={{ marginTop: 16, display: "flex", gap: 10 }}>
        <button
          onClick={salva}
          disabled={saving || !isManager}
          style={{ padding: "10px 14px" }}
        >
          {saving ? "Salvo..." : "Salva"}
        </button>

        <a href="/dashboard">
          <button style={{ padding: "10px 14px" }}>⬅️ Home</button>
        </a>
      </div>

      {msg && <p style={{ marginTop: 14 }}>{msg}</p>}
    </main>
  );
}
