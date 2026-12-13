// Génère le devis en PDF (sans dépendance native, compatible Cloudflare Workers).
import { PDFDocument, StandardFonts, rgb, PDFFont } from 'pdf-lib';

export type DevisData = {
  numero: string; emis: string; valide: string; siret?: string;
  nom: string; adresse: string; tel: string; email: string; marque: string;
  prestation: string; lignes: [string, number][]; total: number; aPartirDe: boolean;
  clause?: string; conditions: string;
};

// Helvetica (WinAnsi) : on remplace ce qu'elle ne sait pas écrire.
const OK = new Set('€’‘“”–—…•'.split(''));
const clean = (s: string) => s.replace(/−/g, '-').replace(/[  ]/g, ' ').replace(/[\r\n\t]+/g, ' ')
  .split('').map((c) => (c.charCodeAt(0) < 256 || OK.has(c) ? c : '?')).join('');

export async function devisPdf(d: DevisData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([595, 842]);
  const M = 50, W = 595 - 2 * M;
  let y = 842 - 56;
  const ink = rgb(0.13, 0.13, 0.13), grey = rgb(0.38, 0.38, 0.38), gold = rgb(0.94, 0.71, 0);
  const wrap = (t: string, f: PDFFont, size: number, width: number) => {
    const words = clean(t).split(' '); const out: string[] = []; let cur = '';
    for (const w of words) { const n = cur ? cur + ' ' + w : w; if (f.widthOfTextAtSize(n, size) > width && cur) { out.push(cur); cur = w; } else cur = n; }
    if (cur) out.push(cur); return out;
  };
  const text = (t: string, o: { f?: PDFFont; size?: number; color?: any; x?: number; width?: number; gap?: number } = {}) => {
    const f = o.f || reg, size = o.size || 10.5;
    for (const l of wrap(t, f, size, o.width || W)) { page.drawText(l, { x: o.x ?? M, y, size, font: f, color: o.color || ink }); y -= size * 1.4; }
    y -= o.gap ?? 4;
  };
  const right = (t: string, x: number, f: PDFFont, size = 10.5) => page.drawText(clean(t), { x: x - f.widthOfTextAtSize(clean(t), size), y, size, font: f, color: ink });

  page.drawRectangle({ x: M, y: y - 6, width: 6, height: 30, color: gold });
  page.drawText(clean(`DEVIS n° ${d.numero}`), { x: M + 16, y: y + 6, size: 20, font: bold, color: ink });
  y -= 24;
  text(`Émis le ${d.emis} · valable jusqu’au ${d.valide}`, { color: grey, gap: 14 });

  text('La Cigale Énergie', { f: bold, size: 12, gap: 0 });
  text('Nettoyage et entretien de climatisation', { gap: 0 });
  if (d.siret) text(`SIRET ${d.siret}`, { gap: 0 });
  text('Tél. 06 99 05 88 34 · lacigale.energie@gmail.com', { gap: 0 });
  text('TVA non applicable, art. 293 B du CGI', { color: grey, gap: 14 });

  text('Client', { f: bold, size: 11, gap: 0 });
  text(d.nom, { gap: 0 }); text(d.adresse, { gap: 0 }); text(`${d.tel} · ${d.email}`, { gap: 0 });
  text(`Unités intérieures : ${d.marque}`, { gap: 14 });

  text('Prestation', { f: bold, size: 11, gap: 0 });
  text(d.prestation, { gap: 10 });

  // tableau
  page.drawRectangle({ x: M, y: y - 6, width: W, height: 22, color: gold });
  page.drawText('Désignation', { x: M + 8, y: y, size: 10.5, font: bold, color: ink }); right('Montant', M + W - 8, bold); y -= 24;
  for (const [l, x] of d.lignes) {
    const ls = wrap(l, reg, 10.5, W - 110);
    ls.forEach((t, i) => { page.drawText(t, { x: M + 8, y, size: 10.5, font: reg, color: ink }); if (i === 0) right(`${x < 0 ? '- ' : ''}${Math.abs(x)} €`, M + W - 8, reg); y -= 14.5; });
    page.drawLine({ start: { x: M, y: y + 6 }, end: { x: M + W, y: y + 6 }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) });
    y -= 4;
  }
  y -= 4;
  page.drawText(clean(`Total TTC${d.aPartirDe ? ' (à partir de)' : ''}`), { x: M + 8, y, size: 12, font: bold, color: ink }); right(`${d.total} €`, M + W - 8, bold, 12); y -= 20;
  text('TVA non applicable, art. 293 B du CGI.', { color: grey, gap: 12 });

  if (d.clause) { text('Contrat 2 ans', { f: bold, size: 11, gap: 0 }); text(d.clause, { size: 9.5, gap: 10 }); }
  text('Conditions', { f: bold, size: 11, gap: 0 });
  text(d.conditions, { size: 9.5, gap: 10 });
  text('Bon pour accord : répondez « Bon pour accord » à l’e-mail d’envoi ou confirmez par téléphone. Merci de votre confiance.', { size: 9.5, color: grey });
  return await pdf.save();
}
