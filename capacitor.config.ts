import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.gestionavec.app',
  appName: 'Gestion AVEC',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
