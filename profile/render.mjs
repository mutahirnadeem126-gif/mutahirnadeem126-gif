import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import {
  siCplusplus,
  siCss,
  siDocker,
  siGit,
  siGithub,
  siHtml5,
  siInstagram,
  siJavascript,
  siJson,
  siLinux,
  siMake,
  siN8n,
  siNodedotjs,
  siPython
} from 'simple-icons';

const profileDir = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(profileDir, '..');
const config = JSON.parse(await readFile(resolve(profileDir, 'config.json'), 'utf8'));
const outputDir = resolve(profileDir, 'cards');
const fontPath = resolve(rootDir, 'node_modules', '@fontsource', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-400-normal.woff2');
const fontBytes = await readFile(fontPath);
const duration = 12;

const stackIcons = {
  Python: siPython,
  'C++': siCplusplus,
  'n8n': siN8n,
  'Make.com': siMake,
  'Node.js': siNodedotjs,
  JavaScript: siJavascript,
  Git: siGit,
  GitHub: siGithub,
  Linux: siLinux,
  Docker: siDocker,
  HTML: siHtml5,
  CSS: siCss
};

const linkIcons = {
  GitHub: siGithub,
  Instagram: siInstagram
};

const projectLanguageColors = {
  'C++': '#F34B7D',
  Python: '#3572A5',
  JavaScript: '#F1E05A'
};

const sample = config.sampleData;

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function formatNumber(value) {
  return new Intl.NumberFormat('en').format(value);
}

function dateLabel(date) {
  if (!date) return '—';
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });
}

function datedRange(start, end) {
  if (!start || !end) return 'No active streak';
  return start === end ? dateLabel(start) : `${dateLabel(start)} – ${dateLabel(end)}`;
}

function deterministic(index, seed = 126) {
  let value = (index + seed) | 0;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return (value ^ (value >>> 16)) >>> 0;
}

function animationDelay(index, count, spread = 1.6) {
  const delay = count <= 1 ? 0 : (index / (count - 1)) * spread;
  return `animation-delay:${delay.toFixed(3)}s`;
}

function text(value, x, y, options = {}) {
  const {
    size = 14,
    fill = 'text',
    weight = 400,
    anchor = 'start',
    className = '',
    index = 0,
    count = 1,
    delaySpread = 1.2
  } = options;
  const classes = ['pop', className].filter(Boolean).join(' ');
  const style = animationDelay(index, count, delaySpread);
  return `<text class="${classes}" style="${style}" x="${x}" y="${y}" fill="var(--${fill})" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${escapeXml(value)}</text>`;
}

function rect(x, y, width, height, fill, options = {}) {
  const { rx = 2, stroke, className = '', style = '' } = options;
  const strokeAttrs = stroke ? ` stroke="${stroke}" stroke-width="1"` : '';
  return `<rect class="${className}" x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${fill}"${strokeAttrs}${style ? ` style="${style}"` : ''}/>`;
}

