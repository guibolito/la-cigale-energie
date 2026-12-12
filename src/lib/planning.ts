// Logique de réservation : prix, durées, créneaux. Utilisée par /api/creneaux et /api/reserver.
// Pour changer les horaires, les durées ou les jours d'ouverture, modifiez uniquement ce fichier.
import { env as cfEnv } from 'cloudflare:workers';

export const KITS: Record<string, { nom: string; prix: number; duree: number; int: number; ext: number }> = {
  mono: { nom: 'Monosplit', prix: 160, duree: 105, int: 1, ext: 1 },
  bi: { nom: 'Bisplit', prix: 220, duree: 150, int: 2, ext: 1 },
  tri: { nom: 'Trisplit', prix: 280, duree: 195, int: 3, ext: 1 },
  quad: { nom: 'Quadrisplit', prix: 340, duree: 240, int: 4, ext: 1 },
  int: { nom: 'Unité intérieure seule', prix: 100, duree: 60, int: 1, ext: 0 },
  ext: { nom: 'Groupe extérieur seul', prix: 80, duree: 45, int: 0, ext: 1 },
  spe: { nom: 'Gainable / cassette / console', prix: 100, duree: 120, int: 1, ext: 0 },
};
export const OPTIONS: Record<string, { nom: string; prix: number; par: 'int' | 'ext'; duree: number }> = {
  antibact: { nom: 'Traitement antibactérien', prix: 15, par: 'int', duree: 10 },
  hp: { nom: 'Nettoyage haute pression', prix: 20, par: 'ext', duree: 15 },
  acces: { nom: 'Accès difficile', prix: 30, par: 'ext', duree: 20 },
};
// Tranches d'intervention (minutes depuis minuit), du lundi au vendredi
export const TRANCHES: [number, number][] = [[8 * 60 + 30, 12 * 60 + 30], [14 * 60, 18 * 60]];
export const PAS = 30; // pas entre deux horaires proposés
export const MARGE = 1.25; // marge sur la durée estimée
export const MARGE_FIXE = 30; // + minutes de déplacement / imprévus
export const PREAVIS_JOURS = 1; // premier jour réservable = demain
export const HORIZON_JOURS = 28;
export const MAX_JOURNEE = 9 * 60 + 30;

export type Panier = { q: Record<string, number>; o: Record<string, boolean>; mode: 'one' | 'year' };

export function lirePanier(b: any): Panier | null {
  const q: Record<string, number> = {};
  let n = 0;
  for (const k of Object.keys(KITS)) {
    const v = Math.max(0, Math.min(9, Math.floor(Number(b?.q?.[k]) || 0)));
    if (v) { q[k] = v; n += v; }
  }
  if (!n) return null;
  const o: Record<string, boolean> = {};
  for (const k of Object.keys(OPTIONS)) if (b?.o?.[k]) o[k] = true;
  return { q, o, mode: b?.mode === 'year' ? 'year' : 'one' };
}

export function calcul(p: Panier) {
  let prix = 0, duree = 0, ni = 0, ne = 0, sp = false;
  const lignes: [string, number][] = [];
  for (const [k, n] of Object.entries(p.q)) {
    const t = KITS[k];
    prix += t.prix * n; duree += t.duree * n; ni += t.int * n; ne += t.ext * n;
    if (k === 'spe') sp = true;
    lignes.push([`${n} × ${t.nom}`, t.prix * n]);
  }
  for (const k of Object.keys(p.o)) {
    const op = OPTIONS[k];
    const c = op.par === 'int' ? ni : ne;
    if (!c) continue;
    prix += op.prix * c; duree += op.duree * c;
    lignes.push([`${op.nom} × ${c}`, op.prix * c]);
  }
  if (p.mode === 'year') {
    const r = Math.round(prix * 0.1);
    prix -= r;
    lignes.push(['Contrat annuel −10 %', -r]);
  }
  const large = Math.ceil((duree * MARGE + MARGE_FIXE) / 30) * 30;
  return { prix, duree, large, lignes, aPartirDe: sp };
}

export const fmtDuree = (m: number) => `${Math.floor(m / 60)} h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

// ---------- dates (fuseau Europe/Paris)
function parisNow() {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  const p = Object.fromEntries(f.formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: (Number(p.hour) % 24) * 60 + Number(p.minute) };
}
const addDays = (d: string, n: number) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const dow = (d: string) => new Date(d + 'T12:00:00Z').getUTCDay();
export const labelJour = (d: string) => new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
export const labelLong = (d: string) => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));

function feries(y: number): Set<string> {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  const paques = `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
  return new Set([`${y}-01-01`, addDays(paques, 1), `${y}-05-01`, `${y}-05-08`, addDays(paques, 39), addDays(paques, 50), `${y}-07-14`, `${y}-08-15`, `${y}-11-01`, `${y}-11-11`, `${y}-12-25`]);
}

