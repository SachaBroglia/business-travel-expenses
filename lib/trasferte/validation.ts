export type TripValidationInput = {
  start: string;
  end: string;
  destination: string;
  odometerStart: string;
  odometerEnd: string;
  amounts: string[];
  quantities: string[];
};

export function validateTrip(input: TripValidationInput): string | null {
  if (!input.start || !input.destination.trim()) return "Compila almeno Data inizio e Destinazione.";
  if (input.end && input.end < input.start) return "Data fine precedente alla data di inizio.";
  const { odometerStart: start, odometerEnd: end } = input;
  if (Boolean(start.trim()) !== Boolean(end.trim())) return "Compila entrambi i contachilometri oppure lasciali vuoti.";
  const values = [...input.amounts, start, end];
  if (values.some((v) => !Number.isFinite(Number(v)) || Number(v) < 0)) return "Gli importi e i chilometri devono essere non negativi.";
  if (start.trim() && Number(end) < Number(start)) return "Il contachilometri di arrivo non può essere inferiore alla partenza.";
  if (input.quantities.some((v) => !Number.isSafeInteger(Number(v)) || Number(v) < 0)) return "Le quantità devono essere numeri interi non negativi.";
  return null;
}
