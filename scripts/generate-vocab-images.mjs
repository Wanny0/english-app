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

// 100개 단어 각각에 고유한 시각 심볼 조합을 매핑
const WORD_VISUALS = {
  v001: ['🛋️', '🕯️'],
  v002: ['🪟', '🏡'],
  v003: ['🏘️', '🌳'],
  v004: ['🔨', '✨'],
  v005: ['🚇', 'Briefcase'.replace('Briefcase', '💼')],
  v006: ['🍵', '🎧'],
  v007: ['📺', '🍿'],
  v008: ['🏋️', '💦'],
  v009: ['☕', '💬'],
  v010: ['🧑‍🤝‍🧑', '🌆'],
  v011: ['🗺️', '📝'],
  v012: ['🏔️', '🌅'],
  v013: ['📸', '🎞️'],
  v014: ['🍜', '🥢'],
  v015: ['🏕️', '🚗'],
  v016: ['⏰', '📑'],
  v017: ['📅', '🚨'],
  v018: ['✅', '🚀'],
  v019: ['🌅', '📓'],
  v020: ['🪫', '😮‍💨'],
  v021: ['🛏️', '🪑'],
  v022: ['🏊', '🏢'],
  v023: ['🌿', '🌊'],
  v024: ['🏙️', '🛍️'],
  v025: ['🏠', '📮'],
  v026: ['📚', '🔍'],
  v027: ['🌬️', '🥤'],
  v028: ['🎲', '🎸'],
  v029: ['🎬', '✨'],
  v030: ['🎤', '🎶'],
  v031: ['📍', '🏝️'],
  v032: ['🧲', '🎁'],
  v033: ['🏨', '🔑'],
  v034: ['🛫', '⏳'],
  v035: ['🛣️', '🎒'],
  v036: ['📚', '😵'],
  v037: ['1️⃣', '📌'],
  v038: ['🤝', '💻'],
  v039: ['🕰️', '🏡'],
  v040: ['💻', '📱'],
  v041: ['🍝', '😋'],
  v042: ['🧀', '🥨'],
  v043: ['🌶️', '🍲'],
  v044: ['🪴', '💡'],
  v045: ['🥡', '🛍️'],
  v046: ['🏷️', '🪙'],
  v047: ['👨‍🍳', '🍽️'],
  v048: ['🥗', '🥣'],
  v049: ['🧊', '☕'],
  v050: ['🥐', '🤤'],
  v051: ['🏃', '⚡'],
  v052: ['🧘', '💪'],
  v053: ['🌿', '😌'],
  v054: ['🥑', '🐟'],
  v055: ['💧', '🥤'],
  v056: ['🤸', '🙆'],
  v057: ['📈', '🔋'],
  v058: ['📆', '🔥'],
  v059: ['🥵', '🪑'],
  v060: ['😴', '🩹'],
  v061: ['🏷️', '🎉'],
  v062: ['🧾', '💳'],
  v063: ['📱', '👍'],
  v064: ['⚠️', '💻'],
  v065: ['📦', '📲'],
  v066: ['🔑', '📱'],
  v067: ['⭐', '💬'],
  v068: ['🛒', '💸'],
  v069: ['🚫', '👟'],
  v070: ['🚚', '🚪'],
  v071: ['🙌', '😄'],
  v072: ['😊', '☁️'],
  v073: ['🛡️', '🤝'],
  v074: ['🎵', '🔗'],
  v075: ['📣', '💛'],
  v076: ['😂', '🎭'],
  v077: ['💬', '📲'],
  v078: ['🌟', '🧭'],
  v079: ['🎁', '🍰'],
  v080: ['🚪', '🫖'],
  v081: ['🌧️', '☔'],
  v082: ['💡', '🧩'],
  v083: ['🙇', '💐'],
  v084: ['📅', '🔄'],
  v085: ['🔀', '🛤️'],
  v086: ['🚧', '🙏'],
  v087: ['🪫', '⛽'],
  v088: ['🔎', '👛'],
  v089: ['🗣️', '⚖️'],
  v090: ['🌈', '🎉'],
  v091: ['🎊', '🤩'],
  v092: ['😞', '🌧️'],
  v093: ['📻', '🎞️'],
  v094: ['🌄', '😲'],
  v095: ['🚗', '😤'],
  v096: ['😮‍💨', '🍀'],
  v097: ['🎨', '🖼️'],
  v098: ['🏛️', '👏'],
  v099: ['😳', '🙈'],
  v100: ['💌', '🫶']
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
  ['#3b82f6', '#1e40af']
];

vocab.forEach((item, idx) => {
  const [c1, c2] = PALETTES[(idx * 3 + item.word.length) % PALETTES.length];
  const [emojiMain, emojiSub] = WORD_VISUALS[item.id] || ['✨', '📘'];
  const keyword = escapeXml(item.image_keyword || item.opic_topic);
  const topic = escapeXml(item.opic_topic);
  const level = escapeXml(item.level || 'IM');
  const cx1 = 360 + ((idx * 17) % 80);
  const cy1 = 20 + ((idx * 13) % 45);
  const cx2 = 40 + ((idx * 23) % 70);
  const cy2 = 100 + ((idx * 11) % 35);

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

console.log(`Regenerated ${vocab.length} unique SVG images in ${outDir}`);