function logo(icon, x, y, size, fallbackColor) {
  if (icon?.path) {
    return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path fill="#${icon.hex}" d="${icon.path}"/></svg>`;
  }
  const color = fallbackColor;
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="1"/><path d="M7 8h10M7 12h6M7 16h10"/></svg>`;
}

function background(theme, width, height) {
  const color = config.colors[theme];
  return `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" fill="${color.card}" stroke="${color.border}" stroke-width="2"/>`;
}

const sharedStyle = `
  @font-face{font-family:JetBrainsMono;src:url(data:font/woff2;base64,%%FONT%%) format('woff2');font-style:normal;font-weight:100 900}
  text{font-family:JetBrainsMono,monospace;letter-spacing:-.25px}
  .pop{opacity:1;transform-box:fill-box;transform-origin:center;animation:reveal ${duration}s steps(1,end) infinite both}
  .flip{opacity:1;transform-box:fill-box;transform-origin:center;animation:flip ${duration}s steps(1,end) infinite both}
  .drop{opacity:1;transform-box:fill-box;transform-origin:center;animation:drop ${duration}s steps(1,end) infinite both}
  .sweep{opacity:0;animation:sweep ${duration}s ease-in-out infinite}
  .branch{stroke-dasharray:240;stroke-dashoffset:0;animation:branch ${duration}s ease-in-out infinite}
  .streak-mark{opacity:0;animation:mark ${duration}s steps(1,end) infinite both}
  @keyframes reveal{0%{opacity:0;transform:scale(.45)}12%{opacity:1;transform:scale(1)}85%{opacity:1;transform:scale(1)}92%{opacity:0;transform:scale(.45)}100%{opacity:1;transform:scale(1)}}
  @keyframes flip{0%{opacity:0;transform:rotateY(90deg)}12%{opacity:1;transform:rotateY(0)}85%{opacity:1;transform:rotateY(0)}92%{opacity:0;transform:rotateY(90deg)}100%{opacity:1;transform:rotateY(0)}}
  @keyframes drop{0%{opacity:0;transform:translateY(-70px) scale(.72)}12%{opacity:1;transform:translateY(0) scale(1)}85%{opacity:1;transform:translateY(0) scale(1)}92%{opacity:0;transform:translateY(-40px) scale(.72)}100%{opacity:1;transform:translateY(0) scale(1)}}
  @keyframes sweep{0%,74%{transform:translateX(-700px);opacity:0}77%{opacity:.7}84%{transform:translateX(700px);opacity:0}100%{transform:translateX(700px);opacity:0}}
  @keyframes branch{0%{stroke-dashoffset:240}18%{stroke-dashoffset:0}85%{stroke-dashoffset:0}92%{stroke-dashoffset:240}100%{stroke-dashoffset:0}}
  @keyframes mark{0%{opacity:0}12%{opacity:.68}85%{opacity:.68}92%{opacity:0}100%{opacity:.68}}
  @media(prefers-reduced-motion:reduce){.pop,.flip,.drop,.branch,.streak-mark{animation:none!important;opacity:1!important;transform:none!important;stroke-dashoffset:0!important}.sweep{display:none!important}}
`;

async function createSvg(theme, width, height, title, body, extraDefs = '') {
  const strings = [...body.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)]
    .map((match) => match[1]
      .replaceAll('&amp;', '&')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&apos;', "'"));
  const chars = [...new Set(`${title}${strings.join('')}`)].join('');
  const subset = await subsetFont(fontBytes, chars, { targetFormat: 'woff2' });
  const style = sharedStyle.replace('%%FONT%%', subset.toString('base64'));
  const colors = config.colors[theme];
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="card-title"><title id="card-title">${escapeXml(title)}</title><defs>${extraDefs}<style>${style}</style></defs><style>:root{--card:${colors.card};--border:${colors.border};--text:${colors.text};--secondary:${colors.secondary};--accent:${colors.squares[3]}</style>${background(theme, width, height)}${body}</svg>`
  );
}

function pixelGlyph(char) {
  const glyphs = {
    M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
    I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001']
  };
  return glyphs[char] ?? Array(7).fill('00000');
}

async function makeFaceGrid() {
  const inputPath = resolve(rootDir, config.photo);
  const image = sharp(inputPath);
  const metadata = await image.metadata();
  if (!metadata.width || !metadata.height) throw new Error(`Could not read portrait dimensions from ${inputPath}.`);
  const cropSize = Math.min(metadata.width, metadata.height, Math.round(metadata.height * 0.63));
  const left = Math.floor((metadata.width - cropSize) / 2);
  const top = 0;
  const { data } = await sharp(inputPath)
    .extract({ left, top, width: cropSize, height: cropSize })
    .normalize({ lower: 1, upper: 99 })
    .linear(1.12, -8)
    .sharpen({ sigma: 0.8, m1: 0.7, m2: 1.2 })
    .resize(40, 40, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const tones = Array(40 * 40).fill(null);
  for (let index = 0; index < 40 * 40; index += 1) {
    const offset = index * 4;
    const [red, green, blue, alpha] = data.subarray(offset, offset + 4);
    const isBackground = red > 100 && red > green * 1.65 && red > blue * 1.65 && green < 95;
    if (alpha < 20 || isBackground) continue;
    const luminance = (red * 0.2126 + green * 0.7152 + blue * 0.0722) / 255;
    const normalized = Math.max(0, Math.min(1, (luminance - 0.025) / 0.95));
    const contrasted = Math.max(0, Math.min(1, (normalized - 0.5) * 1.18 + 0.5));
    tones[index] = 1 - contrasted;
  }

  const cells = Array(40 * 40).fill(-1);
  const addError = (col, row, error) => {
    if (col < 0 || col >= 40 || row >= 40) return;
    const index = row * 40 + col;
    if (tones[index] !== null) tones[index] = Math.max(0, Math.min(1, tones[index] + error));
  };
  for (let row = 0; row < 40; row += 1) {
    const direction = row % 2 === 0 ? 1 : -1;
    for (let step = 0; step < 40; step += 1) {
      const col = direction === 1 ? step : 39 - step;
      const index = row * 40 + col;
      if (tones[index] === null) continue;
      const tone = tones[index];
      const level = Math.round(tone * 6);
      cells[index] = level;
      const error = (tone - level / 6) * 0.82;
      addError(col + direction, row, error * 7 / 16);
      addError(col - direction, row + 1, error * 3 / 16);
      addError(col, row + 1, error * 5 / 16);
      addError(col + direction, row + 1, error / 16);
    }
  }
  return cells;
}

async function headerCard(theme, face) {
  const width = 1280;
  const height = 420;
  const colors = config.colors[theme];
  const pieces = [];
  const randomSquares = [];
  const randomCols = 52;
  const randomRows = 14;
  for (let row = 0; row < randomRows; row += 1) {
    for (let col = 0; col < randomCols; col += 1) {
      const index = row * randomCols + col;
      const seed = deterministic(index, 71);
      if (seed % 100 > 54) continue;
      const x = 550 + col * 12.2;
      const y = 55 + row * 13.2;
      const color = colors.squares[(seed >>> 9) % colors.squares.length];
      randomSquares.push(`<rect class="pop" style="${animationDelay(index, randomCols * randomRows, 1.1)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="7.5" height="7.5" rx="1.6" fill="${color}" opacity=".72"/>`);
    }
  }
  pieces.push(...randomSquares);

  const facePalette = colors.face;
  const faceCells = [];
  const cellSize = 7.8;
  const gap = 1.6;
  for (let row = 0; row < 40; row += 1) {
    for (let col = 0; col < 40; col += 1) {
      const shade = face[row * 40 + col];
      const index = row * 40 + col;
      const x = 40 + col * (cellSize + gap);
      const y = 20 + row * (cellSize + gap);
      const color = shade === -1 ? colors.squares[0] : facePalette[shade];
      faceCells.push(`<rect class="pop" style="${animationDelay(index, 1600, 1.8)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cellSize}" height="${cellSize}" rx="2.2" fill="${color}"/>`);
    }
  }
  if (faceCells.length !== 40 * 40) throw new Error('Portrait grid must contain exactly 1,600 visible cells.');
  pieces.push(...faceCells);

  const name = config.name.toUpperCase();
  const glyphCells = [];
  const glyphBits = [];
  const pixel = 10.4;
  const pitch = 13;
  const startX = 570;
  const startY = 136;
  let columnOffset = 0;
  for (const char of name) {
    const glyph = pixelGlyph(char);
    for (let row = 0; row < glyph.length; row += 1) {
      for (let col = 0; col < glyph[row].length; col += 1) {
        if (glyph[row][col] !== '1') continue;
        const x = startX + (columnOffset + col) * pitch;
        const y = startY + row * pitch;
        glyphBits.push(`<rect x="${x}" y="${y}" width="${pixel}" height="${pixel}" rx="1.8" fill="#ffffff"/>`);
        glyphCells.push({ x, y, col: columnOffset + col, row, order: 0 });
      }
    }
    columnOffset += 6;
  }
  glyphCells.sort((a, b) => a.col - b.col || a.row - b.row);
  glyphCells.forEach((cell, index) => {
    pieces.push(`<rect class="pop" style="${animationDelay(index, glyphCells.length, 1.6)}" x="${cell.x}" y="${cell.y}" width="${pixel}" height="${pixel}" rx="1.8" fill="${colors.text}"/>`);
  });
  const matrixWidth = columnOffset * pitch - pitch;
  const matrixHeight = 7 * pitch - (pitch - pixel);
  const defs = `<linearGradient id="name-glow"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".48" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset=".54" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="name-mask" maskUnits="userSpaceOnUse" x="${startX}" y="${startY}" width="${matrixWidth}" height="${matrixHeight}">${glyphBits.join('')}</mask>`;

  pieces.push(`<rect class="sweep" x="${startX}" y="${startY}" width="${matrixWidth}" height="${matrixHeight}" fill="url(#name-glow)" mask="url(#name-mask)"/>`);

  pieces.push(text('BACKEND / AI AUTOMATION', 570, 92, { size: 12, fill: 'secondary', weight: 400 }));
  const roleWords = config.role.split(' ');
  const roleLines = [];
  let line = '';
  for (const word of roleWords) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > 73 && line) {
      roleLines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) roleLines.push(line);
  roleLines.forEach((value, index) => {
    pieces.push(text(value, 570, 285 + index * 22, { size: 13, fill: 'text', index, count: roleLines.length }));
  });
  pieces.push(text(`LOCATION / ${config.location}`, 570, 356, { size: 12, fill: 'secondary' }));
  pieces.push(text(`@${config.username}`, 570, 386, { size: 11, fill: 'secondary' }));

  const svg = await createSvg(theme, width, height, `${config.name} — ${config.role} in ${config.location}`, pieces.join(''), defs);
  await writeCard(`header.${theme}.svg`, svg);
}

