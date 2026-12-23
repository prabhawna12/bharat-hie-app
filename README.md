# Bharat HIE — Services catalogue (React Native / Expo)

A mobile + web app that presents the **111 connected health services** of the
Bharat Health Information Exchange, grouped the way care actually flows:

1. **HIE-connected care** — clinical care, registries and the data-exchange backbone
2. **Health programmes & system** — national programmes, surveillance, administration
3. **Wellness & community** — everyday wellbeing and allied services
4. **Animal health** — livestock, veterinary and One Health programmes

Features: category sections, search, per-service detail (status, category, reach).
Built with **Expo** (React Native) so it runs on Android, iOS and the web from one codebase.

## Run it

```bash
npm install
npm start          # Expo dev server — scan the QR with Expo Go (Android/iOS)
npm run web        # open in a browser
npm run android    # Android emulator / device
npm run ios        # iOS simulator (macOS)
```

## Build the web version (static, hostable anywhere)

```bash
npm run export:web   # outputs static site to ./dist
```

Deploy the `dist/` folder to any static host (GitHub Pages, Netlify, a web server).

## Data

The catalogue in [`src/services.json`](src/services.json) is generated from the
portal's own service list:

```bash
npm run extract      # regenerates src/services.json from ../index.html
```

Each service has: name, description, category (A–I), live/pilot/sandbox/planned
status, reach figures and a category code. See [`src/services.js`](src/services.js)
for the tier grouping, status styling and emoji mapping.

## Project layout

```
App.js                 UI: catalogue (tiers → groups → cards) + service detail
src/services.js        data layer: GROUPS, TIERS, STATUS, emoji, search
src/services.json      generated service data (111 services, 9 categories)
scripts/extract-services.js   regenerates services.json from the portal
app.json               Expo config
```
