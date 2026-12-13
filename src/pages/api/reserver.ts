// Enregistre une demande de réservation (devis + créneau) et prévient La Cigale par e-mail (Resend).
import type { APIRoute } from 'astro';
import { env as cfEnv } from 'cloudflare:workers';
import { devisPdf } from '../../lib/devispdf';
import { lirePanier, calcul, creneaux, fenetre, enregistrer, labelLong, fmtDuree, hmFmt, limiter } from '../../lib/planning';

export const prerender = false;
const json = (b: object, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const b64b = (u: Uint8Array) => { let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); };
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
  const annuel = p.mode === 'year';
  const remise = Math.abs(c.lignes.filter(([l]) => /^Contrat 2 ans/.test(l)).reduce((t, [, x]) => t + x, 0));
  const today = new Date().toISOString().slice(0, 10);
  const numero = `DEV-WEB-${ref}`;
  const valide = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10).split('-').reverse().join('/');
  const jma = (x: string) => x.split('-').reverse().join('/');
  const siret = env.SIRET ? `SIRET ${esc(env.SIRET)}` : '';
  const lignesHtml = c.lignes.map(([l, x]) => `<tr><td style="padding:6px 8px;border-bottom:1px solid #ddd">${esc(l)}</td><td align="right" style="padding:6px 8px;border-bottom:1px solid #ddd">${x < 0 ? '− ' : ''}${Math.abs(x)} €</td></tr>`).join('');
  const clause = annuel
    ? `<p><b>Contrat 2 ans.</b> Vous vous engagez sur 2 nettoyages complets : celui-ci, puis un second à la même période l’an prochain, chacun à −10 % (prix du jour confirmé avant le passage). Aucun renouvellement automatique. Si vous arrêtez avant le second nettoyage, la remise du premier (${remise} €) est facturée.</p>`
    : '';
  const devisHtml = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222;max-width:640px">
