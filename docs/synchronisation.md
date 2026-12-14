# Synchronisation des achats et ventes

**Décision :** collecter les notifications transactionnelles déjà reçues par le titulaire, puis proposer des opérations à valider. Cela évite de retaper le titre, la référence, le prix ou le suivi lorsqu’ils sont présents. Un branchement direct aux historiques privés des deux places de marché n’est pas proposé. Aucun appel n’est envoyé à leurs services, aucune annonce n’est créée, retirée ou modifiée.

Trois points d’entrée dans **Synchronisation** :

| Mode | Utilisation | Ce qui se passe |
|---|---|---|
| Démo | Simuler 5 notifications, puis l’encaissement du train | Données fictives dans l’espace de démonstration. Pas de connexion. |
| Mon suivi → Importer sans connexion | Tout fournisseur, historique ou transaction copiée | Lecture à la demande dans le navigateur. C’est le moyen de démarrer sans configuration. |
| Mon suivi → Gmail | Compte du titulaire, client OAuth Web configuré | Première recherche après consentement, puis relève automatique tant que la page reste visible et la session valable. |

Il s’agit de la synchronisation des **notifications**, pas de la réplication du stock entre téléphones. Chaque navigateur possède son propre suivi. Pour l’installer ailleurs, sauvegarder en JSON avant de déplacer les données.

## 1. Utiliser les propositions

1. Activer, si souhaité et disponible, les notifications de transactions par e-mail dans les applications concernées. Les annonces, les échanges de messagerie, les offres et les remises en main propre ne génèrent pas toujours de récapitulatif exploitable.
2. Ouvrir **Synchronisation** depuis le haut de l’écran, **Ajouter** ou les réglages. Le bilan de la dernière collecte précise sa date, sa source et les nombres de propositions, mises à jour, doublons et messages écartés. Lors d’une relève paginée, le bilan porte sur le dernier lot.
3. Une proposition d’**achat** peut être rattachée à une fiche existante (« Déjà noté »), y compris dans la collection, ou devenir un nouvel article. Choisir **Revente** ou **Ma collection** au moment de vérifier le nouvel achat : le message ne décide jamais de cette destination. Pour une **vente**, sélectionner un article à revendre. Si un exemplaire personnel correspond, **Passer en revente** demande d’abord une confirmation distincte puis rouvre la proposition. Ce transfert ne vaut pas validation de la vente. Si l’achat manque, l’ajouter d’abord au stock, sans supposer de coût. Une vente déjà saisie peut être reliée sans en créer une deuxième.
4. Le numéro d’annonce, puis la référence, le nom et les éléments de prix/date orientent le classement. Dans **Stock → article → Gérer les annonces**, renseigner si possible le numéro d’annonce ou son lien HTTPS canonique (`vinted.fr/items/…` ou `leboncoin.fr/ad/…/…`). Le lien n’est pas suivi. Seul le numéro est gardé. Les liens raccourcis ne sont pas résolus.
5. Contrôler la transaction dans Vinted ou Leboncoin, particulièrement la réalité du paiement. Un prix visé, un total avec frais ou le solde d’un portefeuille ne remplacent pas le prix de l’article. Vérifier la date (celle de la notification peut servir de première proposition) et compléter les montants manquants. Les frais identifiés peuvent être partiels. Les frais laissés vides valent zéro seulement après confirmation dans le formulaire.
6. La validation enregistre la fiche et le lien d’import en une seule écriture. Un suivi ultérieur peut proposer « En transit » ou « Encaissée », jamais rétrograder un envoi par une simple notification. Retour, annulation et incohérence demandent un contrôle manuel. Une proposition écartée peut être rouverte dans **Historique**.

### Correction et doublons

L’identifiant de transaction est associé à sa plateforme. Il regroupe les confirmations et suivis même reçus dans le désordre. Chaque message reconnu reçoit aussi une empreinte SHA-256 de ses **champs utiles normalisés**. Un nouvel import identique ne recrée pas l’opération, y compris après rechargement. Sans identifiant, les variantes peuvent rester séparées ; deux opérations strictement identiques peuvent au contraire être confondues. Vérifier le numéro dans la plateforme et saisir manuellement une opération distincte si nécessaire. Plusieurs exemplaires d’un même set ne sont pas fusionnés sur la seule référence.

