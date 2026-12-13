// Renvoie les créneaux libres pour un panier (durée calculée côté serveur).
import type { APIRoute } from 'astro';
import { lirePanier, calcul, creneaux, fmtDuree } from '../../lib/planning';

export const prerender = false;
const json = (b: object, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export const POST: APIRoute = async ({ request }) => {
  let b: any;
  try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  const p = lirePanier(b);
  if (!p) return json({ ok: false }, 422);
  const c = calcul(p);
  if (c.surDevis) return json({ ok: true, surDevis: true, prix: c.prix, jours: [] });
  const r = await creneaux(c.large);
  return json({ ok: true, prix: c.prix, dureeLabel: fmtDuree(c.large), journeeEntiere: r.journeeEntiere, tropLong: r.tropLong, agendaOk: r.agendaOk, jours: r.tropLong ? [] : r.jours });
};
