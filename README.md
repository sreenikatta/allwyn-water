# AHCWA Water Bill: free Postgres + Netlify port, with Android APK

Same app as the Floot version: same screens, Telugu/English, teal and turmeric theme, ledger rules and receipts.

## Status
- [x] Neon Postgres schema (`db/schema.sql`), already run on your Neon project
- [x] Server: 21 endpoints + helpers, served at `/_api/*` by `netlify/functions/api.ts`
- [x] Frontend: pages, theme, all admin screens, design-kit components (Vite + React)
- [x] Android: Capacitor config + free GitHub Actions APK build
- [ ] First deploy and test (needs `DATABASE_URL` in Netlify)

## Deploy (free)
1. Put this folder in a GitHub repository.
2. Netlify: Add new site -> Import from Git -> pick the repo. Build settings are read from `netlify.toml`.
3. Netlify -> Site configuration -> Environment variables: add `DATABASE_URL` = your Neon connection string (add `?sslmode=require` if it is missing). Redeploy.
4. Open the site. The first visit to /admin shows "First-time setup": create the Super Admin.

## Android APK (free)
1. Edit `capacitor.config.ts`: set `server.url` to your Netlify address.
2. GitHub -> Actions -> "Build Android APK" -> Run workflow.
3. When it finishes, download `allwyn-water-bill-apk` (contains app-debug.apk) and share it on WhatsApp. Members allow "install unknown apps" once.

Notes: members need internet (the app shows the live site). Passkey login was left out; admins use name + password.
