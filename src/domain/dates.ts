export const TZ = "Europe/Paris";
const HEURE = 3_600_000;
export const FENETRE_RAPPEL_MS = 2 * HEURE;

const fmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZoneName: "longOffset",
});

function parties(d: Date) {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  const off = /GMT([+-]\d{2}):(\d{2})/.exec(p.timeZoneName ?? "");
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    heure: `${p.hour}:${p.minute}`,
    secondes: p.second,
    offset: off ? `${off[1]}:${off[2]}` : "+00:00",
  };
}

/** « 2027-01-04T18:00:00+01:00 » */
export function versIsoParis(d: Date): string {
  const p = parties(d);
  return `${p.date}T${p.heure}:${p.secondes}${p.offset}`;
}

/** « 18:00 » */
export const formatHeureParis = (d: Date): string => parties(d).heure;

/** « 2027-01-04 », jour civil à Paris */
export const dateParis = (d: Date): string => parties(d).date;

/** « 04/01/2027 18:00 » */
export function formatDateHeureParis(d: Date): string {
  const p = parties(d);
  const [a, m, j] = p.date.split("-");
  return `${j}/${m}/${a} ${p.heure}`;
}

/** Valeur d'un <input type="datetime-local"> : « 2027-01-04T18:00 » (heure de Paris). */
export function versDatetimeLocal(d: Date): string {
  const { date, heure } = parties(d);
  return `${date}T${heure}`;
}

/** Inverse de versDatetimeLocal ; null si format invalide ou heure inexistante. */
export function datetimeLocalVersUtc(valeur: string): Date | null {
  const [date, heure, ...reste] = valeur.split("T");
  if (heure === undefined || reste.length > 0) return null;
  return parisVersUtc(date, heure.slice(0, 5));
}

export const estDansLeFutur = (d: Date, now: Date): boolean => d.getTime() > now.getTime();

/** Rappel dû : 0 < début − maintenant ≤ 2h (durée réelle, insensible au changement d'heure). */
export function rappelDu(debut: Date, now: Date): boolean {
  const ecart = debut.getTime() - now.getTime();
  return ecart > 0 && ecart <= FENETRE_RAPPEL_MS;
}

/** « 1h30 », « 2h », « 45 min » (arrondi à la minute supérieure) ; null si déjà commencé. */
export function dureeRestante(debut: Date, now: Date): string | null {
  const minutes = Math.ceil((debut.getTime() - now.getTime()) / 60_000);
  if (minutes <= 0) return null;
  if (minutes < 60) return `${minutes} min`;
  const reste = minutes % 60;
  return `${Math.floor(minutes / 60)}h${reste ? String(reste).padStart(2, "0") : ""}`;
}

/**
 * Saisie locale Paris (« 2027-01-04 », « 18:00 ») → instant UTC.
 * null si format invalide ou heure inexistante (saut de printemps).
 * Heure ambiguë (retour d'automne) : première occurrence (heure d'été).
 */
export function parisVersUtc(date: string, heure: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const h = /^(\d{2}):(\d{2})$/.exec(heure);
  if (!d || !h) return null;
  const [y, m, j, hh, mm] = [d[1], d[2], d[3], h[1], h[2]].map(Number);
  const local = Date.UTC(y, m - 1, j, hh, mm);
  for (const offsetH of [2, 1]) {
    const candidat = new Date(local - offsetH * HEURE);
    const p = parties(candidat);
    if (p.date === date && p.heure === heure) return candidat;
  }
  return null;
}
