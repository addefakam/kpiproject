// Herrega % raawwii (server fi browser): kuusdeeta hin fayyadamu.

/**
 * % raawwii. Ol (higher is better): Raawwii ÷ Karoora.
 * Gadi (lower is better, fkn. balaa tiraafikaa 100 → 0):
 *  - Ka'umsi (baseline) yoo jiraate fi Karoora caale: (Ka'umsa − Raawwii) ÷ (Ka'umsa − Karoora); hir'ina karoorfame keessaa
 *    hammam akka galma ga'e. Raawwiin ka'umsa caale 0%; karoorri 0 ta'us ni hojjeta.
 *  - Ka'umsa malee: Raawwiin karoora yoo hin caalle 100%; yoo caale Karoora ÷ Raawwii (karoorri 0 yoo ta'e 0%).
 * Gadi keessatti gatiin 0% gadi hin bu'u.
 */
export function score(actual: number | null, plan: number | null, hib = true, base: number | null = null) {
  if (actual === null || plan === null) return null;
  if (hib) return plan ? actual / plan : null;
  if (base !== null && base > plan) return Math.max(0, (base - actual) / (base - plan));
  if (actual <= plan) return 1;
  return plan > 0 ? plan / actual : 0;
}
