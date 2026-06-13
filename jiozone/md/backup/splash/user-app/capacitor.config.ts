import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'zone.jio.user',
  appName: 'jio.zone',
  webDir: 'www',
  server: {
    url: 'https://jio.zone/user/dashboard',
    cleartext: false,
  },
  plugins: {
    GoogleAuth: {
      scopes: ['profile', 'email'],
      serverClientId: '980516803944-jlvdnusbdriojleh22accu3a10l74eoi.apps.googleusercontent.com',
      forceCodeForRefreshToken: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#ffffff',
    },
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#ffffff',
      showSpinner: false,
    },
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: true,
    useLegacyBridge: false,
  },
};

export default config;
