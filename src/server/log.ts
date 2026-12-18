/** Log JSON sur une ligne (lu dans les logs Vercel). */
export function log(evt: string, fields: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ evt, ...fields }));
}
