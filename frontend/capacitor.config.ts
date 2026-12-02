import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dineflow.app',
  appName: 'DineFlow',
  webDir: 'dist',
  android: {
    allowMixedContent: process.env.DINEFLOW_NATIVE_DEV === 'true',
    webContentsDebuggingEnabled: process.env.DINEFLOW_NATIVE_DEV === 'true',
    zoomEnabled: true,
  },
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#FCF9EA',
      showSpinner: false,
      androidScaleType: 'CENTER_INSIDE',
    },
    Keyboard: { resize: 'body' },
    SystemBars: { insetsHandling: 'native', style: 'LIGHT', initialViewportFitValueHint: 'cover' },
    StatusBar: { style: 'LIGHT', backgroundColor: '#FFFFFF', overlaysWebView: false },
    SocialLogin: { providers: { google: true, facebook: false, apple: false, twitter: false } },
    PushNotifications: { presentationOptions: ['badge', 'sound', 'alert'] },
  },
};

export default config;
