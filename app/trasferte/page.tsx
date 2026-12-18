"use client";

import { useRouter } from "next/navigation";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { calcTrasferta } from "@/lib/trasferte/calcoli";
import UserBar from "@/components/UserBar";

type TrasfertaRow = {
  id: string;
  data_inizio: string;
  data_fine: string | null;
  destinazione: string;
  stato: "da_elaborare" | "approvato";

  km: number | null;
  tariffa_km: number | null;
  pedaggi: number | null;
  parcheggi: number | null;

  colazione_qta: number | null;
  colazione_massimale: number | null;
  colazione_importo: number | null;

  pranzo_qta: number | null;
  pranzo_massimale: number | null;
  pranzo_importo: number | null;

  cena_qta: number | null;
  cena_massimale: number | null;
  cena_importo: number | null;

  notti: number | null;
  hotel_importo: number | null;
  hotel_massimale: number | null;

  extra_importo: number | null;
  anticipo: number | null;

  created_at: string;
};

export default function TrasfertePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [rows, setRows] = useState<TrasfertaRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [role, setRole] = useState<string>("user");

  const fetchTrips = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data: prof } = await supabase.from("user_profiles")
      .select("role").eq("user_id", user.id).maybeSingle();
    const { data, error } = await supabase.from("trasferte")
      .select("*").order("data_inizio", { ascending: false });
    return { role: (prof?.role as string) || "user", rows: data as TrasfertaRow[] | null, error };
  }, []);

  const applyTrips = useCallback((result: Awaited<ReturnType<typeof fetchTrips>>) => {
    if (!result) {
      router.replace("/login");
      return;
    }
    setRole(result.role);
    setLoading(false);
    if (result.error) {
      setRows([]);
      setMsg("Errore caricamento: " + result.error.message);
      return;
    }
    setRows(result.rows ?? []);
  }, [router]);

  const carica = async () => {
    applyTrips(await fetchTrips());
  };

  useEffect(() => {
    let active = true;
    void fetchTrips().then((result) => {
      if (active) applyTrips(result);
    });
    return () => { active = false; };
  }, [fetchTrips, applyTrips]);

  const listaConTotali = useMemo(() => {
    return rows.map((r) => {
      const calc = calcTrasferta({
        km: r.km ?? 0,
        tariffa_km: r.tariffa_km ?? 0,
        pedaggi: r.pedaggi ?? 0,
        parcheggi: r.parcheggi ?? 0,

        colazione_qta: r.colazione_qta ?? 0,
        colazione_massimale: r.colazione_massimale ?? 0,
        colazione_importo: r.colazione_importo ?? 0,

        pranzo_qta: r.pranzo_qta ?? 0,
        pranzo_massimale: r.pranzo_massimale ?? 0,
        pranzo_importo: r.pranzo_importo ?? 0,

        cena_qta: r.cena_qta ?? 0,
        cena_massimale: r.cena_massimale ?? 0,
        cena_importo: r.cena_importo ?? 0,

        notti: r.notti ?? 0,
        hotel_importo: r.hotel_importo ?? 0,
        hotel_massimale: r.hotel_massimale,

        extra_importo: r.extra_importo ?? 0,
        anticipo: r.anticipo ?? 0,
      });

      return { ...r, calc };
    });
  }, [rows]);

  const approva = async (id: string) => {
    if (role !== "manager") {
      setMsg("Solo un manager puo approvare una trasferta.");
      return;
    }

    setBusyId(id);
    setMsg(null);

    const { data, error } = await supabase
      .from("trasferte")
      .update({ stato: "approvato" })
      .eq("id", id)
      .select()
      .maybeSingle();

    setBusyId(null);

    if (error) {
      setMsg("❌ Errore approvazione: " + error.message);
      return;
    }
    if (!data) {
      setMsg("❌ Non aggiornata (forse non autorizzato).");
      return;
    }

    setLoading(true);
    await carica();
  };

  if (loading) return <p style={{ padding: 40 }}>Caricamento...</p>;

  return (
    <main style={{ padding: 40, maxWidth: 980 }}>
      <h1>Elenco trasferte</h1>
      <UserBar />

      <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <a href="/trasferte/new">
          <button style={{ padding: "10px 14px" }}>➕ Nuova trasferta</button>
        </a>

        <a href="/dashboard">
          <button style={{ padding: "10px 14px" }}>🏠 Home</button>
        </a>

        <button onClick={() => { setMsg(null); setLoading(true); void carica(); }} style={{ padding: "10px 14px" }}>
          🔄 Aggiorna
        </button>
      </div>

      {msg && <p style={{ marginTop: 14 }}>{msg}</p>}

      {listaConTotali.length === 0 ? (
        <p style={{ marginTop: 18 }}>Nessuna trasferta salvata.</p>
      ) : (
        <div style={{ marginTop: 18, border: "1px solid #ddd", borderRadius: 10, overflow: "hidden" }}>
          {/* Header */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "170px 1fr 140px 260px",
              padding: 10,
              background: "#f5f5f5",
              fontWeight: 700,
            }}
          >
            <div>Date</div>
            <div>Destinazione</div>
            <div style={{ textAlign: "right" }}>Totale €</div>
            <div style={{ textAlign: "right" }}>Azioni</div>
          </div>

          {/* Righe */}
          {listaConTotali.map((t) => {
            const date =
              t.data_fine && t.data_fine !== t.data_inizio
                ? `${t.data_inizio} → ${t.data_fine}`
                : t.data_inizio;

            const isManager = role === "manager";
            const isEditable = t.stato === "da_elaborare";
            const canApprove = isManager && t.stato === "da_elaborare";

            return (
              <div
                key={t.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "170px 1fr 140px 260px",
                  padding: 10,
                  borderTop: "1px solid #eee",
                  alignItems: "center",
                }}
              >
                <div>{date}</div>
                <div style={{ fontWeight: 600 }}>{t.destinazione}</div>
                <div style={{ textAlign: "right" }}>{t.calc.totale_rimborsabile.toFixed(2)}</div>

                <div style={{ textAlign: "right", display: "flex", gap: 8, justifyContent: "flex-end" }}>
                  {isEditable ? (
                    <>
                      <a href={`/trasferte/${t.id}/edit`}>
                        <button style={{ padding: "8px 10px" }}>✏️ Modifica</button>
                      </a>

                      {canApprove && (
                        <button
                          onClick={() => approva(t.id)}
                          disabled={busyId === t.id}
                          style={{ padding: "8px 10px" }}
                        >
                          {busyId === t.id ? "..." : "✅ Approva"}
                        </button>
                      )}
                    </>
                  ) : (
                    <span style={{ opacity: 0.7 }}>🔒 Approvata</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
