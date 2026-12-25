/**
 * One spelling for one campus. Students and staff type campus names freely ("Main Campus", "Islamabad Campus",
 * "Islamabad E-9 Campus"), which used to create several rows for the same place. campusKey() turns any of those
 * into one comparison key, and canonicalCampus() gives the name to store.
 */
const AIR_MAIN = new Set(["main", "e9", "islamabad", "islamabade9", "e9islamabad", "mainislamabad", "mainislamabade9", "mainislamabadcampus", "e9main", "e9maincampus", "e9mainislamabad", "headquarters", "hq"]);

export function plainKey(s: string) {
  return String(s ?? "").toLowerCase().replace(/air\s*university/g, "").replace(/\bcampus\b/g, "").replace(/[^a-z0-9]/g, "");
}

/** Comparison key for a campus name. For the Air University group the Islamabad E-9 main campus has one key. */
export function campusKey(name: string, groupName?: string | null) {
  const k = plainKey(name);
  if (groupName === "Air University" && AIR_MAIN.has(k)) return "main";
  return k;
}

/** The name to store for the main campus of the Air University group, or the cleaned input for others. */
export function canonicalCampus(name: string, groupName?: string | null) {
  const clean = String(name ?? "").trim().replace(/\s+/g, " ");
  if (groupName === "Air University" && campusKey(clean, groupName) === "main") return "Main campus";
  return clean;
}
