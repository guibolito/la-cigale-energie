// Devis PDF au format « La Cigale Gestion » (mêmes couleurs, même mise en page que l'appli).
import { CGV } from './cgv';
import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage } from 'pdf-lib';

export type DevisData = {
  numero: string; emis: string; valide: string; siret?: string;
  nom: string; adresse: string; tel: string; email: string; marque: string;
  objet: string; details: string[]; lignes: [string, number][]; total: number; aPartirDe: boolean;
  delai: string; notes?: string; conditions: string; mentions: string;
};

const OK = new Set('€’‘“”–—…•'.split(''));
const clean = (s: string) => s.replace(/−/g, '-').replace(/[  ]/g, ' ').replace(/[\r\n\t]+/g, ' ')
  .split('').map((c) => (c.charCodeAt(0) < 256 || OK.has(c) ? c : '?')).join('');
const MM = 595.28 / 210;
const col = (r: number, g: number, b: number) => rgb(r / 255, g / 255, b / 255);
const INK = col(16, 36, 58), ACC = col(47, 181, 194), GREY = col(90, 107, 123), TXT = col(60, 75, 90), LINE = col(230, 236, 240), LIGHT = col(223, 243, 245);

export async function devisPdf(d: DevisData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page: PDFPage = pdf.addPage([595.28, 841.89]);
  const W = 210, M = 16;
  const Y = (mm: number) => 841.89 - mm * MM;
  const txt = (t: string, x: number, y: number, size: number, f: PDFFont, color: any, right = false) => {
    const s = clean(t); const w = f.widthOfTextAtSize(s, size);
    page.drawText(s, { x: (right ? x - w / (MM) : x) * MM, y: Y(y), size, font: f, color });
  };
  const wrap = (t: string, f: PDFFont, size: number, widthMm: number) => {
    const words = clean(t).split(' '); const out: string[] = []; let cur = '';
    for (const w of words) { const n = cur ? cur + ' ' + w : w; if (f.widthOfTextAtSize(n, size) / MM > widthMm && cur) { out.push(cur); cur = w; } else cur = n; }
    if (cur) out.push(cur); return out;
  };
  const rect = (x: number, y: number, w: number, h: number, color: any) => page.drawRectangle({ x: x * MM, y: Y(y + h), width: w * MM, height: h * MM, color });

  // bandeaux
  rect(0, 0, W, 6, INK); rect(0, 6, W, 1.2, ACC);
  let y = 16;
  txt('La Cigale Énergie', M, y + 6, 18, bold, INK);
  const em = ['Nettoyage et entretien de climatisation', 'Tél. 06 99 05 88 34', 'lacigale.energie@gmail.com', d.siret ? 'SIRET ' + d.siret : ''].filter(Boolean);
  em.forEach((t, i) => txt(t, M, y + 12 + i * 4.2, 9, reg, GREY));
  txt('DEVIS', W - M, y + 6, 24, bold, ACC, true);
  txt('N° ' + d.numero, W - M, y + 13, 10, bold, INK, true);
  txt('Date : ' + d.emis, W - M, y + 18, 9, reg, GREY, true);
  txt('Valable jusqu’au : ' + d.valide, W - M, y + 22.5, 9, reg, GREY, true);

  // cadre client
  y = 52; rect(W / 2 + 4, y - 6, W / 2 - M - 4, 28, col(247, 249, 250));
  page.drawRectangle({ x: (W / 2 + 4) * MM, y: Y(y + 22), width: (W / 2 - M - 4) * MM, height: 28 * MM, borderColor: col(221, 229, 234), borderWidth: 0.6 });
  txt('CLIENT', W / 2 + 8, y - 1, 8, bold, GREY);
  txt(d.nom, W / 2 + 8, y + 5, 11, bold, INK);
  [d.adresse, d.tel, d.email].filter(Boolean).forEach((t, i) => txt(t, W / 2 + 8, y + 10 + i * 4.2, 9, reg, TXT));

  // objet
  y = 88;
  wrap('Objet : ' + d.objet, bold, 11, W - 2 * M).forEach((l) => { txt(l, M, y, 11, bold, INK); y += 5.5; });
  y += 2.5;
  d.details.forEach((t) => { wrap(t, reg, 8.8, W - 2 * M - 5).forEach((l, i) => { if (i === 0) txt('•', M, y, 8.8, reg, INK); txt(l, M + 4, y, 8.8, reg, TXT); y += 4; }); y += 0.8; });
  y += 4;

  // tableau (franchise de TVA : P.U. et TOTAL sans TVA)
  rect(M, y - 4.5, W - 2 * M, 7, INK);
  txt('DÉSIGNATION', M + 2, y, 8.5, bold, rgb(1, 1, 1)); txt('QTÉ', 116, y, 8.5, bold, rgb(1, 1, 1), true); txt('P.U.', 141, y, 8.5, bold, rgb(1, 1, 1), true); txt('TOTAL', W - M - 2, y, 8.5, bold, rgb(1, 1, 1), true);
  y += 7;
  const money = (n: number) => `${n < 0 ? '- ' : ''}${Math.abs(n).toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).replace(/ | /g, ' ')} €`;
  for (const [l, x] of d.lignes) {
    let q = 1, nom = l; const m1 = /^(\d+) × (.+)$/.exec(l), m2 = /^(.+?) × (\d+)$/.exec(l);
    if (m1) { q = +m1[1]; nom = m1[2]; } else if (m2) { q = +m2[2]; nom = m2[1]; }
    const pu = x / q; const ls = wrap(nom, reg, 9.5, 84); const h = Math.max(6, ls.length * 4.6 + 2);
    ls.forEach((t, i) => txt(t, M + 2, y + i * 4.6, 9.5, reg, col(30, 45, 60)));
    txt(String(q), 116, y, 9.5, reg, col(30, 45, 60), true); txt(money(pu), 141, y, 9.5, reg, col(30, 45, 60), true); txt(money(x), W - M - 2, y, 9.5, reg, col(30, 45, 60), true);
    y += h;
    page.drawLine({ start: { x: M * MM, y: Y(y - 3.5) }, end: { x: (W - M) * MM, y: Y(y - 3.5) }, thickness: 0.6, color: LINE });
  }
  y += 2;
  txt('TVA non applicable, art. 293 B du CGI', W - M, y, 9, reg, TXT, true); y += 9;
  rect(W - M - 64, y - 5, 64, 9, LIGHT);
  txt(`Total${d.aPartirDe ? ' (à partir de)' : ''}`, W - M - 60, y, 12, bold, INK); txt(money(d.total), W - M, y, 12, bold, INK, true);
  y += 12;

  // blocs
  const bloc = (k: string, v: string) => {
    const ls = v.split('\n').flatMap((p) => (p ? wrap(p, reg, 9, W - 2 * M) : ['']));
    if (y + ls.length * 4 + 6 > 284) { page = pdf.addPage([595.28, 841.89]); y = 22; }
    txt(k, M, y, 9, bold, TXT); y += 4.2; ls.forEach((l) => { txt(l, M, y, 9, reg, TXT); y += 4; }); y += 3;
  };
  bloc('Conditions de paiement', d.conditions);
  bloc('Délai d’exécution', d.delai);
  if (d.notes) bloc('Notes', d.notes);
  bloc('Bon pour accord', 'Le client reconnaît avoir pris connaissance des conditions générales de vente (pages suivantes) et les accepte. Il écrit « Bon pour accord », puis date et signe, ou confirme par réponse à l’e-mail d’envoi ou par téléphone.\n\nDate : ……………………          Signature :\n\n\n');

  // Conditions générales de vente (mêmes pages que dans l'appli)
  page = pdf.addPage([595.28, 841.89]); y = 20;
  txt('CONDITIONS GÉNÉRALES DE VENTE', M, y, 13, bold, INK); y += 6;
  wrap(`« L’Entreprise » désigne La Cigale Énergie ; « le client » désigne le signataire du devis ${d.numero}.`, reg, 8, W - 2 * M).forEach((l) => { txt(l, M, y, 8, reg, GREY); y += 3.6; });
  y += 4;
  for (const p of CGV.split('\n')) {
    if (!p.trim()) continue;
    const h = p.startsWith('## '); const t = h ? p.slice(3) : p; const f = h ? bold : reg, sz = h ? 8.6 : 7.8, lh = h ? 4.2 : 3.5;
    const ls = wrap(t, f, sz, W - 2 * M);
    if (y + (h ? ls.length * lh + 11 : ls.length * lh) > 284) { page = pdf.addPage([595.28, 841.89]); y = 20; }
    if (h) y += 1.5;
    ls.forEach((l) => { txt(l, M, y, sz, f, h ? INK : col(50, 65, 80)); y += lh; });
    y += h ? 0.8 : 1.6;
  }

  // Formulaire de rétractation (contrat conclu à distance, comme dans l'appli)
  page = pdf.addPage([595.28, 841.89]); y = 20;
  txt('FORMULAIRE DE RÉTRACTATION', M, y, 13, bold, INK); y += 9;
  const fr = [
    `À retourner dans un délai de 14 jours à compter de la conclusion du contrat (devis ${d.numero}) à :`,
    `La Cigale Énergie - Hyères (Var) - lacigale.energie@gmail.com`, '',
    'Je vous notifie par la présente ma rétractation du contrat portant sur :', '.....................................................................', '',
    `Date de la commande : ${d.emis}`, `Nom du client : ${d.nom}`, `Adresse : ${d.adresse}`, '',
    'Date : ...........................', 'Signature du client :',
  ];
  for (const l of fr) { txt(l, M, y, 9.5, reg, TXT); y += 6; }

  // pied de page
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    page = p;
    wrap(d.mentions, reg, 7.5, W - 2 * M).forEach((l, j) => txt(l, M, 289 + j * 3, 7.5, reg, col(120, 135, 150)));
    txt(`${i + 1} / ${pages.length}`, W - M, 293, 7.5, reg, col(120, 135, 150), true);
  });
  return await pdf.save();
}
