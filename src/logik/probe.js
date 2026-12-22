// Aufnahme-Hook (?probe=bilder → window.__probe): setzt Kamera und Zustand von außen und darf NUR auf dem eigenen Rechner existieren.
// Auf dem Live-Server (jeder andere Host) wird der Hook gar nicht erst angelegt – sonst könnte ein Spieler darüber den Spielstand verändern.
export const PROBE_HOSTS = ["localhost", "127.0.0.1", "[::1]", "::1"];
export const probeErlaubt = (hostname, suche) => PROBE_HOSTS.includes(String(hostname || "").toLowerCase()) && new URLSearchParams(suche || "").get("probe") === "bilder";