async function aboutCard(theme) {
  const width = 1280;
  const height = 300;
  const items = config.about.map((item) => ({
    ...item,
    hash: createHash('sha1').update(item.message).digest('hex').slice(0, 7)
  }));
  const pieces = [
    text('RECENT ACTIVITY', 42, 48, { size: 17, weight: 600 }),
    text('git log --graph --oneline', 42, 73, { size: 11, fill: 'secondary' }),
    `<path class="branch" d="M61 103V266" fill="none" stroke="var(--accent)" stroke-width="3"/>`
  ];
  items.forEach((item, index) => {
    const y = 122 + index * 46;
    pieces.push(`<rect class="pop" style="${animationDelay(index, items.length)}" x="55" y="${y - 6}" width="13" height="13" rx="2" fill="var(--accent)"/>`);
    pieces.push(text(item.hash, 92, y + 5, { size: 12, fill: 'secondary', index, count: items.length }));
    pieces.push(text(item.message, 180, y + 5, { size: 13, index, count: items.length }));
    pieces.push(text(item.date, 1040, y + 5, { size: 11, fill: 'secondary', index, count: items.length }));
    if (index === 0) pieces.push(text('(HEAD -> main)', 1140, y + 5, { size: 10, fill: 'secondary', index, count: items.length }));
  });
  const svg = await createSvg(theme, width, height, 'Recent activity and git log', pieces.join(''));
  await writeCard(`about.${theme}.svg`, svg);
}

