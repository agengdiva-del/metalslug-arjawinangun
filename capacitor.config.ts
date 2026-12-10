import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.arjawinangun.delivery',
  appName: 'Arjawinangun Delivery',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#0d0c14',
  },
};

export default config;
