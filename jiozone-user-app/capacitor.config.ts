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
      style: 'LIGHT',
      backgroundColor: '#ffffff',
      overlaysWebView: false,
    },
    SystemBars: {
      style: 'LIGHT',
    },
    SplashScreen: {
      launchShowDuration: 1000,
      launchFadeOutDuration: 1000,
      backgroundColor: '#dddddd',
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
