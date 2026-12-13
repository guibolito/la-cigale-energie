// Enregistre une demande de réservation (devis + créneau) et prévient La Cigale par e-mail (Resend).
import type { APIRoute } from 'astro';
import { env as cfEnv } from 'cloudflare:workers';
import { lirePanier, calcul, creneaux, fenetre, enregistrer, labelLong, fmtDuree, hmFmt, limiter } from '../../lib/planning';

export const prerender = false;
const json = (b: object, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const b64 = (s: string) => { const u = new TextEncoder().encode(s); let t = ''; u.forEach((x) => (t += String.fromCharCode(x))); return btoa(t); };
const icsDt = (d: string, m: number) => `${d.replace(/-/g, '')}T${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const env = cfEnv as unknown as Record<string, string | undefined>;
  let d: any;
  try { d = await request.json(); } catch { return json({ ok: false }, 400); }
  if (d.site_web) return json({ ok: true });
  let ip = request.headers.get('CF-Connecting-IP') || '';
  try { ip = ip || clientAddress; } catch {}
  if (!(await limiter(ip))) return json({ ok: false, error: 'trop' }, 429);
  const v = (k: string, max = 300) => String(d[k] ?? '').trim().slice(0, max);
  const nom = v('nom', 100), tel = v('telephone', 30), email = v('email', 120), commune = v('commune', 100), adresse = v('adresse', 200), message = v('message', 1500);
  const date = v('date', 10), heure = v('heure', 5);
  const p = lirePanier(d);
  if (!p || !nom || !/^[+0-9 .()-]{8,}$/.test(tel) || !commune || !d.consentement || !v('marque', 200) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ ok: false, error: 'donnees' }, 422);
  if (!env.RESEND_API_KEY || !env.DEVIS_TO_EMAIL) return json({ ok: false, error: 'config' }, 500);

  const c = calcul(p);
  const marque = v('marque', 200);
  const avecCreneau = !c.surDevis && /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(heure);
  const ref = Math.random().toString(36).slice(2, 7).toUpperCase();
  let s = 0, e = 0;
  if (avecCreneau) {
    const dispo = await creneaux(c.large);
    const jour = dispo.jours.find((j) => j.date === date);
    if (!dispo.agendaOk || !jour || !jour.heures.includes(heure)) return json({ ok: false, error: 'indisponible' }, 409);
    ({ s, e } = fenetre(c.large, heure));
    await enregistrer(date, s, e, ref);
  }
  const quand = avecCreneau ? `${labelLong(date)} à ${heure.replace(':', 'h')}` : 'à convenir par téléphone';
  const rows: [string, string][] = [
    ['Créneau demandé', avecCreneau ? `${quand} (plage réservée ${fmtDuree(c.large)}, jusqu'à ${hmFmt(e).replace(':', 'h')})` : 'Aucun (rappeler le client pour fixer la date)'],
    ['Nom', nom], ['Téléphone', tel], ['Email', email], ['Marque / modèle unités intérieures', marque], ['Commune', commune], ['Adresse', adresse || '—'],
    ['Formule', p.mode === 'year' ? 'Contrat 2 ans (−10 % sur chaque nettoyage, à planifier : 2e passage l’an prochain)' : 'Nettoyage ponctuel'],
    ['Devis', c.lignes.map(([l, x]) => `${l} : ${x < 0 ? '− ' : ''}${Math.abs(x)} €`).join('\n')],
    ['Total estimé', `${c.prix} € TTC${c.aPartirDe ? ' (à partir de : gainable/cassette/console sur devis)' : ''}`],
    ['Message', message || '—'], ['Référence', ref],
  ];
  const html = `<h2>Nouvelle demande – ${esc(quand)}</h2><p>À confirmer par téléphone avec le client.${avecCreneau ? ' Le créneau est bloqué sur le site.' : ''}</p><table cellpadding="6">${rows.map(([k, x]) => `<tr><td valign="top"><b>${k}</b></td><td>${esc(x).replace(/\n/g, '<br>')}</td></tr>`).join('')}</table>`;
  const ics = !avecCreneau ? '' : ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//La Cigale Energie//FR', 'BEGIN:VEVENT', `UID:${ref}@lacigaleenergie.fr`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART;TZID=Europe/Paris:${icsDt(date, s)}`, `DTEND;TZID=Europe/Paris:${icsDt(date, e)}`, `SUMMARY:Nettoyage clim – ${nom} (${commune}) – ${c.prix} €`,
    `DESCRIPTION:${(c.lignes.map(([l]) => l).join(' / ') + ' | Tél ' + tel).replace(/[,;\n]/g, ' ')}`, `LOCATION:${(adresse + ' ' + commune).replace(/[,;\n]/g, ' ').trim()}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');

  const from = env.DEVIS_FROM_EMAIL || 'La Cigale Énergie <onboarding@resend.dev>';
  const send = (body: object) => fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const res = await send({ from, to: [env.DEVIS_TO_EMAIL], ...(email ? { reply_to: email } : {}), subject: `${avecCreneau ? 'Réservation' : 'Demande'} ${quand} – ${nom} – ${c.prix} €`, html, ...(avecCreneau ? { attachments: [{ filename: 'rdv-cigale.ics', content: b64(ics) }] } : {}) });
  if (!res.ok) { console.error('Resend', res.status); return json({ ok: false, error: 'envoi' }, 502); }

  // Accusé de réception au client (uniquement si un domaine d'envoi est configuré)
  if (email && env.DEVIS_FROM_EMAIL) {
    try {
      await send({ from, to: [email], reply_to: env.DEVIS_TO_EMAIL, subject: 'Votre demande est prise en compte – La Cigale Énergie',
        html: `<p>Bonjour ${esc(nom)},</p><p>Votre demande de nettoyage de climatisation est bien prise en compte${avecCreneau ? ` pour le <b>${esc(quand)}</b>` : ''} (${c.prix} € TTC, TVA non applicable art. 293 B du CGI).</p><p>Nous vous appelons pour confirmer${avecCreneau ? ' le créneau' : ' la date'}. Référence : ${ref}.</p><p>La Cigale Énergie · 06 99 05 88 34</p>` });
    } catch {}
  }
  return json({ ok: true, ref, quand, total: c.prix });
};
