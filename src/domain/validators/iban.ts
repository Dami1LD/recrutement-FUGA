/** IBAN : forme + modulo 97 = 1. */
export function ibanValide(brut: string): boolean {
  const iban = brut.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const numerique = [...(iban.slice(4) + iban.slice(0, 4))]
    .map((c) => (/\d/.test(c) ? c : String(c.charCodeAt(0) - 55)))
    .join("");
  return BigInt(numerique) % BigInt(97) === BigInt(1);
}
