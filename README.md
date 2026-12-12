# La Cigale Énergie — site web

**Depuis le 12/12/2026 : site « nettoyage et entretien de climatisation ».** Les pages sont des fichiers HTML statiques dans `public/` (accueil, nettoyage, entretien, 9 pages ville, conseils, mentions légales, confidentialité) ; seul `src/pages/api/devis.ts` reste en Astro (envoi des demandes). L'ancien site complet (installation, dépannage, calculateur) est conservé dans la branche `ancien-site`.

(Description de l'ancien site ci-dessous.)

Site vitrine (Astro + Tailwind) : accueil, page climatisation, formulaire de devis, mentions légales, confidentialité.

## Modifier le site (le plus simple : avec Claude Code)
Ouvrez ce dossier dans Claude Code (en ligne ou sur ordinateur) et décrivez ce que vous voulez, par exemple :
« Change le téléphone », « ajoute une section avis clients », « active le service plomberie ».

Où se trouvent les choses :
- `src/config/site.ts` : nom, téléphone, email, Instagram, adresse, zone, mentions légales et médiateur (à compléter)
- `src/config/services.ts` : services (passer `enabled` à `true` pour en ouvrir un)
- `src/data/entretien.ts` : formules d'entretien (aucun prix affiché)
- `src/components/Realisations.astro` : photos de chantiers (déposer les photos dans `public/realisations/`)
- `src/data/avis.ts` : avis Google affichés sous les réalisations (section cachée tant que la liste est vide)
- `src/content/blog/` : articles du blog (un fichier .md par article, adresse /blog/<nom-du-fichier>)
- `src/data/villes.ts` : pages « Climatisation à <ville> » (adresse /climatisation/<ville>), un texte propre à chaque ville
- `src/pages/calculateur-clim.astro` : calculateur de puissance
- `src/pages/` : les pages
- `src/components/EnergyVisual.astro` : illustration en haut de l’accueil (maison + domaines)
- `src/components/HeroVisual.astro` : illustration clim animée en haut de la page climatisation
- `src/styles/global.css` : couleurs (variables en haut)
- `src/pages/api/devis.ts` : envoi des demandes de devis par email

## Mettre en ligne (Cloudflare)
1. dash.cloudflare.com > Workers & Pages > Create > Pages > Connect to Git > choisir ce dépôt.
2. Build command : `npm run build` · Build output directory : `dist/client` · Branche : `main` (ou `cloudflare` tant que la bascule n'est pas faite).
3. Settings > Variables and Secrets : ajouter `RESEND_API_KEY`, `DEVIS_TO_EMAIL` et, facultatif, `DEVIS_FROM_EMAIL` (type Secret pour la clé), puis redéployer.
4. Domaine : Custom domains > ajouter le nom de domaine (Cloudflare crée les DNS tout seul si le domaine est chez eux).
5. Chaque modification poussée sur GitHub met le site à jour automatiquement.

## Référencement (SEO)
- Le site est caché à Google tant que `prelancement: true` dans `src/config/site.ts` : passer à `false` au lancement.
- Ensuite : déclarer le site dans Google Search Console et envoyer `sitemap-index.xml`.
- Créer la fiche Google Business Profile (indispensable pour « clim près de chez moi »).
- Publier 1 à 2 articles par mois dans `src/content/blog/`.

## Avant de publier
- Remplacer téléphone, email, Instagram, WhatsApp dans `src/config/site.ts`.
- Compléter l’adresse et les mentions légales (SIRET, capital, gérant, médiateur de la consommation) dans le même fichier : tant qu’un champ est vide, la page Mentions légales affiche [à compléter].
- Vérifier l'adresse du site (`site` dans `astro.config.mjs`, et `robots.txt`).

## En local
`npm install` puis `npm run dev`.
