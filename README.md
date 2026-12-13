# Briqéo

Application web mobile pour suivre l’achat et la revente de sets, de lots et de pièces LEGO. Elle est utilisable aussi sur ordinateur. Les annonces, frais et ventes sont saisis manuellement : aucun identifiant de place de marché n’est demandé.

## Essayer en deux minutes

Au premier démarrage, l’espace **Démo** contient **22 fiches fictives** : 9 en stock et 13 vendues. Les dates sont calculées par rapport à la première ouverture pour montrer plusieurs périodes. Avec l’historique initial, les 30 derniers jours donnent 10 ventes, 659,70 € de chiffre d’affaires et 222,50 € de bénéfice après frais saisis. Le stock immobilisé est de 392,98 €.

1. Dans **Stock**, chercher `60336` et ouvrir **Train de marchandises**. La fiche est en ligne sur Vinted et Leboncoin.
2. Choisir **Noter la vente**, sélectionner Vinted, conserver le prix de 104 € et saisir 1,55 € de port et emballage à sa charge. Le coût d’achat complet est de 72,45 € et le résultat de **30,00 €**.
3. Confirmer : la fiche quitte le stock. Sur l’accueil, un rappel indique qu’il faut retirer l’annonce Leboncoin. Cette action est manuelle ; valider ensuite le rappel et le suivi de l’envoi.
4. Dans **Stock**, ouvrir **Vrac Classic • 2,5 kg**, puis **Diviser ce lot en plusieurs articles**. Saisir deux noms et des poids de 1 et 2 : 28 € deviennent **9,33 € + 18,67 €**. Le coût total du stock ne change pas.
5. Le sélecteur **Démo** permet de réinitialiser les exemples ou d’ouvrir **Mon suivi**, vide au départ. Les deux espaces sont distincts et les données de l’un ne remplacent jamais celles de l’autre.

## Utilisation

- **Accueil** : résultat, nombre de ventes et chiffre d’affaires de la période choisie, stock actuel et tâches à traiter.
- **Stock** : ajouter un achat avec une photo ou une illustration, la référence, l’état, le rangement, la provenance, les frais, le prix visé et les sites de publication. Les onglets filtrent les articles à publier, en ligne et réservés. Une fiche représente une unité revendable ; dupliquer une fiche pour plusieurs exemplaires, ou diviser un lot avant sa mise en ligne.
- **Ventes** : expédition, transit, encaissement, retrait des autres annonces, correction ou annulation. Une annulation remet l’article en stock sans réactiver d’annonce.
- **Bilan** : évolution des bénéfices, comparaison des plateformes, rentabilité et coût des articles vendus. Les filtres de période portent sur les dates de vente. Le stock est toujours actuel.
- **Réglages** : exporter le CSV pour un tableur ou la sauvegarde complète JSON de l’espace, photos comprises. La restauration demande une confirmation avant remplacement. Les photos sont redimensionnées en JPEG sur l’appareil.

### Calculs

Les montants sont des entiers en centimes. Le coût de revient comprend prix d’achat + port et protection + dépenses complémentaires. Le bénéfice net affiché est le prix de vente moins le coût de revient, les frais vendeur et les frais d’expédition/emballage à sa charge. Il **ne tient pas compte des impôts, cotisations ou frais non saisis**. Les ventes sont comptées dès leur saisie, indépendamment de l’encaissement. La marge correspond au bénéfice divisé par le chiffre d’affaires. Les prix de revente envisagés ne constituent jamais un bénéfice réalisé.

La répartition d’un lot conserve le coût total et chaque composante des coûts au centime près. En cas de partage non exact, les centimes restants vont aux plus grands restes de division. Les clients ne sont pas identifiés.

## Données et limites

- **Stockage local IndexedDB** : pas de synchronisation entre téléphones, navigateurs ou profils. Le navigateur peut supprimer ces données, notamment en mode privé. Exporter le JSON régulièrement et avant de changer d’appareil. Un fichier JSON contient les photos et notes en clair : le conserver dans un emplacement personnel.
- En cas d’édition simultanée dans deux onglets, la version la plus ancienne ne peut pas écraser la plus récente : recharger l’onglet puis recommencer.
- Limites par espace : 10 000 fiches et 64 Mio par sauvegarde complète, sous réserve de la capacité du navigateur.
- Web app avec manifeste et icônes autonomes. Depuis Safari sur iPhone ou Chrome sur Android, utiliser « Sur l’écran d’accueil » ou « Ajouter à l’écran d’accueil » si disponible. Une connexion peut être nécessaire au démarrage ; cette version ne met pas en cache de pages privées hors ligne.
- Déploiement statique sans serveur de données ni SDK de suivi. Toutes les illustrations sont des miniatures originales indicatives ; ni photos de produits ni cotes du marché. Briqéo est indépendant de LEGO, Vinted et Leboncoin.

## Développement

Aucune dépendance applicative à installer. Lancer un serveur HTTP local depuis la racine :

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Ouvrir http://127.0.0.1:8080/ et non un fichier `file://`. Pour servir l’application à distance, héberger le contenu de `dist/` en HTTPS, avec le type MIME JavaScript pour `.mjs`. Les chemins sont relatifs pour le déploiement en sous-répertoire. Ne pas publier de sauvegardes personnelles dans ce dépôt.

Tests (Node.js 22 ou plus récent) :

```sh
node --test tests/*.test.mjs
```

- `dist/ledger.mjs` : montants, calculs, lots, validation et exports.
- `dist/seed.mjs` : données fictives datées.
- `dist/store.mjs` : IndexedDB et photos.
- `dist/views.mjs`, `forms.mjs`, `ui.mjs`, `app.mjs` : interface et événements.
- `dist/assets/` : icônes et rendus 3D. Le script optionnel `tools/illustrations.py` permet de générer les miniatures avec Blender 4.3 ; les fichiers prêts à utiliser sont inclus.
- `dist/fonts/` : DM Sans, licence SIL OFL incluse.
