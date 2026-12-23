/*
 * Extracts the service catalogue (SV array) and GROUPS map from the portal's
 * index.html and writes a clean JSON data file for the React Native app.
 *
 * Usage: node scripts/extract-services.js <path-to-index.html> <out.json>
 */
const fs = require('fs');

const htmlPath = process.argv[2];
const outPath = process.argv[3] || 'src/services.json';
if (!htmlPath) {
  console.error('Usage: node scripts/extract-services.js <index.html> <out.json>');
  process.exit(1);
}

const html = fs.readFileSync(htmlPath, 'utf8');

// --- GROUPS: const GROUPS={A:'...',B:'...',...};
const gm = html.match(/const\s+GROUPS\s*=\s*(\{[\s\S]*?\})\s*;/);
if (!gm) throw new Error('GROUPS not found');
const GROUPS = Function('"use strict";return (' + gm[1] + ')')();

// --- SV array: const SV=[ ... ].map(s=>({...}));
const sm = html.match(/const\s+SV\s*=\s*(\[[\s\S]*?\])\s*\.map\(/);
if (!sm) throw new Error('SV array not found');
const rows = Function('"use strict";return (' + sm[1] + ')')();

const SERVICES = rows.map((s) => ({
  k: s[0], name: s[1], desc: s[2], code: s[3], grp: s[4],
  st: s[5], role: s[6], icon: s[7], count: s[8], unit: s[9],
}));

fs.writeFileSync(outPath, JSON.stringify({ GROUPS, SERVICES }, null, 1));
console.log('Wrote ' + SERVICES.length + ' services, ' + Object.keys(GROUPS).length + ' groups -> ' + outPath);
