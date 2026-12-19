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

function getTheme(topic = '') {
  if (topic.includes('집')) {
    return {
      c1: '#f97316',
      c2: '#ea580c',
      accent: '#ffedd5',
      icon: `
        <path d="M180 124 L240 78 L300 124 V174 H180 Z" fill="rgba(255,255,255,0.22)" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
        <rect x="225" y="138" width="30" height="36" rx="4" fill="#fff" opacity="0.9"/>
        <circle cx="330" cy="90" r="14" fill="rgba(255,255,255,0.28)"/>
      `
    };
  }
  if (topic.includes('여가')) {
    return {
      c1: '#10b981',
      c2: '#0f766e',
      accent: '#d1fae5',
      icon: `
        <circle cx="240" cy="126" r="46" fill="rgba(255,255,255,0.18)" stroke="#fff" stroke-width="3.5"/>
        <polygon points="228,104 266,126 228,148" fill="#fff" opacity="0.92"/>
        <circle cx="170" cy="96" r="10" fill="rgba(255,255,255,0.25)"/>
        <circle cx="314" cy="150" r="14" fill="rgba(255,255,255,0.2)"/>
      `
    };
  }
  if (topic.includes('여행')) {
    return {
      c1: '#0ea5e9',
      c2: '#1d4ed8',
      accent: '#dbeafe',
      icon: `
        <path d="M150 168 L215 104 L255 144 L295 112 L345 168 Z" fill="rgba(255,255,255,0.24)" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/>
        <circle cx="315" cy="88" r="18" fill="#fde047" opacity="0.9"/>
        <path d="M170 96 Q205 76 240 96" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="6 5"/>
      `
    };
  }
  if (topic.includes('직장')) {
    return {
      c1: '#6366f1',
      c2: '#4338ca',
      accent: '#e0e7ff',
      icon: `
        <rect x="176" y="88" width="128" height="82" rx="10" fill="rgba(255,255,255,0.2)" stroke="#fff" stroke-width="3.5"/>
        <line x1="160" y1="176" x2="320" y2="176" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
        <rect x="200" y="108" width="80" height="10" rx="5" fill="#fff" opacity="0.85"/>
        <rect x="200" y="128" width="56" height="10" rx="5" fill="#fff" opacity="0.6"/>
      `
    };
  }
  if (topic.includes('음식')) {
    return {
      c1: '#f59e0b',
      c2: '#d97706',
      accent: '#fef3c7',
      icon: `
        <path d="M196 116 H276 V148 C276 168 258 178 236 178 C214 178 196 168 196 148 Z" fill="rgba(255,255,255,0.24)" stroke="#fff" stroke-width="3.5"/>
        <path d="M276 122 H292 C300 122 300 148 292 148 H276" fill="none" stroke="#fff" stroke-width="3.5"/>
        <path d="M220 98 Q224 86 220 76 M240 96 Q244 84 240 74 M260 98 Q264 86 260 76" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      `
    };
  }
  if (topic.includes('운동')) {
    return {
      c1: '#22c55e',
      c2: '#15803d',
      accent: '#dcfce7',
      icon: `
        <path d="M240 168 C240 168 184 134 184 104 C184 88 198 78 212 78 C224 78 234 86 240 96 C246 86 256 78 268 78 C282 78 296 88 296 104 C296 134 240 168 240 168 Z" fill="rgba(255,255,255,0.24)" stroke="#fff" stroke-width="3.5"/>
        <polyline points="204,122 224,122 232,106 244,136 254,116 276,116" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      `
    };
  }
  if (topic.includes('쇼핑')) {
    return {
      c1: '#ec4899',
      c2: '#be185d',
      accent: '#fce7f3',
      icon: `
        <rect x="192" y="102" width="96" height="76" rx="10" fill="rgba(255,255,255,0.22)" stroke="#fff" stroke-width="3.5"/>
        <path d="M216 102 V92 C216 78 264 78 264 92 V102" fill="none" stroke="#fff" stroke-width="3.5"/>
        <circle cx="240" cy="140" r="14" fill="#fff" opacity="0.88"/>
      `
    };
  }
  if (topic.includes('사람')) {
    return {
      c1: '#8b5cf6',
      c2: '#6d28d9',
      accent: '#ede9fe',
      icon: `
        <circle cx="216" cy="108" r="18" fill="rgba(255,255,255,0.26)" stroke="#fff" stroke-width="3"/>
        <path d="M184 166 C184 144 248 144 248 166" fill="rgba(255,255,255,0.2)" stroke="#fff" stroke-width="3"/>
        <circle cx="268" cy="112" r="16" fill="rgba(255,255,255,0.22)" stroke="#fff" stroke-width="3"/>
        <path d="M240 166 C240 146 296 146 296 166" fill="rgba(255,255,255,0.16)" stroke="#fff" stroke-width="3"/>
      `
    };
  }
  if (topic.includes('돌발')) {
    return {
      c1: '#ef4444',
      c2: '#b91c1c',
      accent: '#fee2e2',
      icon: `
        <polygon points="240,78 296,168 184,168" fill="rgba(255,255,255,0.22)" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/>
        <line x1="240" y1="108" x2="240" y2="138" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
        <circle cx="240" cy="153" r="4" fill="#fff"/>
      `
    };
  }
  return {
    c1: '#06b6d4',
    c2: '#0e7490',
    accent: '#cffafe',
    icon: `
      <circle cx="240" cy="126" r="42" fill="rgba(255,255,255,0.2)" stroke="#fff" stroke-width="3.5"/>
      <circle cx="225" cy="116" r="4.5" fill="#fff"/>
      <circle cx="255" cy="116" r="4.5" fill="#fff"/>
      <path d="M222 136 Q240 152 258 136" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>
    `
  };
}

for (const item of vocab) {
  const theme = getTheme(item.opic_topic);
  const keyword = escapeXml(item.image_keyword || item.opic_topic);
  const topic = escapeXml(item.opic_topic);
  const level = escapeXml(item.level || 'IM');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.c1}" />
      <stop offset="100%" stop-color="${theme.c2}" />
    </linearGradient>
  </defs>
  <rect width="480" height="240" rx="18" fill="url(#g)" />
  <circle cx="420" cy="40" r="70" fill="rgba(255,255,255,0.08)" />
  <circle cx="50" cy="210" r="60" fill="rgba(255,255,255,0.08)" />
  ${theme.icon}
  <rect x="18" y="16" width="96" height="26" rx="13" fill="rgba(15,23,42,0.28)" />
  <text x="66" y="33" font-family="system-ui, sans-serif" font-size="12" font-weight="700" text-anchor="middle" fill="#ffffff">${topic}</text>
  <rect x="408" y="16" width="54" height="26" rx="13" fill="rgba(255,255,255,0.24)" />
  <text x="435" y="33" font-family="system-ui, sans-serif" font-size="12" font-weight="800" text-anchor="middle" fill="#ffffff">${level}</text>
  <rect x="18" y="190" width="444" height="34" rx="10" fill="rgba(15,23,42,0.32)" />
  <text x="240" y="211" font-family="system-ui, sans-serif" font-size="13" font-weight="600" text-anchor="middle" fill="${theme.accent}">${keyword}</text>
</svg>
`;

  fs.writeFileSync(path.join(outDir, `${item.id}.svg`), svg, 'utf8');
}

console.log(`Generated ${vocab.length} SVG images in ${outDir}`);
