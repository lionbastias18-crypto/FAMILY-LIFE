import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.familylife.simulator',
  appName: 'FAMILY LIFE',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: {
    backgroundColor: '#17243b'
  }
}

export default config