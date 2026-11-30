import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mosquefinder.app',
  appName: 'Mosque Finder',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    allowNavigation: [
      '*.openstreetmap.org',
      '*.openstreetmap.de',
      '*.project-osrm.org',
      '*.cartocdn.com',
      '*.arcgisonline.com',
      '*.opentopomap.org',
      'raw.githubusercontent.com',
      'cdnjs.cloudflare.com',
      'generativelanguage.googleapis.com'
    ]
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#030712'
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: '#059669',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#ffffff',
      overlaysWebView: false
    }
  }
};

export default config;
