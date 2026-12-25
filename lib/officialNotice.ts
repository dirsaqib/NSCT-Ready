// Reads the public NSCT portal (nsct.hec.gov.pk) so the notices posted there also show on TayariHub.
// The page is fetched on the server and cached for 30 minutes, so a change on the official site appears here by itself.
export const OFFICIAL_URL = "https://nsct.hec.gov.pk";
export type Official = { state: "live" | "maintenance" | "unreachable"; notices: string[]; checkedAt: string };

const clean = (h: string) => h.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

export async function officialNotice(): Promise<Official> {
  const checkedAt = new Date().toISOString();
  try {
    const r = await fetch(OFFICIAL_URL, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(6000), headers: { "User-Agent": "TayariHub notice reader" } });
    if (!r.ok) return { state: "unreachable", notices: [], checkedAt };
    const html = (await r.text()).slice(0, 400000);
    const text = clean(html);
    if (/under maintenance|scheduled maintenance/i.test(text) && text.length < 800) return { state: "maintenance", notices: [], checkedAt };
    // Notices usually sit in elements called notice, announcement, alert, modal or popup.
    const found: string[] = [];
    const re = /<(div|section|p|li|h[1-4]|marquee)[^>]*(?:class|id)=["'][^"']*(notice|announce|alert|modal|popup|news|update)[^"']*["'][^>]*>([\s\S]*?)<\/\1>/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) && found.length < 6) { const t = clean(m[3]); if (t.length > 25 && t.length < 700 && !found.includes(t)) found.push(t); }
    return { state: "live", notices: found, checkedAt };
  } catch {
    return { state: "unreachable", notices: [], checkedAt };
  }
}