type Occ = [number, number];
// ---------- occupation : réservations enregistrées + agenda Google (adresse iCal secrète, facultative)
async function lireReservations(dates: string[]): Promise<Map<string, Occ[]>> {
  const kv = (cfEnv as any).BOOKINGS as KVNamespace | undefined;
  const m = new Map<string, Occ[]>();
  if (!kv) return m;
  await Promise.all(dates.map(async (d) => {
    try { const v = (await kv.get(`d:${d}`, 'json')) as { s: number; e: number }[] | null; if (v) m.set(d, v.map((x) => [x.s, x.e] as Occ)); } catch {}
  }));
  return m;
}

function parseIcalDate(line: string): { date: string; min: number | null } | null {
  const mm = line.match(/^DTSTART|^DTEND/) ? line.split(':') : null;
  if (!mm) return null;
  const head = line.slice(0, line.indexOf(':')), val = line.slice(line.indexOf(':') + 1).trim();
  const m = val.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/);
  if (!m) return null;
  if (!m[4]) return { date: `${m[1]}-${m[2]}-${m[3]}`, min: null };
  if (m[7]) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, min: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  }
  void head;
  return { date: `${m[1]}-${m[2]}-${m[3]}`, min: +m[4] * 60 + +m[5] };
}

async function lireAgenda(): Promise<Map<string, Occ[]>> {
  const url = (cfEnv as any).GCAL_ICAL_URL as string | undefined;
  const out = new Map<string, Occ[]>();
  if (!url) return out;
  try {
    const r = await fetch(url, { cf: { cacheTtl: 120 } } as any);
    if (!r.ok) return out;
    const txt = (await r.text()).replace(/\r?\n[ \t]/g, '');
    for (const ev of txt.split('BEGIN:VEVENT').slice(1)) {
      const body = ev.split('END:VEVENT')[0];
      if (/STATUS:CANCELLED/.test(body) || /TRANSP:TRANSPARENT/.test(body)) continue;
      const l = body.split(/\r?\n/);
      const s = parseIcalDate(l.find((x) => x.startsWith('DTSTART')) || '');
      const e = parseIcalDate(l.find((x) => x.startsWith('DTEND')) || '') || s;
      if (!s || !e) continue;
      let d = s.date;
      for (let i = 0; i < 40; i++) {
        const deb = d === s.date && s.min !== null ? s.min : 0;
        const fin = d === e.date && e.min !== null ? e.min : 24 * 60;
        if (d === e.date && e.min === null && s.min === null) break; // fin de journée entière exclue
        if (fin > deb) { const a = out.get(d) || []; a.push([deb, fin]); out.set(d, a); }
        if (d >= e.date) break;
        d = addDays(d, 1);
      }
    }
  } catch {}
  return out;
}

export async function creneaux(large: number) {
  const now = parisNow();
  const premier = addDays(now.date, PREAVIS_JOURS);
  const jours: string[] = [];
  for (let i = 0; i < HORIZON_JOURS; i++) jours.push(addDays(premier, i));
  const [res, ag] = await Promise.all([lireReservations(jours), lireAgenda()]);
  const fer = new Set<string>([...feries(+premier.slice(0, 4)), ...feries(+premier.slice(0, 4) + 1)]);
  const out: { date: string; label: string; heures: string[] }[] = [];
  const journeeEntiere = large > Math.max(...TRANCHES.map(([a, b]) => b - a));
  for (const d of jours) {
    const w = dow(d);
    if (w === 0 || w === 6 || fer.has(d)) continue;
    const occ = [...(res.get(d) || []), ...(ag.get(d) || [])];
    const libre = (s: number, e: number) => !occ.some(([a, b]) => s < b && e > a);
    const heures: string[] = [];
    if (journeeEntiere) {
      const s = TRANCHES[0][0], e = TRANCHES[TRANCHES.length - 1][1];
      if (libre(s, e)) heures.push(hm(s));
    } else {
      for (const [a, b] of TRANCHES) for (let s = a; s + large <= b; s += PAS) if (libre(s, s + large)) heures.push(hm(s));
    }
    if (heures.length) out.push({ date: d, label: labelJour(d), heures });
  }
  return { jours: out, journeeEntiere, tropLong: large > MAX_JOURNEE };
}

export function fenetre(large: number, heure: string) {
  const s = toMin(heure);
  const journeeEntiere = large > Math.max(...TRANCHES.map(([a, b]) => b - a));
  const e = journeeEntiere ? TRANCHES[TRANCHES.length - 1][1] : s + large;
  return { s, e };
}

export async function enregistrer(date: string, s: number, e: number, ref: string) {
  const kv = (cfEnv as any).BOOKINGS as KVNamespace | undefined;
  if (!kv) return false;
  const k = `d:${date}`;
  const cur = ((await kv.get(k, 'json')) as any[] | null) || [];
  cur.push({ s, e, ref });
  await kv.put(k, JSON.stringify(cur), { expirationTtl: 60 * 60 * 24 * 90 });
  return true;
}
export const hmFmt = hm;
