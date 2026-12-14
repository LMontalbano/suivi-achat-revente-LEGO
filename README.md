# Briqéo

Application web mobile pour suivre l’achat, la collection personnelle et la revente de sets, de lots et de pièces LEGO. Elle est utilisable aussi sur ordinateur. La saisie manuelle reste disponible. La synchronisation propose aussi de préremplir des achats, ventes et suivis à partir des notifications Vinted et Leboncoin en français. Aucune connexion directe aux comptes de ces plateformes.

## Essayer en deux minutes

Au premier démarrage, l’espace **Démo** contient **25 fiches fictives** : 9 à revendre, 3 dans la collection et 13 vendues. Les dates sont calculées par rapport à la première ouverture pour montrer plusieurs périodes. Avec l’historique initial, les 30 derniers jours donnent 10 ventes, 659,70 € de chiffre d’affaires et 222,50 € de bénéfice après frais saisis. Le stock de revente représente 392,98 € et la collection 45,08 €, soit 438,06 € de coût pour l’ensemble des articles encore détenus.

1. Dans **Stock**, chercher `60336` et ouvrir **Train de marchandises**. La fiche est en ligne sur Vinted et Leboncoin.
2. Choisir **Noter la vente**, sélectionner Vinted, conserver le prix de 104 € et saisir 1,55 € de port et emballage à sa charge. Le coût d’achat complet est de 72,45 € et le résultat de **30,00 €**.
3. Confirmer : la fiche quitte le stock. Sur l’accueil, un rappel indique qu’il faut retirer l’annonce Leboncoin. Cette action est manuelle ; valider ensuite le rappel et le suivi de l’envoi.
4. Dans **Stock**, ouvrir **Vrac Classic • 2,5 kg**, puis **Diviser ce lot en plusieurs articles**. Saisir deux noms et des parts de 1 et 2. Sélectionner **Ma collection** pour le premier et **Revente** pour le second : 28 € deviennent **9,33 € conservés + 18,67 € à revendre**. Le coût total détenu reste le même.
5. Le sélecteur **Démo** permet de réinitialiser les exemples ou d’ouvrir **Mon suivi**, vide au départ. Les deux espaces sont distincts et les données de l’un ne remplacent jamais celles de l’autre.

## Garder un article dans sa collection

- **À l’achat**, choisir **Revente** ou **Ma collection**. La deuxième option masque prix visé, annonces et réservation. Elle est présélectionnée pour un achat lancé depuis la galerie. Un avertissement signale une référence déjà détenue, sans empêcher de garder plusieurs exemplaires.
- **Depuis l’accueil ou Stock → Ma collection**, les cartes affichent l’illustration ou la photo, la référence, le rangement ou l’état et le coût complet. Chercher par exemple `bibliotheque` ou `10281`. Ce bonsaï existe aussi en revente : il s’agit de deux exemplaires distincts. La provenance et le type se filtrent indépendamment.
- **Pour changer d’avis**, utiliser **Garder dans ma collection** sur une fiche du stock ou **Passer en revente** sur une fiche personnelle. Il faut d’abord retirer les annonces sur les plateformes, les décocher dans Briqéo et lever toute réservation. Confirmer le transfert conserve la même fiche, son coût et l’historique des changements, mais ne publie rien et ne crée ni achat ni vente. Le prix visé précédent est archivé, pas repris automatiquement.
- **Pour revendre une pièce personnelle**, la passer en revente puis noter la vente normalement. Le coût d’origine n’est déduit qu’une fois. Annuler la vente replace l’article en revente, sans annonce active.
- **Pour un lot mixte**, choisir une destination par ligne lors du partage. Dans une démo neuve, ouvrir **Ma collection → La navette spatiale** : sous **Dans le même lot**, le vaisseau est en revente. Les deux fiches du « Duo spatial » coûtent 7,79 € chacune.

Une démo déjà utilisée reste intacte. Si sa galerie est vide, **Ma collection → Ajouter des exemples fictifs** ajoute les pièces manquantes sans réécrire les fiches existantes. Pour retrouver aussi la mise en situation du lot mixte, repartir d’une démo neuve ou sauvegarder la démo avant de la réinitialiser. Aucun exemple n’est ajouté dans **Mon suivi**.

## Essayer la synchronisation

Dans une **Démo** neuve, ouvrir **Synchronisation → Simuler 5 notifications**. Deux propositions apparaissent : un achat Leboncoin à 22,05 € frais compris et la vente Vinted du train. Le suivi du colis a été regroupé, un doublon et une offre sont écartés. Le bilan ne change pas encore.

Ouvrir l’achat du petit fleuriste, choisir **Créer la fiche d’achat → Ma collection**, vérifier les montants et confirmer. La collection passe de 45,08 € à 67,13 €, sans changer le résultat des ventes. Rejouer les notifications n’ajoute pas de deuxième exemplaire.

Ouvrir la vente, choisir **Train de marchandises → Associer**, vérifier la date, ajouter 1,55 € de port vendeur et confirmer : **30,00 € de bénéfice**. Puis choisir **Simuler l’encaissement du train** et accepter la mise à jour. La vente ne compte qu’une fois. Réinitialiser la démo si le train a déjà été vendu dans l’exercice précédent.