async function stackCard(theme) {
  const width = 1280;
  const height = 390;
  const tileSize = 134;
  const gapX = 19;
  const gapY = 18;
  const startX = 33;
  const startY = 77;
  const pieces = [text('TOOLS I BUILD WITH', 42, 45, { size: 16, weight: 600 })];
  config.stack.forEach((label, index) => {
    const row = Math.floor(index / 8);
    const col = index % 8;
    const x = startX + col * (tileSize + gapX);
    const y = startY + row * (tileSize + gapY);
    const icon = stackIcons[label];
    pieces.push(`<g class="flip" style="${animationDelay(index, config.stack.length, 1.8)}"><rect x="${x}" y="${y}" width="${tileSize}" height="${tileSize}" rx="4" fill="var(--card)" stroke="var(--border)" stroke-width="1.5"/>`);
    pieces.push(logo(icon, x + (tileSize - 30) / 2, y + 31, 30, 'var(--accent)'));
    pieces.push(text(label, x + tileSize / 2, y + 94, { size: 12, anchor: 'middle', weight: 500, index, count: config.stack.length }));
    const indexLabel = String(index + 1).padStart(2, '0');
    pieces.push(text(indexLabel, x + tileSize / 2, y + 116, { size: 9, fill: 'secondary', anchor: 'middle' }));
    pieces.push('</g>');
  });
  const svg = await createSvg(theme, width, height, 'Languages, tools, and technologies', pieces.join(''));
  await writeCard(`stack.${theme}.svg`, svg);
}

async function readGitHubData() {
  try {
    const raw = await readFile(resolve(profileDir, 'data', 'github.json'), 'utf8');
    return { data: JSON.parse(raw), sample: false };
  } catch (error) {
    if (error.code === 'ENOENT') return { data: null, sample: true };
    throw error;
  }
}

