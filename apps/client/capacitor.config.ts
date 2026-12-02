import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.invokation.tcg',
  appName: 'INVOKATION TCG',
  webDir: 'dist',
  backgroundColor: '#0b1118',
  android: {
    allowMixedContent: false,
    backgroundColor: '#0b1118'
  }
};

export default config;
