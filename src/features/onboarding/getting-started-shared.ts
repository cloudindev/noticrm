/** Cookie that hides the "Primeros pasos" checklist for a workspace (set by the card, read on the server). */
export function gettingStartedCookie(tenantId: string) {
  return `nc_gs_hidden_${tenantId}`;
}
