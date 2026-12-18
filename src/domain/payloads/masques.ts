export const masquerNir = (nir: string): string => (nir ? "•••" : "");

export function masquerIban(iban: string): string {
  const s = iban.replace(/\s+/g, "");
  return s.length < 9 ? "•••" : `${s.slice(0, 4)} •••• ${s.slice(-4)}`;
}