<h2 style="margin:0 0 4px">DEVIS n° ${numero}</h2><p style="margin:0 0 14px;color:#555">Émis le ${jma(today)} · valable jusqu’au ${valide}</p>
<p style="margin:0 0 14px"><b>La Cigale Énergie</b> – nettoyage et entretien de climatisation<br>${siret ? siret + '<br>' : ''}Tél. 06 99 05 88 34 · lacigale.energie@gmail.com<br>TVA non applicable, art. 293 B du CGI</p>
<p style="margin:0 0 14px"><b>Client :</b> ${esc(nom)}<br>${esc(adresse || '')}${adresse ? ', ' : ''}${esc(commune)}<br>${esc(tel)} · ${esc(email)}<br>Unités intérieures : ${esc(marque)}</p>
<p style="margin:0 0 6px"><b>Prestation :</b> nettoyage complet de climatisation (${avecCreneau ? `intervention prévue le ${esc(quand)}, durée estimée ${fmtDuree(c.large)}` : 'date à convenir par téléphone'}).</p>
<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;margin:6px 0">${lignesHtml}<tr><td style="padding:8px"><b>Total TTC${c.aPartirDe ? ' (à partir de)' : ''}</b></td><td align="right" style="padding:8px"><b>${c.prix} €</b></td></tr></table>
<p style="color:#555;margin:6px 0">TVA non applicable, art. 293 B du CGI.</p>${clause}
<p><b>Conditions.</b> Prix indicatifs selon l’installation et l’accès, confirmés avant l’intervention. Le rendez-vous est confirmé par téléphone. Règlement à l’issue de l’intervention, sur facture. Contrat conclu à distance : droit de rétractation de 14 jours, sauf prestation exécutée avant ce délai à votre demande.</p>
<p>Bon pour accord : répondez « Bon pour accord » à ce message ou confirmez par téléphone. Merci de votre confiance.</p></div>`;
  const conditions = 'Prix indicatifs selon l’installation et l’accès, confirmés avant l’intervention. Le rendez-vous est confirmé par téléphone. Règlement à l’issue de l’intervention, sur facture. Contrat conclu à distance : droit de rétractation de 14 jours, sauf prestation exécutée avant ce délai à votre demande.';
  const clauseTxt = annuel ? `Vous vous engagez sur 2 nettoyages complets : celui-ci, puis un second à la même période l’an prochain, chacun à -10 % (prix du jour confirmé avant le passage). Aucun renouvellement automatique. Si vous arrêtez avant le second nettoyage, la remise du premier (${remise} €) est facturée.` : undefined;
  const details = [
    avecCreneau ? `Intervention prévue le ${quand}, durée estimée ${fmtDuree(c.large)}` : 'Date d’intervention à convenir par téléphone',
    `Unités intérieures : ${marque}`, 'Nettoyage complet : filtres, unité intérieure, bac à condensats, groupe extérieur',
    ...(annuel ? ['Contrat 2 ans : 2 nettoyages complets (celui-ci puis un second à la même période l’an prochain), chacun à -10 %'] : []),
  ];
  let pdfAtt: { filename: string; content: string }[] = [];
  try {
    const bytes = await devisPdf({ numero, emis: jma(today), valide, siret: env.SIRET, nom, adresse: `${adresse ? adresse + ', ' : ''}${commune}`, tel, email, marque,
      objet: `Nettoyage de climatisation – ${commune}`, details, lignes: c.lignes as [string, number][], total: c.prix, aPartirDe: !!c.aPartirDe,
      delai: avecCreneau ? `Intervention prévue le ${quand}, à confirmer par téléphone.` : 'À convenir par téléphone.',
      notes: [clauseTxt, 'Prix indicatifs selon l’installation et l’accès, confirmés avant l’intervention. Contrat conclu à distance : droit de rétractation de 14 jours, sauf prestation exécutée avant ce délai à votre demande.'].filter(Boolean).join('\n'),
      conditions: 'Règlement à l’issue de l’intervention, sur facture. Paiement par virement, chèque ou espèces.', mentions: 'TVA non applicable, art. 293 B du CGI · La Cigale Énergie · 06 99 05 88 34 · lacigale.energie@gmail.com' });
    pdfAtt = [{ filename: `Devis-${numero}.pdf`, content: b64b(bytes) }];
  } catch (err) { console.error('PDF', err); }
  const aFaire = `<div style="font-family:Arial,sans-serif;font-size:14px;margin-bottom:22px;padding:12px;border:2px solid #f0b400;background:#fff8e1;max-width:640px"><b>À FAIRE (Nouvelle demande – ${esc(quand)})</b><ol style="margin:8px 0 0 18px;padding:0"><li>Appeler ${esc(nom)} au ${esc(tel)} pour confirmer${avecCreneau ? ' le créneau' : ' la date'}.</li>${avecCreneau ? '<li>Ouvrir la pièce jointe rdv-cigale.ics pour l’ajouter à l’agenda (sinon le créneau se libère seul au bout de 48 h).</li>' : ''}${annuel ? '<li>Contrat 2 ans : l’évènement « 2e nettoyage » est dans le fichier .ics, à replanifier l’an prochain.</li>' : ''}<li>Après l’intervention : établir la facture avec ton modèle de facture Word.</li></ol><p style="margin:8px 0 0">Référence ${ref}${message ? ' · Message du client : ' + esc(message) : ''}</p></div>`;
  const html = aFaire + devisHtml;

  const fold = (l: string) => l.replace(/(.{1,60})/g, '$1\r\n ').replace(/\r\n $/, '');
  const T = (x: string) => x.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const lignesTxt = c.lignes.map(([l, x]) => `- ${l} : ${x < 0 ? '−' : ''}${Math.abs(x)} €`).join('\n');
  const desc = [`DEVIS ${numero} – ${c.prix} € TTC${c.aPartirDe ? ' (à partir de)' : ''}`, 'TVA non applicable, art. 293 B du CGI', '', lignesTxt, '',
    `Client : ${nom}`, `Tél : ${tel}`, `Email : ${email}`, `Unités intérieures : ${marque}`, `Adresse : ${adresse ? adresse + ', ' : ''}${commune}`,
    `Durée prévue : ${fmtDuree(c.large)}`, annuel ? `Contrat 2 ans : −10 % sur chaque nettoyage, 2e passage à planifier l’an prochain. Remise du 1er (${remise} €) facturée si arrêt avant le 2e.` : 'Nettoyage ponctuel.',
    message ? `Message : ${message}` : '', '', 'À faire : confirmer par téléphone, facturer après intervention.', `Réf. ${ref}`].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
  const events: string[] = [];
  if (avecCreneau) events.push(['BEGIN:VEVENT', `UID:${ref}@lacigaleenergie.fr`, `DTSTAMP:${stamp}`, `DTSTART;TZID=Europe/Paris:${icsDt(date, s)}`, `DTEND;TZID=Europe/Paris:${icsDt(date, e)}`,
    `SUMMARY:${T(`Nettoyage clim – ${nom} (${commune}) – ${c.prix} €`)}`, `DESCRIPTION:${T(desc)}`, `LOCATION:${T((adresse + ' ' + commune).trim())}`, 'END:VEVENT'].map(fold).join('\r\n'));
  if (annuel && avecCreneau) {
    const nx = new Date(date + 'T00:00:00Z'); nx.setUTCFullYear(nx.getUTCFullYear() + 1); const nx2 = new Date(nx.getTime() + 864e5);
    const ymd = (z: Date) => z.toISOString().slice(0, 10).replace(/-/g, '');
    events.push(['BEGIN:VEVENT', `UID:${ref}-2@lacigaleenergie.fr`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ymd(nx)}`, `DTEND;VALUE=DATE:${ymd(nx2)}`,
      `SUMMARY:${T(`2e nettoyage (contrat 2 ans) – ${nom} (${commune})`)}`, `DESCRIPTION:${T(`Contrat 2 ans de ${nom}, ${tel}. Appeler pour fixer le 2e nettoyage complet (−10 %) à la même période. ${marque}. Réf. ${ref}.`)}`, 'END:VEVENT'].map(fold).join('\r\n'));
  }
  const ics = events.length ? ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//La Cigale Energie//FR', ...events, 'END:VCALENDAR'].join('\r\n') : '';

  const from = env.DEVIS_FROM_EMAIL || 'La Cigale Énergie <onboarding@resend.dev>';
  const send = (body: object) => fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const res = await send({ from, to: [env.DEVIS_TO_EMAIL], ...(email ? { reply_to: email } : {}), subject: `${avecCreneau ? 'Réservation' : 'Demande'} ${quand} – ${nom} – ${c.prix} €`, html, attachments: [...(avecCreneau ? [{ filename: 'rdv-cigale.ics', content: b64(ics) }] : []), ...pdfAtt] });
  if (!res.ok) { console.error('Resend', res.status); return json({ ok: false, error: 'envoi' }, 502); }

  // Accusé de réception + devis au client (uniquement si un domaine d'envoi est configuré)
  if (email && env.DEVIS_FROM_EMAIL) {
    try {
      await send({ from, to: [email], reply_to: env.DEVIS_TO_EMAIL, subject: `Votre devis ${numero} – La Cigale Énergie`,
        html: `<p style="font-family:Arial,sans-serif;font-size:14px">Bonjour ${esc(nom)},<br><br>Votre demande est bien <b>prise en compte</b>${avecCreneau ? ` pour le <b>${esc(quand)}</b>` : ''}. Nous vous appelons très vite pour confirmer${avecCreneau ? ' le créneau' : ' la date'}. Voici votre devis :</p>${devisHtml}<p style="font-family:Arial,sans-serif;font-size:14px">Vous retrouvez aussi ce devis en PDF en pièce jointe.<br>La Cigale Énergie · 06 99 05 88 34</p>`, ...(pdfAtt.length ? { attachments: pdfAtt } : {}) });
    } catch {}
  }
  return json({ ok: true, ref, quand, total: c.prix });
};
