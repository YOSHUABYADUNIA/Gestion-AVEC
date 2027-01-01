# Gestion AVEC

PWA offline-first en français pour gérer plusieurs Associations Villageoises d’Épargne et de Crédit (AVEC). Les données sont stockées localement dans IndexedDB et peuvent être exportées ou restaurées en JSON.

## Fonctionnalités

- Verrouillage par code PIN de 4 à 6 chiffres, haché avec Web Crypto API (PBKDF2/SHA-256).
- Multi-AVEC avec devise, séparation stricte des données par `avecId` et changement d’AVEC active.
- Accueil avec indicateurs, dettes actives, retards, crédits et projets récents.
- Membres avec recherche, fonctions, cotisations initiales et fiche détaillée.
- Dépenses, crédits avec intérêts et remboursements, épargnes, frais administratifs et pénalités.
- Projets avec membres dédiés et imputation du budget sur les intérêts disponibles.
- Modification et suppression des AVEC, membres, opérations et projets, avec gestion des dépendances.
- Paramètres : mode de comptabilisation des intérêts, PIN, export/import JSON, réinitialisation et guide Android.
- Manifest PWA et service worker pour une installation autonome et un usage hors ligne.

## Développement

Utilisez Node.js 22 pour Capacitor 8.

```bash
npm install
npm run dev
```

## Vérifications

```bash
npm test
npm run build
```

Le build de production est généré dans `dist`.

## Installation Android

### PWA / TWA

Hébergez `dist` en HTTPS, ouvrez l’URL dans Chrome Android puis choisissez « Installer l’application ». Pour un TWA, utilisez Bubblewrap ou un outil équivalent avec le manifest fourni.

### Capacitor

```bash
npm run build
npx cap add android
npx cap sync android
```

La configuration `capacitor.config.ts` est déjà incluse. Utilisez Java 21 pour compiler le projet Android généré.

## Compilation APK avec GitHub Actions

Le workflow [`.github/workflows/build-android.yml`](.github/workflows/build-android.yml) installe Node.js 22, Java 21 et le SDK Android 36, exécute les tests, compile la PWA puis génère un APK debug. L’APK est disponible dans les artifacts du workflow après chaque push ou pull request.

Ouvrez ensuite `android` dans Android Studio pour générer également un AAB si nécessaire.

## Sauvegarde

Le bouton **Exporter JSON** dans Paramètres crée un fichier complet. **Importer JSON** remplace les données locales après confirmation. Exportez régulièrement vos données, surtout avant une réinitialisation ou un changement d’appareil.
