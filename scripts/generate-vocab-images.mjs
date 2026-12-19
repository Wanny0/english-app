import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const vocabPath = path.join(root, 'data', 'samples', 'vocab_sample.json');
const outDir = path.join(root, 'public', 'images', 'vocab');

fs.mkdirSync(outDir, { recursive: true });
const vocab = JSON.parse(fs.readFileSync(vocabPath, 'utf8'));

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const KEYWORD_RULES = [
  [/balcony|patio|terrace|yard/, ['🪴', '☀️']],
  [/kitchen|cook|pot|spoon|recipe/, ['🍳', '🥄']],
  [/sofa|living room|blanket|curtain|closet/, ['🛋️', '🪟']],
  [/subway|train|commute|station/, ['🚇', '🏙️']],
  [/traffic|car|road|parking|tire/, ['🚗', '🛣️']],
  [/park|trees|greenery|forest|leaf/, ['🌳', '🌿']],
  [/elevator|building|apartment|complex|downtown/, ['🏢', '🔑']],
  [/coffee|cafe|espresso|roast|decaf|caffeine/, ['☕', '🫘']],
  [/bread|croissant|pastry|bakery|cake|dessert/, ['🥐', '🍰']],
  [/spicy|chili|soup|ramen|noodles|broth/, ['🍜', '🌶️']],
  [/salad|avocado|vegetable|vegan|fruit/, ['🥗', '🥑']],
  [/chicken|fries|pizza|steak|burger/, ['🍕', '🍗']],
  [/movie|cinema|film|theater|screen|subtitle|sequel/, ['🎬', '🍿']],
  [/music|guitar|song|playlist|concert|encore|karaoke/, ['🎵', '🎤']],
  [/book|read|novel|diary|notebook|sketch/, ['📚', '✏️']],
  [/podcast|radio|headphones|speaker/, ['🎧', '🎙️']],
  [/game|dice|board/, ['🎲', '🃏']],
  [/airplane|flight|airport|boarding|passport|customs|turbulence/, ['✈️', '🛂']],
  [/beach|ocean|sea|cruise|sunbathe/, ['🏖️', '🌊']],
  [/mountain|hike|camping|tent|stargazing/, ['🏔️', '⛺']],
  [/luggage|suitcase|backpack|map|itinerary|souvenir/, ['🧳', '🗺️']],
  [/hotel|bed|pillow|sleep|insomnia/, ['🏨', '🛏️']],
  [/clock|alarm|schedule|deadline|overtime|punctual/, ['⏰', '📅']],
  [/laptop|computer|desk|office|work|meeting|presentation/, ['💻', '📊']],
  [/phone|app|touchscreen|scroll|notification|wireless|battery/, ['📱', '⚡']],
  [/cloud|sync|backup|algorithm|wifi/, ['☁️', '🔗']],
  [/shopping|bag|sale|discount|receipt|price|coin|wallet/, ['🛍️', '💳']],
  [/gym|workout|treadmill|runner|cardio|muscle|sweat/, ['🏋️', '🏃']],
  [/yoga|stretch|pilates|meditation|mindfulness/, ['🧘', '🪷']],
  [/doctor|clinic|vitamin|supplement|bandage|injury/, ['🩺', '💊']],
  [/water|bottle|drink|lemonade|tea/, ['🥤', '💧']],
  [/rain|storm|umbrella|gloomy/, ['🌧️', '☔']],
  [/friend|family|sibling|handshake|team|crowd|party/, ['🤝', '👥']],
  [/heart|hug|thank|gift|smile|cheerful/, ['💛', '🎁']],
  [/repair|wrench|tool|fix|lock|key/, ['🔧', '🔑']],
  [/fireworks|confetti|trophy|medal|star/, ['🏆', '🎉']]
];

