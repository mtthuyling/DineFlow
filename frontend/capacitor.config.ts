import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dineflow.app',
  appName: 'DineFlow',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;

