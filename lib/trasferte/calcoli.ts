export type CalcInput = {
  km: number;
  tariffa_km: number;
  pedaggi: number;
  parcheggi: number;

  colazione_qta: number;
  colazione_massimale: number;
  colazione_importo: number;

  pranzo_qta: number;
  pranzo_massimale: number;
  pranzo_importo: number;

  cena_qta: number;
  cena_massimale: number;
  cena_importo: number;

  notti: number;
  hotel_importo: number;
  hotel_massimale: number | null;

  extra_importo: number;
  anticipo: number;
};

export type CalcOutput = {
  rimborso_km: number;

  colazione_rimborsabile: number;
  pranzo_rimborsabile: number;
  cena_rimborsabile: number;

  hotel_rimborsabile: number;

  totale_rimborsabile: number;
  saldo_da_ricevere: number;
};

function clamp0(x: number) {
  return Number.isFinite(x) ? Math.max(0, x) : 0;
}

// Round each reimbursable line to euro cents before aggregating, so the
// displayed total is consistent with the sum of the displayed line amounts.
function toCents(amount: number) {
  const scaled = amount * 100;
  return Math.round(scaled + Number.EPSILON * Math.max(1, Math.abs(scaled)));
}

function money(amount: number) {
  return toCents(amount) / 100;
}

export function calcTrasferta(i: CalcInput): CalcOutput {
  const km = clamp0(i.km);
  const tariffa = clamp0(i.tariffa_km);

  const rimborso_km = money(km * tariffa);

  const col_qta = Math.trunc(clamp0(i.colazione_qta));
  const col_mass = clamp0(i.colazione_massimale);
  const col_imp = clamp0(i.colazione_importo);
  const colazione_rimborsabile = money(Math.min(col_imp, col_qta * col_mass));

  const pr_qta = Math.trunc(clamp0(i.pranzo_qta));
  const pr_mass = clamp0(i.pranzo_massimale);
  const pr_imp = clamp0(i.pranzo_importo);
  const pranzo_rimborsabile = money(Math.min(pr_imp, pr_qta * pr_mass));

  const ce_qta = Math.trunc(clamp0(i.cena_qta));
  const ce_mass = clamp0(i.cena_massimale);
  const ce_imp = clamp0(i.cena_importo);
  const cena_rimborsabile = money(Math.min(ce_imp, ce_qta * ce_mass));

  const notti = Math.trunc(clamp0(i.notti));
  const hotel_imp = clamp0(i.hotel_importo);
  const hotel_mass = i.hotel_massimale === null ? null : clamp0(i.hotel_massimale);
  const hotel_rimborsabile = money(hotel_mass === null ? hotel_imp : Math.min(hotel_imp, notti * hotel_mass));

  const pedaggi = clamp0(i.pedaggi);
  const parcheggi = clamp0(i.parcheggi);
  const extra = clamp0(i.extra_importo);
  const anticipo = clamp0(i.anticipo);

  const totaleCents = [rimborso_km, pedaggi, parcheggi, colazione_rimborsabile,
    pranzo_rimborsabile, cena_rimborsabile, hotel_rimborsabile, extra]
    .reduce((sum, value) => sum + toCents(value), 0);
  const totale_rimborsabile = totaleCents / 100;
  const saldo_da_ricevere = (totaleCents - toCents(anticipo)) / 100;

  return {
    rimborso_km,
    colazione_rimborsabile,
    pranzo_rimborsabile,
    cena_rimborsabile,
    hotel_rimborsabile,
    totale_rimborsabile,
    saldo_da_ricevere,
  };
}