function sampleCalendar() {
  const today = new Date();
  const first = new Date(today);
  first.setUTCDate(first.getUTCDate() - 364);
  const firstSunday = new Date(first);
  firstSunday.setUTCDate(firstSunday.getUTCDate() - firstSunday.getUTCDay());
  const days = [];
  for (let i = 0; i < 371; i += 1) {
    const date = new Date(firstSunday);
    date.setUTCDate(firstSunday.getUTCDate() + i);
    const dateString = date.toISOString().slice(0, 10);
    let contributionCount = deterministic(i, 529) % 12 < 5 ? (deterministic(i, 781) % 7) + 1 : 0;
    if (i >= 200 && i < 209) contributionCount = (i % 5) + 1;
    const lastActualIndex = Math.floor((today.getTime() - firstSunday.getTime()) / 86400000);
    if (i > lastActualIndex) contributionCount = 0;
    if (i <= lastActualIndex && i > lastActualIndex - 5) contributionCount = (i % 4) + 1;
    days.push({
      date: dateString,
      contributionCount,
      weekday: date.getUTCDay()
    });
  }

  const weeks = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push({ contributionDays: days.slice(i, i + 7) });
  }
  return {
    total: days.reduce((sum, day) => sum + day.contributionCount, 0),
    weeks,
    days
  };
}

function streakInfo(days) {
  const today = new Date().toISOString().slice(0, 10);
  const actualDays = days.filter((day) => day.date <= today);
  let longest = [];
  let run = [];
  actualDays.forEach((day) => {
    if (day.contributionCount > 0) {
      run.push(day);
      if (run.length > longest.length) longest = [...run];
    } else {
      run = [];
    }
  });

  let index = actualDays.length - 1;
  if (actualDays[index]?.date === today && actualDays[index]?.contributionCount === 0) index -= 1;
  let current = 0;
  while (index >= 0 && actualDays[index].contributionCount > 0) {
    current += 1;
    index -= 1;
  }
  const currentEnd = current ? actualDays[index + current] : null;
  const currentStart = current ? actualDays[index + 1] : null;
  return {
    current: { days: current, start: currentStart?.date ?? null, end: currentEnd?.date ?? null },
    longest: {
      days: longest.length,
      start: longest[0]?.date ?? null,
      end: longest.at(-1)?.date ?? null,
      dates: longest.map((day) => day.date)
    },
    longestDates: new Set(longest.map((day) => day.date))
  };
}

function sampleBadge(x, y) {
  return [
    rect(x, y - 12, 86, 20, 'var(--border)', { rx: 2 }),
    text('Sample data', x + 7, y + 2, { size: 8, fill: 'secondary' })
  ].join('');
}

async function statsCard(theme, data, isSample) {
  const width = 630;
  const height = 350;
  const stats = data?.stats ?? sample.stats;
  const entries = [
    ['COMMITS', stats.commits],
    ['PULL REQUESTS', stats.pullRequests],
    ['ISSUES', stats.issues],
    ['STARS', stats.stars],
    ['REPOS', stats.repositories]
  ];
  const max = Math.max(1, ...entries.map(([, value]) => value));
  const pieces = [
    text('GITHUB STATS', 28, 43, { size: 15, weight: 600 }),
    isSample ? sampleBadge(515, 38) : ''
  ];
  entries.forEach(([label, count], index) => {
    const center = 66 + index * 124;
    const blocks = Math.max(1, Math.round((Math.log(count + 1) / Math.log(max + 1)) * 8));
    pieces.push(text(formatNumber(count), center, 96, { size: 18, anchor: 'middle', weight: 600, index, count: entries.length }));
    for (let block = 0; block < blocks; block += 1) {
      const x = center - 13;
      const y = 282 - block * 21;
      const shade = Math.min(4, Math.floor((block / Math.max(1, blocks - 1)) * 4));
      pieces.push(`<rect class="drop" style="${animationDelay(index * 9 + block, entries.length * 9, 1.4)}" x="${x}" y="${y}" width="26" height="17" rx="2" fill="${config.colors[theme].squares[shade]}"/>`);
    }
    const labelParts = label.split(' ');
    if (labelParts.length > 1) {
      pieces.push(text(labelParts[0], center, 310, { size: 9, fill: 'secondary', anchor: 'middle' }));
      pieces.push(text(labelParts.slice(1).join(' '), center, 325, { size: 9, fill: 'secondary', anchor: 'middle' }));
    } else {
      pieces.push(text(label, center, 318, { size: 9, fill: 'secondary', anchor: 'middle' }));
    }
  });
  const svg = await createSvg(theme, width, height, 'GitHub activity statistics', pieces.join(''));
  await writeCard(`stats.${theme}.svg`, svg);
}