const TOPIC_POOLS = {
  '집/동네': [['🏡', '🪴'], ['🛋️', '🕯️'], ['🏘️', '🌳'], ['🪟', '☀️'], ['🧹', '✨']],
  '여가': [['🎬', '🍿'], ['🎧', '🎶'], ['🎨', '🖌️'], ['📷', '🌆'], ['🎮', '🎲']],
  '여행': [['✈️', '🌍'], ['🏔️', '🌅'], ['🧳', '🗺️'], ['🏖️', '🍹'], ['🚂', '📸']],
  '직장/일상': [['💻', '☕'], ['📅', '✅'], ['📊', '🚀'], ['📝', '💡'], ['⏰', '💼']],
  '음식/카페': [['☕', '🥐'], ['🍝', '🍽️'], ['🍲', '🥢'], ['🍰', '🍓'], ['🥗', '🍋']],
  '운동/건강': [['🏃', '💪'], ['🧘', '🌿'], ['🚴', '⚡'], ['💧', '🥗'], ['❤️', '🩺']],
  '쇼핑/기술': [['📱', '✨'], ['🛍️', '🏷️'], ['💳', '📦'], ['💻', '🔒'], ['🎧', '🔋']],
  '사람/관계': [['🤝', '😊'], ['💬', '☕'], ['🎉', '👥'], ['💛', '🌟'], ['📣', '🫶']],
  '돌발/문제해결': [['⚠️', '🔧'], ['🧩', '💡'], ['🚧', '🔄'], ['📞', '🙏'], ['🔑', '✅']],
  '감정/묘사': [['✨', '🌈'], ['🤩', '🎊'], ['😌', '🌊'], ['💭', '🎞️'], ['🫶', '🌟']]
};

const PALETTES = [
  ['#f97316', '#c2410c'],
  ['#0ea5e9', '#1d4ed8'],
  ['#10b981', '#0f766e'],
  ['#6366f1', '#4338ca'],
  ['#ec4899', '#be185d'],
  ['#f59e0b', '#b45309'],
  ['#8b5cf6', '#6d28d9'],
  ['#14b8a6', '#0e7490'],
  ['#ef4444', '#b91c1c'],
  ['#3b82f6', '#1e40af'],
  ['#84cc16', '#4d7c0f'],
  ['#06b6d4', '#0369a1']
];

function pickEmojis(item, idx) {
  const hay = `${item.word} ${item.image_keyword || ''}`.toLowerCase();
  for (const [regex, pair] of KEYWORD_RULES) {
    if (regex.test(hay)) return pair;
  }
  const pool = TOPIC_POOLS[item.opic_topic] || [['✨', '📘']];
  return pool[idx % pool.length];
}

vocab.forEach((item, idx) => {
  const [c1, c2] = PALETTES[(idx * 5 + item.word.length) % PALETTES.length];
  const [emojiMain, emojiSub] = pickEmojis(item, idx);
  const keyword = escapeXml(item.image_keyword || item.opic_topic);
  const topic = escapeXml(item.opic_topic);
  const level = escapeXml(item.level || 'IM');
  const cx1 = 340 + ((idx * 19) % 100);
  const cy1 = 18 + ((idx * 13) % 50);
  const cx2 = 35 + ((idx * 23) % 85);
  const cy2 = 95 + ((idx * 11) % 38);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 144">
  <defs>
    <linearGradient id="bg_${item.id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="100%" stop-color="${c2}" />
    </linearGradient>
  </defs>
  <rect width="480" height="144" rx="16" fill="url(#bg_${item.id})" />
  <circle cx="${cx1}" cy="${cy1}" r="54" fill="rgba(255,255,255,0.10)" />
  <circle cx="${cx2}" cy="${cy2}" r="42" fill="rgba(255,255,255,0.09)" />
  <rect x="14" y="12" width="104" height="24" rx="12" fill="rgba(15,23,42,0.28)" />
  <text x="66" y="28" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" text-anchor="middle" fill="#ffffff">${topic}</text>
  <rect x="414" y="12" width="52" height="24" rx="12" fill="rgba(255,255,255,0.24)" />
  <text x="440" y="28" font-family="system-ui, sans-serif" font-size="11.5" font-weight="800" text-anchor="middle" fill="#ffffff">${level}</text>
  <text x="215" y="78" font-size="48" text-anchor="middle" dominant-baseline="central">${emojiMain}</text>
  <text x="272" y="82" font-size="34" text-anchor="middle" dominant-baseline="central">${emojiSub}</text>
  <rect x="14" y="110" width="452" height="24" rx="8" fill="rgba(15,23,42,0.32)" />
  <text x="240" y="126" font-family="system-ui, sans-serif" font-size="12" font-weight="600" text-anchor="middle" fill="#f8fafc">${keyword}</text>
</svg>
`;

  fs.writeFileSync(path.join(outDir, `${item.id}.svg`), svg, 'utf8');
});

console.log(`Generated ${vocab.length} SVG images in ${outDir}`);
