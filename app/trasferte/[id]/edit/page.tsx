"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { calcTrasferta } from "@/lib/trasferte/calcoli";
import { validateTrip } from "@/lib/trasferte/validation";
import UserBar from "@/components/UserBar";

type Trasferta = {
  id: string;

  data_inizio: string;
  data_fine: string | null;
  destinazione: string;
  cliente_progetto: string | null;
  motivo: string | null;
  note: string | null;

  stato: "da_elaborare" | "approvato";

  km_partenza: number | null;
  km_arrivo: number | null;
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
  extra_descrizione: string | null;

  anticipo: number | null;
};

function n(v: string) {
  if (v.trim() === "") return 0;
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
}
function ni(v: string) {
  if (v.trim() === "") return 0;
  const x = Number(v);
  return Number.isFinite(x) ? Math.trunc(x) : 0;
}

export default function EditTrasfertaPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [role, setRole] = useState<string>("user");

  const [stato, setStato] = useState<"da_elaborare" | "approvato">("da_elaborare");

  // base
  const [dataInizio, setDataInizio] = useState("");
  const [dataFine, setDataFine] = useState("");
  const [destinazione, setDestinazione] = useState("");
  const [clienteProgetto, setClienteProgetto] = useState("");
  const [motivo, setMotivo] = useState("");
  const [note, setNote] = useState("");

  // trasporto
  const [kmPartenza, setKmPartenza] = useState("");
  const [kmArrivo, setKmArrivo] = useState("");
  const [tariffaKm, setTariffaKm] = useState("0.40");
  const [pedaggi, setPedaggi] = useState("0");
  const [parcheggi, setParcheggi] = useState("0");

  // pasti
  const [colazioneQta, setColazioneQta] = useState("0");
  const [colazioneMassimale, setColazioneMassimale] = useState("6");
  const [colazioneImporto, setColazioneImporto] = useState("0");

  const [pranzoQta, setPranzoQta] = useState("0");
  const [pranzoMassimale, setPranzoMassimale] = useState("15");
  const [pranzoImporto, setPranzoImporto] = useState("0");

  const [cenaQta, setCenaQta] = useState("0");
  const [cenaMassimale, setCenaMassimale] = useState("25");
  const [cenaImporto, setCenaImporto] = useState("0");

  // hotel
  const [notti, setNotti] = useState("0");
  const [hotelImporto, setHotelImporto] = useState("0");
  const [hotelMassimale, setHotelMassimale] = useState("");

  // extra + anticipo
  const [extraImporto, setExtraImporto] = useState("0");
  const [extraDescrizione, setExtraDescrizione] = useState("");
  const [anticipo, setAnticipo] = useState("0");

  const kmTotali = useMemo(() => {
    const kp = n(kmPartenza);
    const ka = n(kmArrivo);
    const diff = ka - kp;
    return diff > 0 ? diff : 0;
  }, [kmPartenza, kmArrivo]);

  const calcoli = useMemo(() => {
    return calcTrasferta({
      km: kmTotali,
      tariffa_km: n(tariffaKm),
      pedaggi: n(pedaggi),
      parcheggi: n(parcheggi),

      colazione_qta: ni(colazioneQta),
      colazione_massimale: n(colazioneMassimale),
      colazione_importo: n(colazioneImporto),

      pranzo_qta: ni(pranzoQta),
      pranzo_massimale: n(pranzoMassimale),
      pranzo_importo: n(pranzoImporto),

      cena_qta: ni(cenaQta),
      cena_massimale: n(cenaMassimale),
      cena_importo: n(cenaImporto),

      notti: ni(notti),
      hotel_importo: n(hotelImporto),
      hotel_massimale: hotelMassimale === "" ? null : n(hotelMassimale),

      extra_importo: n(extraImporto),
      anticipo: n(anticipo),
    });
  }, [
    kmTotali,
    tariffaKm,
    pedaggi,
    parcheggi,
    colazioneQta,
    colazioneMassimale,
    colazioneImporto,
    pranzoQta,
    pranzoMassimale,
    pranzoImporto,
    cenaQta,
    cenaMassimale,
    cenaImporto,
    notti,
    hotelImporto,
    hotelMassimale,
    extraImporto,
    anticipo,
  ]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    const run = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;
      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: prof } = await supabase
        .from("user_profiles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;
      setRole((prof?.role as string) || "user");

      // carico trasferta
      const { data, error } = await supabase.from("trasferte").select("*").eq("id", id).single();

      if (!active) return;
      if (error) {
        setLoading(false);
        setMsg("❌ Errore caricamento trasferta: " + error.message);
        return;
      }

      const t = data as Trasferta;

      setStato(t.stato);
      // Mantiene le condizioni registrate alla creazione, non quelle correnti.
      setTariffaKm(String(t.tariffa_km ?? 0));
      setColazioneMassimale(String(t.colazione_massimale ?? 0));
      setPranzoMassimale(String(t.pranzo_massimale ?? 0));
      setCenaMassimale(String(t.cena_massimale ?? 0));
      setHotelMassimale(t.hotel_massimale === null ? "" : String(t.hotel_massimale));

      setDataInizio(t.data_inizio ?? "");
      setDataFine(t.data_fine ?? "");
      setDestinazione(t.destinazione ?? "");
      setClienteProgetto(t.cliente_progetto ?? "");
      setMotivo(t.motivo ?? "");
      setNote(t.note ?? "");

      setKmPartenza(t.km_partenza === null ? "" : String(t.km_partenza));
      setKmArrivo(t.km_arrivo === null ? "" : String(t.km_arrivo));

      setPedaggi(String(t.pedaggi ?? 0));
      setParcheggi(String(t.parcheggi ?? 0));

      setColazioneQta(String(t.colazione_qta ?? 0));
      setColazioneImporto(String(t.colazione_importo ?? 0));

      setPranzoQta(String(t.pranzo_qta ?? 0));
      setPranzoImporto(String(t.pranzo_importo ?? 0));

      setCenaQta(String(t.cena_qta ?? 0));
      setCenaImporto(String(t.cena_importo ?? 0));

      setNotti(String(t.notti ?? 0));
      setHotelImporto(String(t.hotel_importo ?? 0));

      setExtraImporto(String(t.extra_importo ?? 0));
      setExtraDescrizione(t.extra_descrizione ?? "");

      setAnticipo(String(t.anticipo ?? 0));

      setLoadedId(id);
      setLoading(false);
    };
    void run();
    return () => { active = false; };
  }, [id, router]);

  const isManager = role === "manager";
  const isLocked = stato === "approvato";
  const canApprove = loadedId === id && isManager && stato === "da_elaborare";

  const salva = async () => {
    setSaving(true);
    setMsg(null);

    if (loadedId !== id || isLocked) {
      setSaving(false);
      setMsg("Questa trasferta e approvata: non modificabile.");
      return;
    }

    const validationError = validateTrip({
      start: dataInizio, end: dataFine, destination: destinazione,
      odometerStart: kmPartenza, odometerEnd: kmArrivo,
      amounts: [pedaggi, parcheggi, colazioneImporto, pranzoImporto, cenaImporto, hotelImporto, extraImporto, anticipo],
      quantities: [colazioneQta, pranzoQta, cenaQta, notti],
    });
    if (validationError) {
      setSaving(false);
      setMsg(validationError);
      return;
    }

    const payload: Partial<Omit<Trasferta, "id" | "stato">> = {
      data_inizio: dataInizio,
      data_fine: dataFine || null,
      destinazione: destinazione.trim(),
      cliente_progetto: clienteProgetto.trim() || null,
      motivo: motivo.trim() || null,
      note: note.trim() || null,

      km_partenza: kmPartenza === "" ? null : n(kmPartenza),
      km_arrivo: kmArrivo === "" ? null : n(kmArrivo),
      km: kmTotali,

      tariffa_km: n(tariffaKm), // da impostazioni (read-only)

      pedaggi: n(pedaggi),
      parcheggi: n(parcheggi),

      colazione_qta: ni(colazioneQta),
      colazione_massimale: n(colazioneMassimale),
      colazione_importo: n(colazioneImporto),

      pranzo_qta: ni(pranzoQta),
      pranzo_massimale: n(pranzoMassimale),
      pranzo_importo: n(pranzoImporto),

      cena_qta: ni(cenaQta),
      cena_massimale: n(cenaMassimale),
      cena_importo: n(cenaImporto),

      notti: ni(notti),
      hotel_importo: n(hotelImporto),
      hotel_massimale: hotelMassimale === "" ? null : n(hotelMassimale),

      extra_importo: n(extraImporto),
      extra_descrizione: extraDescrizione.trim() || null,

      anticipo: n(anticipo),
    };

    const { data, error } = await supabase
      .from("trasferte")
      .update(payload)
      .eq("id", id)
      .select()
      .maybeSingle();

    setSaving(false);

    if (error) {
      setMsg("❌ Errore salvataggio: " + error.message);
      return;
    }
    if (!data) {
      setMsg("❌ Non aggiornata (forse non autorizzato).");
      return;
    }

    setMsg("✅ Salvata!");
  };

  const approva = async () => {
    if (!canApprove) {
      setMsg("Solo un manager puo approvare una trasferta da elaborare.");
      return;
    }

    if (!window.confirm("Approverai i dati già salvati. Eventuali modifiche non salvate verranno scartate. Continuare?")) return;
    setSaving(true);
    setMsg(null);

    const { data, error } = await supabase
      .from("trasferte")
      .update({ stato: "approvato" })
      .eq("id", id)
      .select()
      .maybeSingle();

    setSaving(false);

    if (error) {
      setMsg("❌ Errore approvazione: " + error.message);
      return;
    }
    if (!data) {
      setMsg("❌ Non aggiornata (forse non autorizzato).");
      return;
    }

    setStato("approvato");
    router.replace("/trasferte");
  };

  if (loading) return <p style={{ padding: 40 }}>Caricamento...</p>;

  return (
    <main style={{ padding: 40, maxWidth: 900 }}>
      <h1>Modifica trasferta</h1>
      <UserBar />

      <p style={{ marginTop: 6 }}>
        Stato: <b>{stato}</b> {isLocked ? "🔒" : ""}
      </p>

      {isLocked && (
        <p style={{ marginTop: 8, background: "#fff3cd", padding: 10, borderRadius: 8 }}>
          Questa trasferta è <b>approvata</b>: non puoi più modificarla.
        </p>
      )}

      <h3 style={{ marginTop: 18 }}>Info base</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <label>
          Data inizio*
          <input
            type="date"
            value={dataInizio}
            onChange={(e) => setDataInizio(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Data fine
          <input
            type="date"
            value={dataFine}
            onChange={(e) => setDataFine(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label style={{ gridColumn: "1 / -1" }}>
          Destinazione*
          <input
            value={destinazione}
            onChange={(e) => setDestinazione(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Cliente / Progetto
          <input
            value={clienteProgetto}
            onChange={(e) => setClienteProgetto(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <div />

        <label style={{ gridColumn: "1 / -1" }}>
          Motivo
          <input
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label style={{ gridColumn: "1 / -1" }}>
          Note
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, minHeight: 80 }}
          />
        </label>
      </div>

      <h3 style={{ marginTop: 22 }}>Trasporto</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
        <label>
          Km partenza (contachilometri)
          <input
            type="number"
            min="0"
            step="0.01"
            value={kmPartenza}
            onChange={(e) => setKmPartenza(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Km arrivo (contachilometri)
          <input
            type="number"
            min="0"
            step="0.01"
            value={kmArrivo}
            onChange={(e) => setKmArrivo(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Km totali (calcolati)
          <input
            value={kmTotali.toFixed(2)}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <label>
          Tariffa €/km (da impostazioni)
          <input
            value={tariffaKm}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <label>
          Rimborso km (calcolato)
          <input
            value={calcoli.rimborso_km.toFixed(2)}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <div />

        <label>
          Pedaggi €
          <input
            type="number"
            min="0"
            step="0.01"
            value={pedaggi}
            onChange={(e) => setPedaggi(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Parcheggi €
          <input
            type="number"
            min="0"
            step="0.01"
            value={parcheggi}
            onChange={(e) => setParcheggi(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>
      </div>

      <h3 style={{ marginTop: 22 }}>Pasti</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 12 }}>
        <div style={{ gridColumn: "1 / -1", fontWeight: 700 }}>Colazione</div>

        <label>
          Q.ta
          <input
            type="number"
            min="0"
            value={colazioneQta}
            onChange={(e) => setColazioneQta(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Massimale EUR (da impostazioni)
          <input
            type="number"
            min="0"
            step="0.01"
            value={colazioneMassimale}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <label>
          Speso EUR
          <input
            type="number"
            min="0"
            step="0.01"
            value={colazioneImporto}
            onChange={(e) => setColazioneImporto(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Rimborsabile EUR
          <input
            value={calcoli.colazione_rimborsabile.toFixed(2)}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <div style={{ gridColumn: "1 / -1", fontWeight: 700, marginTop: 6 }}>Pranzo</div>

        <label>
          Q.ta
          <input
            type="number"
            min="0"
            value={pranzoQta}
            onChange={(e) => setPranzoQta(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Massimale EUR (da impostazioni)
          <input
            type="number"
            min="0"
            step="0.01"
            value={pranzoMassimale}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <label>
          Speso EUR
          <input
            type="number"
            min="0"
            step="0.01"
            value={pranzoImporto}
            onChange={(e) => setPranzoImporto(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Rimborsabile EUR
          <input
            value={calcoli.pranzo_rimborsabile.toFixed(2)}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <div style={{ gridColumn: "1 / -1", fontWeight: 700, marginTop: 6 }}>Cena</div>

        <label>
          Q.ta
          <input
            type="number"
            min="0"
            value={cenaQta}
            onChange={(e) => setCenaQta(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Massimale EUR (da impostazioni)
          <input
            type="number"
            min="0"
            step="0.01"
            value={cenaMassimale}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <label>
          Speso EUR
          <input
            type="number"
            min="0"
            step="0.01"
            value={cenaImporto}
            onChange={(e) => setCenaImporto(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Rimborsabile EUR
          <input
            value={calcoli.cena_rimborsabile.toFixed(2)}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>
      </div>

      <h3 style={{ marginTop: 22 }}>Alloggio</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 12 }}>
        <label>
          Notti
          <input
            type="number"
            min="0"
            value={notti}
            onChange={(e) => setNotti(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Hotel speso EUR
          <input
            type="number"
            min="0"
            step="0.01"
            value={hotelImporto}
            onChange={(e) => setHotelImporto(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Massimale/notte EUR (da impostazioni)
          <input
            type="number"
            min="0"
            step="0.01"
            value={hotelMassimale}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <label>
          Rimborsabile EUR
          <input
            value={calcoli.hotel_rimborsabile.toFixed(2)}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>
      </div>

      <h3 style={{ marginTop: 22 }}>Extra e anticipo</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr 1fr", gap: 12 }}>
        <label>
          Extra EUR
          <input
            type="number"
            min="0"
            step="0.01"
            value={extraImporto}
            onChange={(e) => setExtraImporto(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Descrizione extra
          <input
            value={extraDescrizione}
            onChange={(e) => setExtraDescrizione(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Anticipo EUR
          <input
            type="number"
            min="0"
            step="0.01"
            value={anticipo}
            onChange={(e) => setAnticipo(e.target.value)}
            disabled={isLocked}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>
      </div>

      <h3 style={{ marginTop: 22 }}>Totali (calcolati)</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, maxWidth: 520 }}>
        <label>
          Totale rimborsabile €
          <input
            value={calcoli.totale_rimborsabile.toFixed(2)}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <label>
          Saldo da ricevere €
          <input
            value={calcoli.saldo_da_ricevere.toFixed(2)}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>
      </div>

      <div style={{ marginTop: 18, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button onClick={salva} disabled={saving || isLocked || loadedId !== id} style={{ padding: "10px 14px" }}>
          {saving ? "Salvo..." : "Salva modifiche"}
        </button>

        {isManager && (
          <button onClick={approva} disabled={saving || !canApprove} style={{ padding: "10px 14px" }}>
            ✅ Approva (blocca)
          </button>
        )}

        <a href="/trasferte">
          <button style={{ padding: "10px 14px" }}>⬅️ Elenco trasferte</button>
        </a>
      </div>

      {msg && <p style={{ marginTop: 14 }}>{msg}</p>}
    </main>
  );
}