function languageDistribution(sourceLanguages) {
  const listed = sourceLanguages.slice(0, 5).map((language) => ({
    name: language.name,
    percentage: Math.max(0, language.percentage)
  }));
  const rest = sourceLanguages.slice(5).reduce((sum, language) => sum + Math.max(0, language.percentage), 0);
  if (rest > 0) listed.push({ name: 'Other', percentage: rest });
  const total = listed.reduce((sum, language) => sum + language.percentage, 0);
  if (!total) return [];

  const fractional = listed.map((language) => {
    const exact = (language.percentage / total) * 100;
    return { ...language, units: Math.floor(exact), fraction: exact - Math.floor(exact) };
  });
  let remaining = 100 - fractional.reduce((sum, language) => sum + language.units, 0);
  [...fractional]
    .sort((a, b) => b.fraction - a.fraction)
    .slice(0, remaining)
    .forEach((language) => { language.units += 1; remaining -= 1; });
  return fractional.map(({ name, units }) => ({ name, units }));
}

async function languagesCard(theme, data, isSample) {
  const width = 630;
  const height = 350;
  const realLanguages = data?.languages?.length ? data.languages : sample.languages;
  const sampleLabel = isSample || !data?.languages?.length;
  const distribution = languageDistribution(realLanguages);
  const squares = [];
  distribution.forEach((language, index) => {
    for (let count = 0; count < language.units; count += 1) squares.push(index);
  });
  const colors = config.colors[theme].squares;
  const pieces = [
    text('LANGUAGE MIX', 28, 43, { size: 15, weight: 600 }),
    sampleLabel ? sampleBadge(515, 38) : ''
  ];
  squares.forEach((languageIndex, index) => {
    const x = 34 + (index % 10) * 20;
    const y = 91 + Math.floor(index / 10) * 20;
    const intensity = Math.min(colors.length - 1, 1 + (languageIndex % (colors.length - 1)));
    pieces.push(`<rect class="pop" style="${animationDelay(index, 100, 1.8)}" x="${x}" y="${y}" width="16" height="16" rx="2" fill="${colors[intensity]}"/>`);
  });
  distribution.forEach((language, index) => {
    const color = colors[Math.min(colors.length - 1, 1 + (index % (colors.length - 1)))];
    const y = 112 + index * 37;
    pieces.push(rect(276, y - 12, 14, 14, color, { rx: 2 }));
    pieces.push(text(language.name.toUpperCase(), 302, y, { size: 10, fill: 'text' }));
    pieces.push(text(`${language.units}%`, 585, y, { size: 10, fill: 'secondary', anchor: 'end' }));
  });
  const svg = await createSvg(theme, width, height, 'Programming language percentages', pieces.join(''));
  await writeCard(`languages.${theme}.svg`, svg);
}

async function streakCard(theme, data, isSample, fallbackCalendar) {
  const width = 1280;
  const height = 240;
  const weeks = data?.contributions?.weeks ?? fallbackCalendar.weeks;
  const days = weeks.flatMap((week) => week.contributionDays);
  const streaks = data?.streaks ?? streakInfo(days);
  const longestDates = new Set(streaks.longest.dates ?? []);
  const weekColumns = weeks.slice(-53);
  const maxCount = Math.max(1, ...days.map((day) => day.contributionCount));
  const pieces = [
    text('CONTRIBUTION YEAR', 38, 42, { size: 15, weight: 600 }),
    isSample ? sampleBadge(1165, 37) : ''
  ];
  const months = new Set();
  const marks = [];
  weekColumns.forEach((week, col) => {
    const contributionDays = week.contributionDays;
    contributionDays.forEach((day, rowIndex) => {
      const weekday = day.weekday ?? rowIndex;
      if (weekday < 0 || weekday > 6) return;
      const x = 39 + col * 14;
      const y = 87 + weekday * 14;
      const date = day.date;
      if (date && !months.has(date.slice(0, 7))) {
        months.add(date.slice(0, 7));
        const month = new Date(`${date}T00:00:00Z`).toLocaleDateString('en', { month: 'short', timeZone: 'UTC' }).toUpperCase();
        pieces.push(text(month, x, 75, { size: 8, fill: 'secondary' }));
      }
      const count = day.contributionCount ?? 0;
      const level = count === 0 ? 0 : Math.min(4, Math.ceil((count / maxCount) * 4));
      const cellIndex = col * 7 + weekday;
      pieces.push(`<rect class="pop" style="${animationDelay(cellIndex, 53 * 7, 1.8)}" x="${x}" y="${y}" width="10.5" height="10.5" rx="2" fill="${config.colors[theme].squares[level]}"/>`);
      if (longestDates.has(date)) {
        marks.push(`<rect class="streak-mark" style="${animationDelay(marks.length, Math.max(streaks.longest.days, 1), 2)}" x="${x}" y="${y}" width="10.5" height="10.5" rx="2" fill="var(--text)"/>`);
      }
    });
  });
  pieces.push(...marks);

  const statsX = 840;
  pieces.push(text('TOTAL CONTRIBUTIONS', statsX, 83, { size: 9, fill: 'secondary' }));
  pieces.push(text(formatNumber(data?.contributions?.total ?? fallbackCalendar.total), statsX, 110, { size: 20, weight: 600 }));
  pieces.push(text(`CURRENT STREAK  /  ${streaks.current.days} DAYS`, statsX, 145, { size: 10, fill: 'secondary' }));
  pieces.push(text(datedRange(streaks.current.start, streaks.current.end), statsX, 162, { size: 10 }));
  pieces.push(text(`LONGEST STREAK  /  ${streaks.longest.days} DAYS`, statsX, 192, { size: 10, fill: 'secondary' }));
  pieces.push(text(datedRange(streaks.longest.start, streaks.longest.end), statsX, 209, { size: 10 }));
  const svg = await createSvg(theme, width, height, 'GitHub contribution calendar and streaks', pieces.join(''));
  await writeCard(`streak.${theme}.svg`, svg);
}

