#!/usr/bin/env node
/**
 * Generates dark_mode.svg and light_mode.svg for thedarkich's GitHub profile.
 * Zero dependencies — runs on Node 18+ locally or via GitHub Actions.
 * When GITHUB_TOKEN is set, fetches live profile stats via GitHub GraphQL API.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const USERNAME = process.env.GITHUB_USERNAME || 'thedarkich';
const TOKEN = process.env.GITHUB_TOKEN || '';

// Authentic 8x8 Minecraft Creeper face mask:
// 0 = green pixel, 1 = dark eye/nose/mouth pixel
const CREEPER_8X8 = [
  '00000000',
  '01100110',
  '01100110',
  '00011000',
  '00111100',
  '00111100',
  '00100100',
  '00000000',
];

// Deterministic organic 16x16 pixel-shade pattern (0..3) modeled after Creeper texture
const SHADE_16X16 = [
  '1201231021302120',
  '2013102103210231',
  '0122301210123012',
  '3201023121031201',
  '1032130202310123',
  '2103201310203210',
  '0321012031021032',
  '1203123102130201',
  '2012301213022130',
  '0320120320110321',
  '1231032102301203',
  '3012210310232012',
  '1203102132010320',
  '0132021301223101',
  '2301310220310232',
  '1023123013021010',
];

const GREEN_GLYPHS = ['@@', '##', '%%', '++'];

const THEMES = {
  dark: {
    bg: '#161b22',
    border: '#30363d',
    artBg: '#0d1117',
    artBorder: '#21262d',
    text: '#c9d1d9',
    header: '#f0f6fc',
    key: '#ffa657',
    val: '#a5d6ff',
    dot: '#484f58',
    rule: '#30363d',
    add: '#3fb950',
    del: '#f85149',
    greens: ['#3fb950', '#2ea043', '#238636', '#196c2e'],
    topGreens: ['#56d364', '#3fb950', '#2ea043', '#26a641'],
    sideGreens: ['#1b5e2d', '#154b24', '#113c1d', '#0d3117'],
    cubeEdge: '#0d1117',
    voidCell: '#0b0f14',
    swatches: ['#30363d', '#f85149', '#3fb950', '#d29922', '#58a6ff', '#bc8cff', '#39c5cf', '#c9d1d9'],
  },
  light: {
    bg: '#f6f8fa',
    border: '#d0d7de',
    artBg: '#ffffff',
    artBorder: '#d8dee4',
    text: '#24292f',
    header: '#1f2328',
    key: '#953800',
    val: '#0a3069',
    dot: '#8c959f',
    rule: '#d0d7de',
    add: '#1a7f37',
    del: '#cf222e',
    greens: ['#2da44e', '#238636', '#3fb950', '#1a7f37'],
    topGreens: ['#56d364', '#4ac26b', '#3fb950', '#6fdd8b'],
    sideGreens: ['#166534', '#14532d', '#114224', '#0f361e'],
    cubeEdge: '#1f2328',
    voidCell: '#161b22',
    swatches: ['#24292f', '#cf222e', '#1a7f37', '#9a6700', '#0969da', '#8250df', '#1b7c83', '#6e7781'],
  },
};

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(n) {
  return Number(n).toLocaleString('en-US');
}

async function fetchGitHubStats() {
  // Verified baseline from github.com/thedarkich when running offline
  const fallback = {
    reposTotal: 5,
    reposPublic: 4,
    stars: 4,
    contributions: 282,
    followers: 0,
    live: false,
  };

  if (!TOKEN) return fallback;

  const query = `
    query($login: String!) {
      user(login: $login) {
        followers { totalCount }
        contributionsCollection {
          contributionCalendar { totalContributions }
        }
        repositories(ownerAffiliations: OWNER, first: 100) {
          totalCount
          nodes {
            isPrivate
            stargazerCount
          }
        }
        repositoriesContributedTo(first: 100, contributionTypes: [COMMIT, PULL_REQUEST]) {
          totalCount
        }
      }
    }
  `;

  try {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `bearer ${TOKEN}`,
        'Content-Type': 'application/json',
        'User-Agent': `${USERNAME}-profile-readme`,
      },
      body: JSON.stringify({ query, variables: { login: USERNAME } }),
    });
    if (!res.ok) return fallback;
    const json = await res.json();
    const user = json?.data?.user;
    if (!user) return fallback;

    const nodes = user.repositories?.nodes || [];
    const reposPublic = nodes.filter(r => !r.isPrivate).length;
    const stars = nodes.reduce((acc, r) => acc + (r.stargazerCount || 0), 0);

    return {
      reposTotal: user.repositories?.totalCount ?? fallback.reposTotal,
      reposPublic,
      stars,
      contributions:
        user.contributionsCollection?.contributionCalendar?.totalContributions ??
        fallback.contributions,
      followers: user.followers?.totalCount ?? fallback.followers,
      contributed: user.repositoriesContributedTo?.totalCount ?? null,
      live: true,
    };
  } catch {
    return fallback;
  }
}

function buildCreeperCube(theme) {
  // Exact 1:1 square 16x16 front face (15px per sub-voxel = 240x240)
  // plus oblique 3D top and right cube faces (6 depth steps of +9,-9 = 54px)
  const cell = 15;
  const frontSize = 16 * cell; // 240
  const fx = 46; // front-left x
  const fy = 148; // front-top y (top edge reaches 148 - 54 = 94; bottom reaches 388)
  const depthSteps = 6;
  const stepX = 9;
  const stepY = -9;

  const shapes = [];

  // 1. Top face (16 cols x 6 depth rows, oblique parallelograms)
  for (let d = depthSteps - 1; d >= 0; d--) {
    for (let c = 0; c < 16; c++) {
      const x0 = fx + c * cell + d * stepX;
      const y0 = fy + d * stepY;
      const x1 = x0 + cell;
      const y1 = y0;
      const x2 = x1 + stepX;
      const y2 = y1 + stepY;
      const x3 = x0 + stepX;
      const y3 = y0 + stepY;
      const shadeIdx = Number(SHADE_16X16[(d * 2 + c) % 16][(c * 3 + d) % 16]);
      const fill = theme.topGreens[shadeIdx];
      shapes.push(
        `    <polygon points="${x0},${y0} ${x1},${y1} ${x2},${y2} ${x3},${y3}" fill="${fill}"/>`
      );
    }
  }

  // 2. Right side face (16 rows x 6 depth cols, oblique parallelograms)
  for (let d = depthSteps - 1; d >= 0; d--) {
    for (let r = 0; r < 16; r++) {
      const x0 = fx + frontSize + d * stepX;
      const y0 = fy + r * cell + d * stepY;
      const x1 = x0 + stepX;
      const y1 = y0 + stepY;
      const x2 = x1;
      const y2 = y1 + cell;
      const x3 = x0;
      const y3 = y0 + cell;
      const shadeIdx = Number(SHADE_16X16[r][(d * 2 + r) % 16]);
      const fill = theme.sideGreens[shadeIdx];
      shapes.push(
        `    <polygon points="${x0},${y0} ${x1},${y1} ${x2},${y2} ${x3},${y3}" fill="${fill}"/>`
      );
    }
  }

  // 3. Front face (exact 1:1 16x16 Creeper pixel face)
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 16; c++) {
      const baseRow = Math.floor(r / 2);
      const baseCol = Math.floor(c / 2);
      const isDark = CREEPER_8X8[baseRow][baseCol] === '1';
      const fill = isDark
        ? theme.voidCell
        : theme.greens[Number(SHADE_16X16[r][c])];
      const x = fx + c * cell;
      const y = fy + r * cell;
      shapes.push(
        `    <rect x="${x}" y="${y}" width="${cell + 0.4}" height="${cell + 0.4}" fill="${fill}"/>`
      );
    }
  }

  // 4. Crisp cube crease & outer silhouette lines
  const dx = depthSteps * stepX;
  const dy = depthSteps * stepY;
  const xL = fx;
  const xR = fx + frontSize;
  const yT = fy;
  const yB = fy + frontSize;

  shapes.push(
    `    <path d="M ${xL} ${yT} L ${xL + dx} ${yT + dy} L ${xR + dx} ${yT + dy} L ${xR + dx} ${yB + dy} L ${xR} ${yB} L ${xL} ${yB} Z" fill="none" stroke="${theme.cubeEdge}" stroke-width="2" stroke-linejoin="round"/>`,
    `    <path d="M ${xL} ${yT} L ${xR} ${yT} L ${xR} ${yB} M ${xR} ${yT} L ${xR + dx} ${yT + dy}" fill="none" stroke="${theme.cubeEdge}" stroke-width="1.5" opacity="0.65"/>`
  );

  return shapes.join('\n');
}

function kvLine(key, value, width = 58) {
  const keyPart = `${key}: `;
  const valPart = ` ${value}`;
  const dotCount = Math.max(2, width - keyPart.length - valPart.length);
  return { keyPart, dots: '.'.repeat(dotCount), valPart };
}

function sectionHeader(title, width = 58) {
  const prefix = `— ${title} `;
  const dashCount = Math.max(4, width - prefix.length);
  return `${prefix}${'─'.repeat(dashCount)}`;
}

function renderSvg(mode, stats) {
  const t = THEMES[mode];
  const rx = 382; // right column x
  const colW = 60;
  const lineStep = 20;

  const rows = [
    { type: 'host', text: `${USERNAME}@github` },
    { type: 'rule', text: '─'.repeat(colW) },
    { type: 'kv', ...kvLine('Name', 'Nauan Darkhan (Darkich)', colW) },
    { type: 'kv', ...kvLine('Now', 'Co-Founder @ Uni Room · WHU \'30', colW) },
    { type: 'kv', ...kvLine('Prev', 'ex-ML Engineer @ Top MD Health', colW) },
    { type: 'kv', ...kvLine('Focus', 'AI Guardrails, Local LLMs, Systems', colW) },
    { type: 'gap' },
    { type: 'kv', ...kvLine('Code', 'Python, Solidity, TypeScript, Java', colW) },
    { type: 'kv', ...kvLine('Stack', 'FastAPI, Foundry, PyTorch, React, Ollama', colW) },
    { type: 'kv', ...kvLine('Human', 'Kazakh, Russian, English, Mandarin', colW) },
    { type: 'gap' },
    { type: 'sec', text: sectionHeader('Shipped & Awards', colW) },
    { type: 'kv', ...kvLine('fintechathon', '3rd · FinTechathon SZ (CN AI, ¥50k)', colW) },
    { type: 'kv', ...kvLine('countersign', '1st/2nd · ETH Wuhan 2026 (Solidity AI)', colW) },
    { type: 'kv', ...kvLine('codelore', 'Local AST + PageRank code intel (96%)', colW) },
    { type: 'kv', ...kvLine('memory-wall', 'Consumer GPU memory-wall study', colW) },
    { type: 'gap' },
    { type: 'sec', text: sectionHeader('Contact', colW) },
    { type: 'kv', ...kvLine('Email', 'oakhinit@gmail.com', colW) },
    { type: 'kv', ...kvLine('LinkedIn', 'in/darkhan-nauan-6b07a8342', colW) },
    { type: 'gap' },
    { type: 'sec', text: sectionHeader('GitHub Stats', colW) },
    {
      type: 'stats1',
      repos: `${fmtNum(stats.reposTotal)} {Public: ${fmtNum(stats.reposPublic)}}`,
      stars: fmtNum(stats.stars),
    },
    {
      type: 'stats2',
      contribs: fmtNum(stats.contributions),
      followers: fmtNum(stats.followers),
    },
  ];

  let y = 48;
  const textEls = [];
  for (const row of rows) {
    if (row.type === 'gap') {
      y += 10;
      continue;
    }
    if (row.type === 'host') {
      textEls.push(
        `    <text x="${rx}" y="${y}" font-weight="700" fill="${t.header}">${escapeXml(row.text)}</text>`
      );
    } else if (row.type === 'rule') {
      textEls.push(
        `    <text x="${rx}" y="${y}" fill="${t.rule}">${escapeXml(row.text)}</text>`
      );
    } else if (row.type === 'sec') {
      textEls.push(
        `    <text x="${rx}" y="${y}" font-weight="600" fill="${t.header}">${escapeXml(row.text)}</text>`
      );
    } else if (row.type === 'kv') {
      textEls.push(
        `    <text x="${rx}" y="${y}" xml:space="preserve"><tspan fill="${t.key}">${escapeXml(row.keyPart)}</tspan><tspan fill="${t.dot}">${row.dots}</tspan><tspan fill="${t.val}">${escapeXml(row.valPart)}</tspan></text>`
      );
    } else if (row.type === 'stats1') {
      const left = `Repos: ${row.repos}`;
      const right = `Stars: ${row.stars}`;
      const midPad = Math.max(2, 34 - left.length);
      textEls.push(
        `    <text x="${rx}" y="${y}" xml:space="preserve"><tspan fill="${t.key}">Repos: </tspan><tspan fill="${t.val}">${escapeXml(row.repos)}</tspan><tspan fill="${t.dot}">${' '.repeat(midPad)}|  </tspan><tspan fill="${t.key}">Stars: </tspan><tspan fill="${t.val}">${escapeXml(row.stars)}</tspan></text>`
      );
    } else if (row.type === 'stats2') {
      const left = `Commits (1y): ${row.contribs}`;
      const midPad = Math.max(2, 34 - left.length);
      textEls.push(
        `    <text x="${rx}" y="${y}" xml:space="preserve"><tspan fill="${t.key}">Commits (1y): </tspan><tspan fill="${t.add}">${escapeXml(row.contribs)}</tspan><tspan fill="${t.dot}">${' '.repeat(midPad)}|  </tspan><tspan fill="${t.key}">Followers: </tspan><tspan fill="${t.val}">${escapeXml(row.followers)}</tspan></text>`
      );
    }
    y += lineStep;
  }

  // Authentic neofetch 8-block terminal color palette bar
  const swatchY = y + 4;
  const swatches = t.swatches
    .map(
      (color, idx) =>
        `    <rect x="${rx + idx * 32}" y="${swatchY}" width="28" height="14" rx="2" fill="${color}"/>`
    )
    .join('\n');

  const cubeArt = buildCreeperCube(t);

  return `<svg xmlns="http://www.w3.org/2000/svg"
     width="985" height="532" viewBox="0 0 985 532"
     role="img" aria-labelledby="title-${mode} desc-${mode}">
  <title id="title-${mode}">thedarkich@github — neofetch</title>
  <desc id="desc-${mode}">Terminal neofetch profile card for Nauan Darkhan (Darkich, @thedarkich) featuring a 3D voxel Creeper cube and system info covering Wuhan University, ex-Top MD Health, countersign, fintechathon-agent, codelore, and Scale-vs-Quantization.</desc>

  <rect x="1" y="1" width="983" height="530" rx="12" fill="${t.bg}" stroke="${t.border}" stroke-width="1.5"/>

  <!-- 3D Voxel Creeper Cube (matches @thedarkich avatar) -->
  <g id="creeper-cube">
${cubeArt}
  </g>

  <!-- Subtle terminal prompt tag under cube -->
  <text x="193" y="454" text-anchor="middle"
        font-family="'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, 'Courier New', monospace"
        font-size="14" fill="${t.dot}">$ neofetch --user ${USERNAME}</text>

  <!-- Right Column: Neofetch Specs -->
  <g id="neofetch-info" font-family="'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, 'Courier New', monospace" font-size="15">
${textEls.join('\n')}
  </g>

  <!-- Terminal Color Palette Bar -->
  <g id="color-swatches">
${swatches}
  </g>
</svg>
`;
}

async function main() {
  const stats = await fetchGitHubStats();
  fs.writeFileSync(path.join(__dirname, 'dark_mode.svg'), renderSvg('dark', stats), 'utf8');
  fs.writeFileSync(path.join(__dirname, 'light_mode.svg'), renderSvg('light', stats), 'utf8');
  console.log(
    `Generated dark_mode.svg and light_mode.svg (source: ${stats.live ? 'GitHub GraphQL API' : 'verified local baseline'}).`
  );
}

main();
