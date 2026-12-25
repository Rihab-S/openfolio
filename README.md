# OpenFolio

Générateur de portfolios multi-utilisateurs, en français. React, TypeScript, Tailwind CSS, Cloudflare Workers et D1. Cette première version permet de gérer **un portfolio par compte GitHub** et de le publier à une adresse publique unique.

## Fonctionnalités

- 10 thèmes, 6 structures visuelles, couleur d'accent, aperçu immédiat ordinateur/mobile.
- Profil, bio, compétences, projets, expériences, formations, certifications, contact, photo et CV (liens HTTPS publics).
- Connexion GitHub OAuth sans mot de passe stocké ; une session de 7 jours.
- Sauvegarde privée en D1, publication d'une copie séparée, modification, dépublication, export JSON, suppression.
- Adresse publique stable tant que le portfolio reste publié.
- Démo locale sans compte : stockage dans votre navigateur uniquement.

**Ce dépôt ne contient aucun secret ni compte Cloudflare configuré.** Il n'a pas été mis en ligne. Aucun frais engagé. Le code est fourni comme base de lancement à tester sur votre compte avant ouverture au public.

## 1. Essayer l'éditeur sur son ordinateur

Installez [Node.js 24 LTS](https://nodejs.org/fr) et ouvrez un terminal dans le dossier contenant package.json.

```bash
npm ci
npm run dev
```

Ouvrez l'adresse indiquée par Vite (habituellement http://localhost:5173). Modifiez le profil d'exemple, choisissez un thème, enregistrez. Dans cette démo, les données restent sur votre navigateur. Le bouton Publier ne crée pas de faux lien public.

```bash
npm test
npm run build
```

## 2. Déposer le code sur GitHub

1. Créez un compte sur https://github.com/ si nécessaire.
2. Sur https://github.com/new, créez un dépôt vide nommé openfolio (public si vous voulez partager le code, privé sinon). Évitez d'initialiser un README si vous utilisez les commandes ci-dessous.
3. Installez [Git](https://git-scm.com/downloads), puis ouvrez le terminal dans ce dossier.

```bash
git init
git add .
git commit -m "Première version OpenFolio"
git branch -M main
git remote add origin https://github.com/VOTRE-PSEUDO/openfolio.git
git push -u origin main
```

Remplacez VOTRE-PSEUDO. GitHub peut demander une authentification. Vous pouvez aussi importer les fichiers depuis l'interface GitHub ; ne téléversez jamais node_modules, .dev.vars ou les secrets.

Le workflow .github/workflows/ci.yml compile et lance les tests ; il ne déploie rien automatiquement. Si vous ne souhaitez pas utiliser GitHub Actions, désactivez Actions dans les réglages du dépôt ou supprimez ce workflow. Vérifiez vos quotas GitHub Actions avant de l'activer.

## 3. Déployer gratuitement sur Cloudflare

Créez un compte à https://dash.cloudflare.com/ et gardez strictement le plan Workers Free. N'activez pas une option payante ni n'achetez un domaine. Si l'interface demande un passage au plan payant, arrêtez-vous.

### A. Créer la base D1

```bash
npx wrangler login
npx wrangler d1 create openfolio
```

La commande retourne un identifiant database_id. Copiez-le dans wrangler.toml à la place des zéros. Gardez le binding DB et le nom openfolio. Si Wrangler propose d'ajouter la configuration automatiquement, vérifiez qu'il ne crée pas un deuxième binding.

```bash
npm run db:remote
npm run deploy
```

Le déploiement affiche une adresse HTTPS de type :
`https://openfolio.votre-sous-domaine.workers.dev`

Si nécessaire, créez votre sous-domaine dans Workers & Pages du tableau de bord Cloudflare. Ce n'est pas un domaine .io. Il ne faut rien acheter. La publication fonctionnera après la configuration OAuth ci-dessous.

### B. Configurer la connexion GitHub (OAuth)

1. Ouvrez https://github.com/settings/developers, puis OAuth Apps → New OAuth App.
2. Application name : OpenFolio.
3. Homepage URL : l'adresse exacte affichée par votre déploiement.
4. Authorization callback URL : la même adresse suivie de `/api/auth/callback`.
5. Enregistrez l'application, récupérez Client ID et générez Client Secret.

Dans votre terminal :

```bash
npx wrangler secret put GITHUB_CLIENT_ID
npx wrangler secret put GITHUB_CLIENT_SECRET
```

Collez la valeur demandée dans chaque commande, pas dans GitHub ni dans le code. Les utilisateurs se connectent avec leur propre compte GitHub. OpenFolio ne demande aucun accès aux dépôts privés, ne conserve pas le jeton OAuth et ne stocke pas de mot de passe. Il conserve l'identifiant et le pseudo GitHub pour identifier le compte.

### C. Tester avec deux comptes

1. Ouvrez OpenFolio : Connexion → autorisez l'application GitHub.
2. Renseignez votre nom et votre titre, sélectionnez un thème, choisissez une adresse dans Publication.
3. Enregistrez et vérifiez que le brouillon est proposé après rechargement.
4. Publiez. Ouvrez le lien public dans une fenêtre privée, sans connexion.
5. Avec un autre compte GitHub, vérifiez qu'il n'a pas accès au brouillon du premier et ne peut pas réserver la même adresse.
6. Modifiez le brouillon, enregistrez sans publier, vérifiez que la version publique reste inchangée. Cliquez sur Mettre à jour pour actualiser le lien.
7. Dépubliez : le lien doit indiquer que le portfolio est indisponible.

Pour les mises à jour ultérieures : modifiez vos fichiers, testez, envoyez-les sur GitHub et exécutez npm run deploy. Aucun déploiement payant automatique n'est configuré.

## 4. Tester le backend local (facultatif)

Utilisez un OAuth App séparé pour le test local, avec callback `http://localhost:8787/api/auth/callback`. Copiez les variables ci-dessous dans .dev.vars (ignoré par Git) :

```
GITHUB_CLIENT_ID=identifiant_test
GITHUB_CLIENT_SECRET=secret_test
```

```bash
npm run db:local
npm run worker:dev
```

Ouvrez http://localhost:8787. Les données D1 locales ne sont pas envoyées à Cloudflare.

## 5. Coûts et limites

Documentation officielle consultée le 25 décembre 2026.

| Service | Offre gratuite |
|---|---|
| Workers | 100 000 requêtes/jour ; 10 ms de CPU par requête |
| D1 | 5 millions de lignes lues/jour ; 100 000 lignes écrites/jour |
| D1 stockage | 5 Go au total ; 10 bases par compte |
| Hébergement | Adresse workers.dev ; pas d'achat de domaine |

Ces limites sont partagées au niveau du compte selon le service. Les liens ne sont pas garantis disponibles à vie ; un quota dépassé, une panne ou une modification de l'offre peut interrompre le service. Ne passez pas sur Workers Paid si vous voulez éviter les coûts. Ne promettez pas une capacité illimitée. Les photos et CV sont des liens, pas des fichiers hébergés dans D1. Les liens tiers peuvent expirer.

GitHub stocke le code. GitHub Pages n'est pas le backend et ne doit pas servir à héberger un SaaS commercial. Un domaine personnalisé .io est généralement payant ; un workers.dev est l'alternative gratuite choisie.

Sources :
- [Limites Workers](https://developers.cloudflare.com/workers/platform/limits/)
- [Tarifs D1](https://developers.cloudflare.com/d1/platform/pricing/)
- [Configuration des fichiers statiques](https://developers.cloudflare.com/workers/static-assets/binding/)
- [Configurer une application OAuth GitHub](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app)
- [Limites GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits/)
- [Guide Workers](https://developers.cloudflare.com/workers/get-started/guide/)
- [GitHub Actions : facturation](https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions)

## 6. Structure et sécurité

```
src/               Interface, aperçu, thèmes, validation
worker/index.ts    API, OAuth, sessions, lecture publique
migrations/        Schéma D1 (users, sessions, portfolios)
tests/             Tests automatisés
public/_headers    En-têtes de sécurité des ressources statiques
wrangler.toml      Configuration Cloudflare
.github/           Vérification GitHub Actions
```

Les requêtes SQL utilisent des paramètres. Les mutations exigent une session valide et la même origine. Le jeton de session est aléatoire et stocké sous forme de hash ; le cookie utilise HttpOnly, SameSite et Secure en HTTPS. Les URL sont limitées à HTTPS. La publication copie les données validées ; les brouillons ne sont jamais renvoyés par l'API publique. Une contrainte SQL empêche les adresses en double. Les demandes sont limitées en taille et les listes ont des limites.

Avant de lancer auprès d'un large public, effectuez un audit de sécurité, un test OAuth réel avec deux comptes, des tests de charge et d'accessibilité. Ajoutez une politique de confidentialité adaptée à votre opérateur, des règles d'utilisation, un moyen de signaler les abus et une protection contre les requêtes abusives. Vérifiez la gestion des données personnelles et des sauvegardes. Configurez la surveillance des quotas. L'app n'est pas un service avec disponibilité garantie. Pas d'envoi d'e-mail ni d'authentification hors GitHub, pas d'hébergement de fichiers ni de modération intégrée. Le lien public requiert JavaScript ; il n'y a pas de génération HTML serveur ni de métadonnées sociales personnalisées.

Les photos et liens fournis sont publics : vérifiez les droits avant leur utilisation. La suppression retire les données actives de la base et désactive le lien, mais les sauvegardes de l'hébergeur et les copies externes peuvent subsister selon leur durée de conservation.