async function projectsHeadingCard(theme) {
  const width = 1280;
  const height = 112;
  const pieces = [
    text('PROJECTS', 42, 48, { size: 18, weight: 600 }),
    text('SELECTED REPOSITORIES  /  BUILT TO LEARN BY SHIPPING', 42, 76, { size: 11, fill: 'secondary' })
  ];
  for (let index = 0; index < 18; index += 1) {
    const x = 880 + (index % 9) * 32;
    const y = 32 + Math.floor(index / 9) * 30;
    pieces.push(`<rect class="pop" style="${animationDelay(index, 18)}" x="${x}" y="${y}" width="20" height="20" rx="3" fill="${config.colors[theme].squares[(index % 4) + 1]}"/>`);
  }
  const svg = await createSvg(theme, width, height, 'Selected projects', pieces.join(''));
  await writeCard(`projects-heading.${theme}.svg`, svg);
}

async function projectCard(theme, project) {
  const width = 630;
  const height = 248;
  const languageColor = projectLanguageColors[project.language] ?? config.colors[theme].squares[3];
  const pieces = [
    text(project.name, 28, 45, { size: 17, weight: 600 }),
    text(project.description, 28, 83, { size: 12, fill: 'secondary' }),
    `<circle class="pop" cx="35" cy="122" r="5" fill="${languageColor}"/>`,
    text(project.language, 49, 126, { size: 10, fill: 'secondary' })
  ];
  let x = 28;
  const chipY = 171;
  project.tags.forEach((tag, index) => {
    const widthForTag = Math.max(60, tag.length * 7.4 + 19);
    pieces.push(rect(x, chipY - 14, widthForTag, 24, 'var(--border)', { rx: 2 }));
    pieces.push(text(tag.toUpperCase(), x + widthForTag / 2, chipY + 2, { size: 9, fill: 'secondary', anchor: 'middle', index, count: project.tags.length }));
    x += widthForTag + 10;
  });
  pieces.push(text('OPEN REPOSITORY  ↗', 28, 218, { size: 9, fill: 'secondary' }));
  const svg = await createSvg(theme, width, height, `${project.name}: ${project.description}`, pieces.join(''));
  await writeCard(`project-${slug(project.name)}.${theme}.svg`, svg);
}

async function linkCard(theme, link) {
  const width = 294;
  const height = 92;
  const icon = linkIcons[link.name];
  const pieces = [
    logo(icon, 28, 31, 28, config.colors[theme].squares[3]),
    text(link.name.toUpperCase(), 74, 54, { size: 12, weight: 500 })
  ];
  const svg = await createSvg(theme, width, height, `${link.name} contact link`, pieces.join(''));
  await writeCard(`link-${slug(link.name)}.${theme}.svg`, svg);
}

async function footerCard(theme) {
  const width = 1280;
  const height = 176;
  const pieces = [
    text('$ git push origin main', 42, 47, { size: 13, weight: 500 }),
    text('Everything up-to-date', 42, 145, {
      size: 12,
      fill: 'secondary',
      index: 46,
      count: 47,
      delaySpread: 2.1
    })
  ];
  const total = 46;
  for (let index = 0; index < total; index += 1) {
    const x = 42 + index * 26;
    const shade = Math.min(4, Math.floor((index / total) * 5));
    pieces.push(`<rect class="pop" style="${animationDelay(index, total, 1.7)}" x="${x}" y="82" width="18" height="18" rx="3" fill="${config.colors[theme].squares[shade]}"/>`);
  }
  const svg = await createSvg(theme, width, height, 'git push origin main — Everything up-to-date', pieces.join(''));
  await writeCard(`footer.${theme}.svg`, svg);
}

