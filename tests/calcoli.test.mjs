import { test } from "node:test";
import assert from "node:assert/strict";
import { calcTrasferta } from "../lib/trasferte/calcoli.ts";

const base = {
  km: 0, tariffa_km: 0.4, pedaggi: 0, parcheggi: 0,
  colazione_qta: 0, colazione_massimale: 6, colazione_importo: 0,
  pranzo_qta: 0, pranzo_massimale: 15, pranzo_importo: 0,
  cena_qta: 0, cena_massimale: 25, cena_importo: 0,
  notti: 0, hotel_importo: 0, hotel_massimale: null,
  extra_importo: 0, anticipo: 0,
};
const cases = [
  ["zero expenses", {}, "totale_rimborsabile", 0],
  ["mileage reimbursement", {km: 250}, "rimborso_km", 100],
  ["breakfast cap", {colazione_qta: 2, colazione_importo: 19}, "colazione_rimborsabile", 12],
  ["lunch cap", {pranzo_qta: 2, pranzo_importo: 35}, "pranzo_rimborsabile", 30],
  ["dinner under cap", {cena_qta: 1, cena_importo: 18}, "cena_rimborsabile", 18],
  ["hotel cap", {notti: 2, hotel_importo: 250, hotel_massimale: 100}, "hotel_rimborsabile", 200],
  ["hotel without cap", {notti: 2, hotel_importo: 250}, "hotel_rimborsabile", 250],
  ["negative inputs clamped", {km: -10, pedaggi: -20, parcheggi: -5}, "totale_rimborsabile", 0],
  ["nonfinite inputs clamped", {km: NaN, pedaggi: Infinity}, "totale_rimborsabile", 0],
  ["advance deducted", {km: 250, anticipo: 30}, "saldo_da_ricevere", 70],
  ["excess advance", {km: 10, anticipo: 8}, "saldo_da_ricevere", -4],
  ["combined trip", {km: 250, pedaggi: 15, parcheggi: 5, colazione_qta: 2, colazione_importo: 20,
    pranzo_qta: 2, pranzo_importo: 40, cena_qta: 1, cena_importo: 22, notti: 1,
    hotel_importo: 95, hotel_massimale: 90, extra_importo: 10, anticipo: 50}, "saldo_da_ricevere", 234],
];
for (const [name, input, key, expected] of cases) {
  test(name, () => assert.equal(calcTrasferta({ ...base, ...input })[key], expected));
}
test("line rounding and sum in cents", () => {
  const output = calcTrasferta({...base, km: 2.5, tariffa_km: 0.402, pedaggi: 0.1, parcheggi: 0.2});
  assert.equal(output.rimborso_km, 1.01);
  assert.equal(output.totale_rimborsabile, 1.31);
});
