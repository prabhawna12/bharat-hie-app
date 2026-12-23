import data from './services.json';

export const GROUPS = data.GROUPS;              // { A: 'Point of service', ... }
export const SERVICES = data.SERVICES;          // [ { k, name, desc, grp, st, ... } ]

// ---- Tiers: HIE-connected care first, lifestyle/wellness, then animal health ----
export const TIERS = [
  {
    key: 'hie',
    title: 'HIE-connected care',
    subtitle: 'Clinical care, registries and the data-exchange backbone — every service linked to one health record',
    groups: ['A', 'C', 'D'],
    color: '#0B57D0',
    tint: '#EAF1FC',
  },
  {
    key: 'prog',
    title: 'Health programmes & system',
    subtitle: 'National health programmes, surveillance and system administration',
    groups: ['G', 'E', 'B'],
    color: '#C77700',
    tint: '#FBF1E1',
  },
  {
    key: 'life',
    title: 'Wellness & community',
    subtitle: 'Everyday wellbeing, allied services and community life',
    groups: ['F', 'H'],
    color: '#7B3FD1',
    tint: '#F2EAFB',
  },
  {
    key: 'animal',
    title: 'Animal health',
    subtitle: 'Livestock, veterinary and One Health programmes',
    groups: ['I'],
    color: '#5E7A1E',
    tint: '#EEF4DE',
  },
];

// ---- Status chips ----
export const STATUS = {
  live:    { label: 'Live',    fg: '#0D6B3A', bg: '#E4F4EA' },
  pilot:   { label: 'Pilot',   fg: '#B45309', bg: '#FBEFD9' },
  sandbox: { label: 'Sandbox', fg: '#1559B0', bg: '#E6EFFB' },
  planned: { label: 'Planned', fg: '#5B5B5B', bg: '#ECECEC' },
};

// ---- Per-group accent colour (matches the portal) ----
export const GROUP_COLOR = {
  A: '#1A73E8', B: '#6A54D8', C: '#1F9E8C', D: '#1593C0', E: '#E0533D',
  F: '#2FA24B', G: '#D9902A', H: '#8B4FD1', I: '#6E8B2E',
};

// ---- Emoji by the data's icon keyword, with a group fallback ----
const ICON_EMOJI = {
  phc: '🏥', asha: '👩‍⚕️', phr: '📱', phone: '📞', consult: '💻', clinic: '🩺',
  doctor: '👨‍⚕️', pharmacy: '💊', lab: '🧪', radio: '🩻', hmis: '🏨', building: '🏢',
  heart: '❤️', tooth: '🦷', mind: '🧠', leaf: '🌿', physio: '🧎', home: '🏠', watch: '⌚',
  scheme: '🪪', blood: '🩸', receipt: '🧾', box: '📦', clip: '📋', users: '👥', cap: '🎓',
  micro: '🔬', card: '🆔', syringe: '💉', cert: '📜', link: '🔗', pin: '📍', badge: '🪪',
  book: '📚', people: '👨‍👩‍👧', db: '🗄️', swap: '🔄', chart: '📈', grid: '🔲',
  map: '🗺️', env: '🌦️', amb: '🚑', cc: '🎛️', alert: '🚨', ngo: '🤝', yoga: '🧘', nutra: '💊',
  lotus: '🪷', stem: '🧬', activity: '📉', lungs: '🫁', mosq: '🦟', dropper: '💧',
  droplets: '🩸', elder: '🧓', msgheart: '💗', kidney: '🫘', eye: '👁️', smile: '😁', ear: '👂',
  ribbon: '🎗️', liver: '🫀', dog: '🐕', snake: '🐍', smoke: '🚭', hand: '🤲', glass: '🥛',
  salt: '🧂', bacteria: '🦠', stetho: '🩺', truck: '🚚', searchpill: '🔎', headset: '🎧',
  baby: '👶', apple: '🍎', handheart: '🫶', dna: '🧬', coin: '🪙', handcoins: '💰', lock: '🔒',
  video: '🎬', info: 'ℹ️', paw: '🐾', cart: '🛒', bag: '🛍️', brief: '💼', piggy: '🐷',
  laptop: '💻', sprout: '🌱', bus: '🚌', temple: '🛕', tv: '📺', rings: '💍', van: '🚐',
  pillbottle: '💊', patches: '🐄', cow: '🐄', sheep: '🐑', bird: '🐦', pig: '🐖', virus: '🦠',
  radar: '📡', milk: '🥛', handshake: '🤝', medal: '🏅', store: '🏪', landmark: '🏛️',
  sheet: '📊', inspect: '🔍',
};
const GROUP_EMOJI = {
  A: '🏥', B: '🧾', C: '🗂️', D: '📊', E: '🚨', F: '🌿', G: '🎯', H: '🌐', I: '🐄',
};

export function emojiFor(s) {
  return ICON_EMOJI[s.icon] || GROUP_EMOJI[s.grp] || '🔹';
}

export function tierOfGroup(grp) {
  return TIERS.find((t) => t.groups.includes(grp));
}

// ---- Build the catalogue structure for a given search query ----
export function buildCatalogue(query) {
  const q = (query || '').trim().toLowerCase();
  const match = (s) =>
    !q ||
    (s.name + ' ' + s.desc + ' ' + (GROUPS[s.grp] || '')).toLowerCase().includes(q);

  const tiers = TIERS.map((tier) => {
    const groups = tier.groups
      .map((g) => ({
        key: g,
        label: GROUPS[g] || g,
        color: GROUP_COLOR[g],
        items: SERVICES.filter((s) => s.grp === g && match(s)),
      }))
      .filter((g) => g.items.length > 0);
    const count = groups.reduce((n, g) => n + g.items.length, 0);
    return { ...tier, groupList: groups, count };
  }).filter((t) => t.count > 0);

  const total = tiers.reduce((n, t) => n + t.count, 0);
  return { tiers, total };
}

export const TOTAL_SERVICES = SERVICES.length;
export const LIVE_COUNT = SERVICES.filter((s) => s.st === 'live').length;
