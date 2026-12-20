import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The Android app is a shell around your live Netlify site, so the screens, data and Telugu text
 * are always identical to the web app and every update reaches members with no new APK.
 * After the first Netlify deploy, put your site address in `server.url` below.
 */
const config: CapacitorConfig = {
  appId: "in.woodz.allwynwater",
  appName: "Allwyn Colony Water Bill",
  webDir: "dist",
  server: {
    url: "https://YOUR-SITE-NAME.netlify.app",
    cleartext: false,
    androidScheme: "https",
  },
  android: { allowMixedContent: false },
};

export default config;