Dans **Mon suivi → Synchronisation** :

- **Importer sans connexion** : coller un récapitulatif ou ouvrir des fichiers EML, TXT ou CSV au format Briqéo. Cette voie ne requiert aucun accès à la boîte mail.
- **Configurer Gmail** : après configuration d’un client OAuth Web et consentement, relever automatiquement les notifications pertinentes pendant la session, uniquement page visible. Le droit accordé permet la lecture de **toute la boîte**, pas seulement des deux expéditeurs. Pas de renouvellement silencieux, de service en arrière-plan ni de mot de passe demandé par Briqéo.
- Dans les deux cas, vérifier la transaction dans l’application d’origine avant de valider la fiche. Un e-mail n’est pas une preuve de paiement. La saisie des coûts absents et la vérification des doublons ambigus restent à faire.

[Guide de configuration, confidentialité, modèle CSV, limites et comparaison des intégrations](docs/synchronisation.md).

## Utilisation

- **Accueil** : résultat, nombre de ventes et chiffre d’affaires de la période choisie, stock actuel et tâches à traiter.
- **Stock → Revente** : ajouter un achat avec une photo ou une illustration, la référence, l’état, le rangement, la provenance, les frais, le prix visé et les sites de publication. Les onglets filtrent les articles à publier, en ligne et réservés. Une fiche représente une unité revendable ; dupliquer une fiche pour plusieurs exemplaires, ou diviser un lot avant sa mise en ligne.
- **Ventes** : expédition, transit, encaissement, retrait des autres annonces, correction ou annulation. Une annulation remet l’article en stock sans réactiver d’annonce.
- **Bilan** : évolution des bénéfices, comparaison des plateformes, rentabilité et coût des articles vendus. Les filtres de période utilisent la date de vente pour le résultat et la date d’achat pour les dépenses. Les articles encore détenus sont toujours affichés à leur coût actuel, sans estimation de valeur marchande.
- **Réglages** : exporter le CSV pour un tableur ou la sauvegarde complète JSON de l’espace, photos comprises. La restauration demande une confirmation avant remplacement. Les photos sont redimensionnées en JPEG sur l’appareil.

### Calculs

Les montants sont des entiers en centimes. Le coût de revient comprend prix d’achat + port et protection + dépenses complémentaires. Le bénéfice net affiché est le prix de vente moins le coût de revient, les frais vendeur et les frais d’expédition/emballage à sa charge. Il **ne tient pas compte des impôts, cotisations ou frais non saisis**. Les ventes sont comptées dès leur saisie, indépendamment de l’encaissement. La marge correspond au bénéfice divisé par le chiffre d’affaires. Les prix de revente envisagés ne constituent jamais un bénéfice réalisé.

La collection est exclue du stock à revendre, des annonces, des rappels et des gains. **Mes articles aujourd’hui** distingue les coûts encore détenus selon la destination actuelle. **Achats de la période** classe chaque coût selon sa destination d’origine, y compris si l’article a été vendu ou transféré depuis. Par exemple, diviser un lot acheté pour la revente et en garder une partie ne modifie pas la dépense initiale. Ces montants ne sont ni un relevé de trésorerie ni de nouveaux coûts à déduire du bénéfice.

La répartition d’un lot conserve le coût total et chaque composante des coûts au centime près. En cas de partage non exact, les centimes restants vont aux plus grands restes de division. Les clients ne sont pas identifiés.

## Données et limites

- **Stockage local IndexedDB** : pas de synchronisation entre téléphones, navigateurs ou profils. Le navigateur peut supprimer ces données, notamment en mode privé. Exporter le JSON régulièrement et avant de changer d’appareil. Un fichier JSON contient les photos et notes en clair : le conserver dans un emplacement personnel.
- Les anciennes fiches sans destination restent en revente. La sauvegarde **JSON v3** inclut la destination, l’historique et le journal des imports. Briqéo accepte aussi les JSON v1 (sans journal) et v2 (avec journal) du même espace. La restauration remplace les données de cet espace après confirmation. Les anciennes versions de l’application ne savent pas lire la v3.
- L’export **CSV** destiné au tableur ajoute en fin de ligne la destination, la destination initiale et l’historique des transferts. Il est distinct du format d’import de notifications et ne remplace pas une sauvegarde JSON.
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
- `dist/store.mjs` : IndexedDB, écritures atomiques des fiches et du journal, photos.
- `dist/sync/` : interprétation locale des notifications, rapprochement, suivi, interface et connecteur Gmail facultatif.
- `tests/fixtures/` : e-mails et extraits synthétiques uniquement, sans données client.
- `dist/views.mjs`, `forms.mjs`, `ui.mjs`, `app.mjs` : interface et événements.
- `dist/assets/` : icônes et rendus 3D. Le script optionnel `tools/illustrations.py` permet de générer les miniatures avec Blender 4.3 ; les fichiers prêts à utiliser sont inclus.
- `dist/fonts/` : DM Sans, licence SIL OFL incluse.