Les propositions ne touchent ni au stock, ni à la collection, ni au bilan sans intervention. Le format d’import CSV des notifications ne change pas : la destination se choisit dans la fiche. L’export tableur du suivi n’est pas destiné à l’import de notifications. Une annulation de vente effectuée dans Briqéo dissocie le suivi de l’ancienne vente : un encaissement tardif ne peut pas faire avancer automatiquement la revente de la même fiche. Deux onglets ne peuvent pas écraser le même état : en cas de conflit, recharger l’onglet obsolète.

## 2. Import depuis n’importe quelle messagerie

**Texte / TXT.** Choisir la plateforme et coller uniquement le récapitulatif, sans coordonnées, code de retrait, identifiant de connexion, lien de paiement ni conversation. Si l’extrait n’indique pas de quel côté de la transaction on se trouve, préciser **Achat** ou **Vente**. Exemple fictif :

```text
Votre achat est confirmé
N° de transaction : LBC-71242
Article : LEGO Le petit fleuriste 40680
Date de commande : 10/03/2025
Prix de l’article : 18,50 €
Livraison : 2,35 €
Frais de service : 1,20 €
```

**EML.** Utiliser le message original, par exemple [Télécharger le message dans Gmail](https://support.google.com/mail/answer/9261412?hl=fr). Le domaine indiqué dans l’expéditeur permet de reconnaître la plateforme, mais **un fichier local peut être falsifié**. Lecture bornée des parties texte ou HTML courantes, sans ouvrir de lien, de ressource externe ou de pièce jointe. Les redirections, les documents PDF, les scans, les messages imbriqués et certains jeux de caractères ne sont pas lus.

**CSV.** Télécharger le modèle dans l’écran d’import. Remplacer les deux exemples, sans changer l’en-tête. Le CSV du bilan est un export destiné au tableur, différent de ce modèle. Les archives de compte ZIP/JSON des plateformes ne sont pas prises en charge telles quelles.

```text
plateforme;operation;transaction;date;article;reference;prix;frais_achat;frais_vente;port_vendeur;statut;annonce
Vinted;achat;VT-10001;2025-03-10;Voiture de course;60322;12,00;2,95;;;;
Leboncoin;vente;LBC-20001;2025-03-15;Voiture de course;60322;25,00;;0,00;0,50;expedie;123456789
```

- UTF-8 ; séparateur point-virgule ; une opération par ligne. Entourer de guillemets un libellé contenant un point-virgule et doubler les guillemets internes.
- `plateforme` : Vinted ou Leboncoin. `operation` : achat, vente, suivi ou annulation. `transaction` : numéro stable de 4 à 64 caractères (lettres latines sans accent, chiffres, tiret, tiret bas ; premier caractère alphanumérique et au moins un chiffre). `date` : AAAA-MM-JJ, non future.
- `article`, `reference` et `annonce` sont facultatifs. Pour l’annonce, donner uniquement le numéro (4 à 24 chiffres). Utiliser un identifiant de transaction différent par opération réelle. Pour un colis contenant plusieurs articles, enregistrer le lot puis le répartir dans Briqéo ; éviter plusieurs lignes contradictoires pour un même identifiant.
- Montants positifs ou nuls en euros, virgule ou point, deux décimales au plus. `prix` hors frais ; `frais_achat` pour le port et la protection acheteur ; `frais_vente` et `port_vendeur` uniquement pour ce que le vendeur paie. Laisser vide ce qui est inconnu. `statut` : vide pour achat/annulation, « à expédier » par défaut sur une vente, « expédié », « en transit » ou « encaissé » ; obligatoire pour un suivi.
- 30 fichiers maximum, 2 Mio chacun, 10 Mio au total. Un message par TXT/EML, 300 lignes ou notifications au total. Un CSV mal formé empêche l’import du lot entier. Un e-mail non reconnu est ignoré. Aucun fichier source n’est enregistré.

## 3. Configurer la relève Gmail

### Avant d’autoriser

La seule portée demandée est `https://www.googleapis.com/auth/gmail.readonly`. **Elle permet techniquement de lire toute la boîte.** Un filtre de recherche dans le programme n’est pas une limite d’autorisation Google. `gmail.metadata` ne donne ni le contenu nécessaire ni le filtrage `q`. Aucun droit d’envoi, déplacement, suppression ou modification des messages n’est demandé. En cas de doute, rester sur l’import local ou utiliser uniquement une boîte dédiée dont on est titulaire.

N’autoriser que sa propre boîte dans une installation de confiance. Le compte du propriétaire de l’hébergement ne donne aucun accès au courrier des visiteurs, et inversement. Ni mot de passe, ni cookie de session, ni secret client, ni clé de service à déposer dans Briqéo ou dans le dépôt.

### Configuration pour une installation personnelle

1. Servir `dist/` depuis une origine HTTPS autorisée et contrôlée. En développement, depuis la racine : `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist`, puis ouvrir `http://localhost:8080/`. Utiliser un véritable onglet du navigateur, hors iframe ou navigateur intégré.
2. Pour sa propre instance uniquement, le titulaire peut créer un projet dédié en [mode Personnel](https://support.google.com/cloud/answer/15544987) via [Google Auth Platform](https://console.cloud.google.com/auth/overview/personal). Choisir le type **Application Web**. Seul le compte créateur peut autoriser ce projet. Le choix Personnel est définitif ; ce n’est pas un client que l’on distribue à d’autres utilisateurs.
3. Dans [Bibliothèque d’API → Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com), activer l’API du projet. Dans **Google Auth Platform → Accès aux données**, ne retenir que `gmail.readonly` pour l’intégration. Vérifier l’écran de consentement et les règles éventuelles de l’organisation Workspace.
4. Dans **Clients → Application Web → Origines JavaScript autorisées**, copier l’origine affichée par Briqéo : protocole, hôte et port, sans chemin. Pour les tests locaux, Google indique de déclarer `http://localhost` **et** `http://localhost:8080`. Le client Web utilise une fenêtre OAuth et un callback JavaScript, pas un secret ni un serveur de redirection. Si le domaine ne peut pas être autorisé, déployer sur une origine que l’on contrôle ou utiliser les fichiers ; ne pas contourner les règles de l’hébergeur.
5. Dans **Mon suivi → Synchronisation → Configurer Gmail**, copier seulement l’**ID client Web public** finissant par `.apps.googleusercontent.com`. Cliquer sur **Préparer la connexion Google** pour charger le SDK officiel. Choisir Vinted, Leboncoin ou les deux et une première recherche sur **7, 30 ou 90 jours**. Le bouton **Autoriser avec Google** ouvre la fenêtre du fournisseur. Vérifier l’application et le compte avant de consentir.
6. Ouvrir le bilan de collecte et contrôler les propositions. L’ID public est mémorisé sur cet appareil, pas le jeton. L’interface ne présente pas l’accès comme actif tant que Google n’a pas effectivement retourné une autorisation exploitable.

**Autre titulaire ou tests limités.** Un opérateur peut utiliser un projet séparé **Externe → Test**, configurer les informations d’application et d’assistance, et n’ajouter dans **Audience → Utilisateurs tests** que les titulaires volontaires. Google documente une limite de 100 utilisateurs de test et l’expiration de leur autorisation au bout de 7 jours pour cette portée. Cette limite ne s’applique pas au mode Personnel. Elle est distincte de la courte durée de vie du jeton de navigateur.

**Diffusion publique.** `gmail.readonly` est une portée restreinte. Avant d’ouvrir l’intégration au public, prévoir un domaine autorisé, un écran de consentement, une page d’accueil et une politique de confidentialité conformes, le respect du principe d’utilisation limitée et le processus de validation Google applicable. Le traitement ou le stockage sur un serveur peut imposer une évaluation de sécurité supplémentaire et son renouvellement. Ce projet n’est pas une intégration vérifiée par Google ; aucun client public n’est fourni. Le mode Personnel n’est pas un substitut à la validation publique.

Sources Google : [Audience et expiration](https://support.google.com/cloud/answer/15549945?hl=en), [origines JavaScript et hébergement](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid), [portées Gmail](https://developers.google.com/workspace/gmail/api/auth/scopes), [validation des portées restreintes](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification), [règles d’utilisation des données Workspace](https://developers.google.com/workspace/workspace-api-user-data-developer-policy).

### Ce qui tourne effectivement

- Après consentement, appel direct à Gmail en lecture seule. La recherche combine date, domaines des plateformes choisies et mots d’objet transactionnels français. Elle écarte notamment courriers indésirables, corbeille, messages envoyés, brouillons, promotions, offres et conversations. Les recherches sont volontairement conservatrices : un message mal classé ou rédigé différemment peut manquer.
- Au plus **25 messages par lot**. La relève suivante a lieu après une minute s’il reste des pages (ou **Relever la suite**), sinon toutes les **10 minutes** avec un léger recouvrement temporel. Un formulaire ouvert suspend la collecte ; masquer la page interrompt la lecture. Les temporisations du navigateur et les quotas peuvent différer le prochain passage. Un problème de réseau ne valide pas un lot partiel.
- Les métadonnées sont lues avant le corps : expéditeur unique, objet, date, taille estimée et contrôle du premier en-tête d’authentification Gmail (`mx.google.com`, DMARC réussi pour le domaine attendu). Sont retenus `@vinted.fr`, `@leboncoin.fr` et `@messagerie.leboncoin.fr`. Les résultats incertains, les messages de plus de 4 Mio estimés et les sujets non pertinents sont ignorés. Les parties de texte sont traitées localement. Pas de requête à l’API des pièces jointes ni d’exécution du HTML reçu. Des contenus intégrés peuvent figurer dans la réponse Gmail ; ils ne sont pas rendus.
- Le jeton, les identifiants Gmail déjà vus et le curseur restent en mémoire. La durée réelle est celle de `expires_in` renvoyée par Google, moins une marge de cinq secondes. **Pas de jeton de renouvellement.** Après expiration, rechargement, fermeture, changement d’espace ou arrêt, une action du titulaire est nécessaire. Le droit Google peut subsister au-delà de la session.
- **Arrêter** interrompt la relève locale. **Révoquer l’accès Google** demande aussi la révocation des autorisations du projet pour ce compte. Si la session a expiré ou si la révocation n’est pas confirmée, utiliser [les accès du compte Google](https://myaccount.google.com/permissions). **Oublier l’identifiant** supprime uniquement l’ID client public mémorisé.
- Erreurs : refus d’origine ou de client → contrôler le type Web, l’origine exacte, l’audience et le compte ; popup bloquée → utiliser un navigateur autorisé ; 401 → autoriser à nouveau ; 403 → vérifier l’API activée, les règles Workspace, les droits et quotas ; 429 → attendre le délai indiqué. Si la politique de sécurité de l’hébergement bloque le SDK ou Gmail, l’import local reste disponible. Aucune politique de sécurité n’est assouplie automatiquement.

Références : [modèle de jeton Google Identity Services](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [API JS et révocation](https://developers.google.com/identity/oauth2/web/reference/js-reference), [recherche Gmail](https://developers.google.com/workspace/gmail/api/guides/filtering), [messages.list](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list), [messages.get](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/get).

## 4. Données et effacement

Les propositions, les fiches et leurs liens restent dans IndexedDB sur cet appareil. Le journal retient plateforme, type, titre d’article, références, numéros de transaction et d’annonce, date, montants, étape, empreintes, état de vérification et compteurs de la dernière collecte. Il n’existe pas de champ dédié à l’acheteur, à son adresse ou à son téléphone. Un titre libre peut tout de même contenir des informations personnelles : contrôler les données avant validation. Aucun corps d’e-mail, objet brut, jeton, adresse Gmail ou identifiant de message Gmail n’est volontairement persisté dans l’application. Pas d’envoi de message à un service d’analyse externe.

**Effacer le journal des imports** enlève les propositions et les traces de doublons, pas les fiches. Les mêmes messages peuvent désormais être proposés de nouveau. Pour tout retirer, supprimer aussi les fiches, l’ID client, les sauvegardes concernées et, si nécessaire, les données du site. La révocation du droit Google est distincte de cet effacement.

La sauvegarde JSON **v3** comprend fiches, photos, destination, transferts et journal en clair. La conserver en lieu sûr. Une restauration remplace le suivi de l’espace choisi après confirmation. Les sauvegardes **v1 et v2** restent lisibles : une fiche sans destination reste en revente. Le format v2 conserve le journal exporté ; le format v1 n’a pas de journal et sa restauration efface les propositions existantes. Démo et suivi personnel ne sont pas interchangeables. Limites : 10 000 fiches et 10 000 propositions, 100 empreintes par transaction, 64 Mio par sauvegarde et capacité disponible dans le navigateur.

## 5. Pourquoi cette intégration plutôt qu’une autre ?

État de la documentation publique vérifiée le 13 décembre 2026. L’absence de flux grand public identifié n’exclut pas un accord partenaire particulier.

| Piste examinée | Décision |
|---|---|
| [Vinted Pro Integrations](https://pro-docs.svc.vinted.com/) | API officielle pour entreprises Pro autorisées individuellement. Les clés d’accès et de signature, annonces, commandes et événements de vente seraient intéressants pour un vendeur éligible disposant d’un serveur. Pas un OAuth universel permettant à un particulier de relever ses achats et ventes. |
| [Leboncoin, diffusion automatisée](https://assistance.leboncoin.info/hc/fr/articles/360000033519-Comment-diffuser-automatiquement-mes-annonces-sur-leboncoin) | L’offre documentée est professionnelle et concerne la publication d’annonces. Aucun flux OAuth public de lecture des transactions de particuliers sur les deux plateformes n’a été identifié. Les identifiants, cookies, interfaces privées et robots d’extraction sont écartés : [conditions Vinted](https://www.vinted.fr/terms-and-conditions), [conditions Leboncoin](https://www.leboncoin.fr/dc/cgu). |
| Historiques et copies de compte | Leboncoin permet de consulter les 50 dernières transactions concernées avec leurs numéros : [ventes](https://assistance.leboncoin.info/hc/fr/articles/4417741104786-Vendeur-particulier-o%C3%B9-trouver-le-r%C3%A9capitulatif-de-mes-ventes), [achats](https://assistance.leboncoin.info/hc/fr/articles/4417740038418-Acheteur-o%C3%B9-trouver-le-r%C3%A9capitulatif-de-mes-achats). [Copie Leboncoin](https://assistance.leboncoin.info/hc/fr/articles/360000013780-La-r%C3%A9cup%C3%A9ration-de-mes-donn%C3%A9es-personnelles) sous 30 jours, lien valable 7 jours. [Copie Vinted](https://www.vinted.fr/help/1432-forsta-dina-integritetsrattigheter) également disponible. Utiles pour rapprocher l’historique, pas en continu. Aucun schéma d’archive stable validé ici : transposer seulement les colonnes utiles, sans importer une archive privée complète. |
| Notifications de transaction | [Bordereau Vinted par e-mail](https://www.vinted.fr/help/4/482-envoyer-un-article), [étapes d’une vente Leboncoin](https://assistance.leboncoin.info/hc/fr/articles/360009934580-Vendeur-particulier-les-%C3%A9tapes-d-une-vente-avec-la-Transaction-s%C3%A9curis%C3%A9e-et-la-livraison). Voie commune sans accès au mot de passe. Aucun engagement sur les modèles, prix, délais ou la présence systématique d’un e-mail. Une notification ne suffit pas pour expédier : [conseils Vinted](https://www.vinted.fr/help/628-come-evitare-e-segnalare-i-messaggi-di-phishing-e-le-truffe), [conseils Leboncoin](https://assistance.leboncoin.info/hc/fr/articles/360015459460-Comment-remarquer-un-comportement-suspect?source=messaging). |
| [IMAP OAuth](https://developers.google.com/workspace/gmail/imap/xoauth2-protocol), [Microsoft Graph](https://learn.microsoft.com/en-us/graph/api/user-list-messages?view=graph-rest-1.0) | IMAP Gmail exige un accès plus large et un client ou relais adapté. Graph pourrait fournir une deuxième source OAuth, mais [Mail.ReadBasic](https://learn.microsoft.com/en-us/graph/permissions-reference#mailreadbasic) ne fournit pas le corps : ajouter une intégration distincte Mail.Read avec consentement. Les fichiers locaux couvrent déjà ces fournisseurs sans accès permanent. |
| [Gmail Push](https://developers.google.com/workspace/gmail/api/guides/push) et serveur OAuth | Utile pour le quasi temps réel même app fermée. Nécessite Pub/Sub, un abonnement renouvelé au moins tous les sept jours, un traitement et des autorisations durables côté serveur. Un ajout d’infrastructure et de responsabilité disproportionné ici. |
| [Transfert sélectif Gmail](https://support.google.com/mail/answer/10957?hl=fr) vers une [adresse de traitement dédiée](https://developers.cloudflare.com/email-service/get-started/route-emails/) | Peut limiter l’accès à une boîte principale, mais nécessite destination vérifiée, domaine/routage ou service, protection contre les messages falsifiés, relais et remise sécurisée à l’app. Une copie des messages quitte la boîte. Rien de cela n’est créé par Briqéo. |
| Connecteur de l’hébergeur | Une intégration propre à une plateforme ne serait pas portable dans cette application statique. Aucun accès Gmail avec consentement distinct de chaque visiteur n’a été établi pour cet hébergement. Ne pas réutiliser les droits du propriétaire pour d’autres personnes. |
| [Partage vers une PWA](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target), liens et OCR | Un partage demande une action et dépend de l’installation et du système. Une URL publique identifie une annonce, pas son prix final négocié. Le numéro peut déjà être collé. [OCR](https://developers.google.com/ml-kit/vision/text-recognition/v2/android) : capture manuelle, risque de confusion des montants et des coordonnées. |
| Notifications natives [Android](https://developer.android.com/reference/android/service/notification/NotificationListenerService) et [iOS](https://developer.apple.com/documentation/UserNotifications/modifying-content-in-newly-delivered-notifications) | Un lecteur Android nécessiterait une app native et l’accès à des notifications non liées. L’extension iOS concerne les notifications de sa propre app. Pas de solution web multiplateforme qui lise discrètement les alertes d’une autre application. |

## 6. Vérification

`node --test tests/*.test.mjs` couvre les deux plateformes avec exemples artificiels, l’extraction MIME/HTML/TXT/CSV, le dédoublonnage, les conflits, les coûts en centimes, les liens d’annonce, les achats de collection, les ventes après transfert, les lots mixtes, les sauvegardes et les cas de session Gmail (SDK et REST simulés, pagination, erreurs, interruption, expiration et révocation).

Pour une recette avec consentement du titulaire : utiliser une installation et une boîte de test qu’il contrôle, ouvrir **Mon suivi** sans archive personnelle, autoriser une seule plateforme et sept jours, comparer aux confirmations réellement reçues, relancer la collecte, contrôler les doublons puis révoquer. Un faux e-mail envoyé depuis une autre adresse doit être rejeté par Gmail ou le filtre de Briqéo. Les essais synthétiques ne démontrent ni l’acceptation d’une origine donnée par Google, ni la couverture de tous les modèles de notification réels. Ne jamais déposer d’e-mail réel dans les tests ou dans une issue.
