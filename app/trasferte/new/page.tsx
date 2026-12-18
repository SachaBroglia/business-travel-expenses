"use client";

import { useRouter } from "next/navigation";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { calcTrasferta } from "@/lib/trasferte/calcoli";
import { validateTrip } from "@/lib/trasferte/validation";
import UserBar from "@/components/UserBar";

type Impostazioni = {
  id: number;
  tariffa_km: number;
  colazione_massimale: number;
  pranzo_massimale: number;
  cena_massimale: number;
  hotel_massimale: number | null;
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

export default function NuovaTrasfertaPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [settingsReady, setSettingsReady] = useState(false);

  // --- campi base
  const [dataInizio, setDataInizio] = useState("");
  const [dataFine, setDataFine] = useState("");
  const [destinazione, setDestinazione] = useState("");
  const [clienteProgetto, setClienteProgetto] = useState("");
  const [motivo, setMotivo] = useState("");
  const [note, setNote] = useState("");

  // --- trasporto (contachilometri)
  const [kmPartenza, setKmPartenza] = useState("");
  const [kmArrivo, setKmArrivo] = useState("");

  // tariffa SOLO da impostazioni (read-only)
  const [tariffaKm, setTariffaKm] = useState("0.40");
  const [pedaggi, setPedaggi] = useState("0");
  const [parcheggi, setParcheggi] = useState("0");

  // --- colazione / pranzo / cena (massimali SOLO da impostazioni)
  const [colazioneQta, setColazioneQta] = useState("0");
  const [colazioneMassimale, setColazioneMassimale] = useState("6");
  const [colazioneImporto, setColazioneImporto] = useState("0");

  const [pranzoQta, setPranzoQta] = useState("0");
  const [pranzoMassimale, setPranzoMassimale] = useState("15");
  const [pranzoImporto, setPranzoImporto] = useState("0");

  const [cenaQta, setCenaQta] = useState("0");
  const [cenaMassimale, setCenaMassimale] = useState("25");
  const [cenaImporto, setCenaImporto] = useState("0");

  // --- hotel
  const [notti, setNotti] = useState("0");
  const [hotelImporto, setHotelImporto] = useState("0");
  const [hotelMassimale, setHotelMassimale] = useState(""); // opzionale (ma arriva da impostazioni)

  // --- extra + anticipo
  const [extraImporto, setExtraImporto] = useState("0");
  const [extraDescrizione, setExtraDescrizione] = useState("");
  const [anticipo, setAnticipo] = useState("0");

  // 1) carico impostazioni e metto default
  useEffect(() => {
    let active = true;
    const run = async () => {
      const { data, error } = await supabase
        .from("impostazioni").select("*").eq("id", 1).single();
      if (!active) return;
      if (error) {
        setLoading(false);
        setMsg("Errore caricamento impostazioni: " + error.message);
        return;
      }
      const row = data as Impostazioni;
      setTariffaKm(String(row.tariffa_km ?? 0.4));
      setColazioneMassimale(String(row.colazione_massimale ?? 6));
      setPranzoMassimale(String(row.pranzo_massimale ?? 15));
      setCenaMassimale(String(row.cena_massimale ?? 25));
      setHotelMassimale(row.hotel_massimale === null ? "" : String(row.hotel_massimale));
      setSettingsReady(true);
      setLoading(false);
    };
    void run();
    return () => { active = false; };
  }, []);

  // 2) km totali automatici
  const kmTotali = useMemo(() => {
    const kp = n(kmPartenza);
    const ka = n(kmArrivo);
    const diff = ka - kp;
    return diff > 0 ? diff : 0;
  }, [kmPartenza, kmArrivo]);

  // 3) calcoli live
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

  const salva = async () => {
    setSaving(true);
    setMsg(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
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

    if (!settingsReady) {
      setSaving(false);
      setMsg("Impostazioni non disponibili.");
      return;
    }

    // Stato: sempre da_elaborare quando crei
    const payload = {
      user_id: user.id,

      data_inizio: dataInizio,
      data_fine: dataFine || null,
      destinazione: destinazione.trim(),
      cliente_progetto: clienteProgetto.trim() || null,
      motivo: motivo.trim() || null,
      note: note.trim() || null,

      stato: "da_elaborare",

      // contachilometri
      km_partenza: kmPartenza === "" ? null : n(kmPartenza),
      km_arrivo: kmArrivo === "" ? null : n(kmArrivo),

      // km totali calcolati
      km: kmTotali,

      // tariffa e massimali salvati (ma l’utente non li può cambiare)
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
      extra_descrizione: extraDescrizione.trim() || null,

      anticipo: n(anticipo),
    };

    const { error } = await supabase.from("trasferte").insert(payload);

    setSaving(false);

    if (error) {
      setMsg("❌ Errore salvataggio: " + error.message);
      return;
    }

    router.replace("/trasferte");
  };

  if (loading) return <p style={{ padding: 40 }}>Caricamento...</p>;

  return (
    <main style={{ padding: 40, maxWidth: 900 }}>
      <h1>Nuova trasferta</h1>
      <UserBar />

      {/* INFO BASE */}
      <h3 style={{ marginTop: 18 }}>Info base</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <label>
          Data inizio*
          <input
            type="date"
            value={dataInizio}
            onChange={(e) => setDataInizio(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Data fine
          <input
            type="date"
            value={dataFine}
            onChange={(e) => setDataFine(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label style={{ gridColumn: "1 / -1" }}>
          Destinazione*
          <input
            value={destinazione}
            onChange={(e) => setDestinazione(e.target.value)}
            placeholder="Es. Milano"
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Cliente / Progetto
          <input
            value={clienteProgetto}
            onChange={(e) => setClienteProgetto(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          (Stato)
          <input
            value="da_elaborare"
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <label style={{ gridColumn: "1 / -1" }}>
          Motivo
          <input
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label style={{ gridColumn: "1 / -1" }}>
          Note
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, minHeight: 80 }}
          />
        </label>
      </div>

      {/* TRASPORTO */}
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
            type="number"
            min="0"
            step="0.01"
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
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>
      </div>

      {/* PASTI */}
      <h3 style={{ marginTop: 22 }}>Pasti</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 12 }}>
        <div style={{ gridColumn: "1 / -1", fontWeight: 700 }}>Colazione</div>

        <label>
          Q.tà
          <input
            type="number"
            min="0"
            value={colazioneQta}
            onChange={(e) => setColazioneQta(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Massimale € (da impostazioni)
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
          Speso €
          <input
            type="number"
            min="0"
            step="0.01"
            value={colazioneImporto}
            onChange={(e) => setColazioneImporto(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Rimborsabile €
          <input
            value={calcoli.colazione_rimborsabile.toFixed(2)}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <div style={{ gridColumn: "1 / -1", fontWeight: 700, marginTop: 6 }}>Pranzo</div>

        <label>
          Q.tà
          <input
            type="number"
            min="0"
            value={pranzoQta}
            onChange={(e) => setPranzoQta(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Massimale € (da impostazioni)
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
          Speso €
          <input
            type="number"
            min="0"
            step="0.01"
            value={pranzoImporto}
            onChange={(e) => setPranzoImporto(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Rimborsabile €
          <input
            value={calcoli.pranzo_rimborsabile.toFixed(2)}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>

        <div style={{ gridColumn: "1 / -1", fontWeight: 700, marginTop: 6 }}>Cena</div>

        <label>
          Q.tà
          <input
            type="number"
            min="0"
            value={cenaQta}
            onChange={(e) => setCenaQta(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Massimale € (da impostazioni)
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
          Speso €
          <input
            type="number"
            min="0"
            step="0.01"
            value={cenaImporto}
            onChange={(e) => setCenaImporto(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Rimborsabile €
          <input
            value={calcoli.cena_rimborsabile.toFixed(2)}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>
      </div>

      {/* HOTEL */}
      <h3 style={{ marginTop: 22 }}>Alloggio</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 12 }}>
        <label>
          Notti
          <input
            type="number"
            min="0"
            value={notti}
            onChange={(e) => setNotti(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Hotel speso €
          <input
            type="number"
            min="0"
            step="0.01"
            value={hotelImporto}
            onChange={(e) => setHotelImporto(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Massimale/notte € (da impostazioni, opzionale)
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
          Rimborsabile €
          <input
            value={calcoli.hotel_rimborsabile.toFixed(2)}
            readOnly
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, background: "#f5f5f5" }}
          />
        </label>
      </div>

      {/* EXTRA + ANTICIPO */}
      <h3 style={{ marginTop: 22 }}>Extra e anticipo</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr 1fr", gap: 12 }}>
        <label>
          Extra €
          <input
            type="number"
            min="0"
            step="0.01"
            value={extraImporto}
            onChange={(e) => setExtraImporto(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Descrizione extra
          <input
            value={extraDescrizione}
            onChange={(e) => setExtraDescrizione(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>

        <label>
          Anticipo €
          <input
            type="number"
            min="0"
            step="0.01"
            value={anticipo}
            onChange={(e) => setAnticipo(e.target.value)}
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6 }}
          />
        </label>
      </div>

      {/* TOTALI */}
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
        <button onClick={salva} disabled={saving || !settingsReady} style={{ padding: "10px 14px" }}>
          {saving ? "Salvataggio..." : "Salva trasferta"}
        </button>

        <a href="/trasferte">
          <button style={{ padding: "10px 14px" }}>⬅️ Elenco trasferte</button>
        </a>

        <a href="/dashboard">
          <button style={{ padding: "10px 14px" }}>🏠 Home</button>
        </a>
      </div>

      {msg && <p style={{ marginTop: 14 }}>{msg}</p>}
    </main>
  );
}
