/** NIR : 13 chiffres + clé (97 − base mod 97). Corse (2A/2B) non gérée. */
export function nirValide(brut: string): boolean {
  const nir = brut.replace(/\s+/g, "");
  if (!/^\d{15}$/.test(nir)) return false;
  const cle = 97 - (Number(nir.slice(0, 13)) % 97);
  return cle === Number(nir.slice(13));
}
