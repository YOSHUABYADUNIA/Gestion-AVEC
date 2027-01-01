# Guide utilisateur — Gestion AVEC

## Première utilisation

1. Ouvrez l’application en HTTPS ou sur localhost.
2. Créez un code PIN de 4 à 6 chiffres. Il est haché avec Web Crypto API et ne quitte pas l’appareil.
3. Créez une première AVEC avec son nom et sa devise, par exemple BIF, CDF ou USD.
4. Utilisez le sélecteur en haut de l’écran pour changer d’AVEC. Chaque membre, opération et projet est rattaché à l’AVEC active par `avecId`.

## Membres

Le bouton **+ Ajouter un membre** ouvre le formulaire complet : identifiant unique, nom, date d’adhésion, téléphone, adresse, fonction et deux cotisations initiales distinctes.

Cliquez sur un membre pour consulter son solde d’épargnes, ses frais administratifs, ses pénalités, son solde dû et tout son historique.

## Opérations

Le bouton **+ Nouvelle opération** propose cinq types :

- **Dépense** : déduite des frais administratifs. Une confirmation est demandée si la caisse est insuffisante.
- **Crédit** : le principal est déduit des épargnes. Les intérêts sont calculés à partir du montant et du taux. Le bouton **Rembourser** permet d’enregistrer des paiements partiels ou totaux.
- **Épargne** : dépôt ou retrait avec les dates correspondantes.
- **Frais administratifs** : alimentent la caisse administrative.
- **Pénalité** : alimente les intérêts pour les types autres que Ponctualité. Le bonus Ponctualité reste à zéro pour ne pas fausser les intérêts.

Dans **Paramètres**, choisissez si les intérêts d’un crédit sont comptabilisés à l’octroi ou au remboursement.

## Projets

Les projets sont classés en **En cours**, **En attente** ou **Réalisé**. Vous pouvez sélectionner plusieurs membres dédiés. Le budget est imputé sur les intérêts accumulés disponibles ; une alerte et une confirmation sont affichées en cas de dépassement.

## Modifier ou supprimer des données

Utilisez les boutons **Modifier** et **Supprimer** sur les cartes des membres, opérations et projets. L’AVEC active peut aussi être modifiée ou supprimée dans **Paramètres**.

La suppression est confirmée avant exécution. Supprimer une AVEC efface ses données ; supprimer un membre ou un crédit retire aussi les dépendances liées pour éviter les enregistrements orphelins.

## Sauvegarde et restauration

Dans **Paramètres** :

- **Exporter JSON** télécharge toutes les données locales.
- **Importer JSON** remplace les données actuelles après confirmation.
- **Réinitialiser sécurisé** supprime les données et le PIN de l’appareil.

Exportez régulièrement une copie de sauvegarde, notamment avant de changer d’appareil.

## Installation Android

### PWA installable

Publiez le contenu de `dist` sur un serveur HTTPS. Dans Chrome Android, ouvrez l’URL puis choisissez **Installer l’application**. Le service worker met en cache l’application pour permettre son utilisation hors ligne après la première visite.

### Capacitor

```bash
npm run build
npx cap add android
npx cap sync android
```

Utilisez Node.js 24 et Java 21. Ouvrez le dossier `android` dans Android Studio pour compiler l’APK ou l’AAB.

### Compilation automatique

Le workflow GitHub Actions **Build Android APK** compile automatiquement un APK debug et le publie comme artifact du workflow. Il s’exécute sur les push et les pull requests.

### TWA

Utilisez Bubblewrap ou un outil équivalent avec le manifest PWA fourni et une URL publique en HTTPS.

## Vérifications techniques

```bash
npm test
npm run build
```

Les tests couvrent la séparation des AVEC, les caisses, les pénalités, les projets, les retards et les deux modes de comptabilisation des intérêts.