async function writeCard(filename, svg) {
  const outputPath = resolve(outputDir, filename);
  await writeFile(outputPath, svg);
}

function picture(fileName, alt, width = '100%') {
  return [
    '      <picture>',
    `        <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${fileName}.dark.svg">`,
    `        <img src="profile/cards/${fileName}.light.svg" alt="${escapeXml(alt)}" width="${width}">`,
    '      </picture>'
  ].join('\n');
}

function generateReadme() {
  const lines = [
    '<!-- Generated by profile/render.mjs. Edit profile/config.json instead. -->',
    '<p align="center">',
    picture('header', `${config.name} — ${config.role} from ${config.location}`),
    '</p>',
    '',
    '<p align="center">',
    picture('about', 'Recent learning and project activity'),
    '</p>',
    '',
    '<p align="center">',
    picture('stack', 'Technology stack'),
    '</p>',
    '',
    '<table>',
    '  <tr>',
    '    <td width="49%">',
    picture('stats', 'GitHub commits, pull requests, issues, stars, and repositories'),
    '    </td>',
    '    <td width="49%">',
    picture('languages', 'Most-used programming languages'),
    '    </td>',
    '  </tr>',
    '</table>',
    '',
    '<p align="center">',
    picture('streak', 'Yearly contribution calendar with current and longest streaks'),
    '</p>',
    '',
    '<p align="center">',
    picture('projects-heading', 'Selected projects'),
    '</p>',
    '',
    '<table>'
  ];
  for (let index = 0; index < config.projects.length; index += 2) {
    lines.push('  <tr>');
    for (const project of config.projects.slice(index, index + 2)) {
      const file = `project-${slug(project.name)}`;
      lines.push(`    <td width="49%">`);
      lines.push(`      <a href="${escapeXml(project.url)}">`);
      lines.push(picture(file, `${project.name} — ${project.description}`));
      lines.push('      </a>');
      lines.push('    </td>');
    }
    lines.push('  </tr>');
  }
  lines.push('</table>', '', '<table>', '  <tr>');
  for (const link of config.links) {
    lines.push('    <td width="23%">');
    lines.push(`      <a href="${escapeXml(link.url)}">`);
    lines.push(picture(`link-${slug(link.name)}`, `${link.name}${link.name === 'Email' ? ' Mutahir' : ' profile'}`));
    lines.push('      </a>');
    lines.push('    </td>');
  }
  lines.push(
    '  </tr>',
    '</table>',
    '',
    '<p align="center">',
    picture('footer', 'git push origin main — Everything up-to-date'),
    '</p>',
    ''
  );
  return `${lines.join('\n')}`;
}

async function main() {
  await mkdir(outputDir, { recursive: true });
  const face = await makeFaceGrid();
  const { data, sample: isSample } = await readGitHubData();
  const fallbackCalendar = sampleCalendar();
  const tasks = [];
  for (const theme of ['light', 'dark']) {
    tasks.push(headerCard(theme, face));
    tasks.push(aboutCard(theme));
    tasks.push(stackCard(theme));
    tasks.push(statsCard(theme, data, isSample));
    tasks.push(languagesCard(theme, data, isSample));
    tasks.push(streakCard(theme, data, isSample, fallbackCalendar));
    tasks.push(projectsHeadingCard(theme));
    tasks.push(footerCard(theme));
    for (const project of config.projects) tasks.push(projectCard(theme, project));
    for (const link of config.links) tasks.push(linkCard(theme, link));
  }
  await Promise.all(tasks);
  await writeFile(resolve(rootDir, 'README.md'), generateReadme());

  const files = await readdir(outputDir);
  const svgFiles = files.filter((file) => file.endsWith('.svg'));
  for (const file of svgFiles) {
    const source = await readFile(resolve(outputDir, file));
    const metadata = await sharp(source).metadata();
    if (!metadata.width || !metadata.height) throw new Error(`Invalid SVG output: ${file}`);
  }
  console.log(`Rendered and validated ${svgFiles.length} SVG cards in ${outputDir}.`);
}

await main();
