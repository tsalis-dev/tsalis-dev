import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const USERNAME = process.env.GITHUB_USERNAME || 'tsalis-dev';
const TOKEN = process.env.PROFILE_TOKEN || process.env.GITHUB_TOKEN || '';

const QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    createdAt
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
      }
    }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
      orderBy: { field: PUSHED_AT, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        pushedAt
      }
    }
  }
}
`;

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatNumber(n) {
  return new Intl.NumberFormat('en-US').format(n);
}

function formatUptime(createdAtIso, now = new Date()) {
  const start = new Date(createdAtIso);
  let years = now.getUTCFullYear() - start.getUTCFullYear();
  let months = now.getUTCMonth() - start.getUTCMonth();
  let days = now.getUTCDate() - start.getUTCDate();

  if (days < 0) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years <= 0) return `${Math.max(1, months)}m`;
  return months > 0 ? `${years}y ${months}m` : `${years}y`;
}

function dotPad(label, value, totalWidth) {
  const dots = Math.max(2, totalWidth - label.length - value.length - 2);
  return ' ' + '.'.repeat(dots) + ' ';
}

async function fetchStats() {
  if (process.env.STATS_JSON_PATH) {
    const raw = (await fs.readFile(process.env.STATS_JSON_PATH, 'utf8')).replace(/^\uFEFF/, '');
    return JSON.parse(raw).data.user;
  }

  if (!TOKEN) {
    throw new Error('Missing GITHUB_TOKEN or PROFILE_TOKEN environment variable.');
  }

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': `${USERNAME}-profile-updater`,
    },
    body: JSON.stringify({ query: QUERY, variables: { login: USERNAME } }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL error: HTTP ${res.status} ${await res.text()}`);
  }

  const payload = await res.json();
  if (payload.errors?.length) {
    throw new Error(`GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }
  return payload.data.user;
}

// Pure 7-bit ASCII bonsai — guarantees identical monospace width across macOS, Windows, and Linux.
// Symmetrical axis centered at column 18 (trunk cols 17-19, pot cols 9-27).
const BONSAI_LINES = [
  [['              ', ''], ['.&&&%%&&.', 'leaf2']],
  [['           ', ''], ['.&&&%', 'leaf1'], ['&&&&&&', 'leaf2'], ['%&.', 'leaf1']],
  [['         ', ''], ['.&&&&&&', 'leaf1'], ['%&&%', 'leaf2'], ['&&&&&&.', 'leaf1']],
  [['        ', ''], ['&&&%', 'leaf1'], ['&&&&&&&%', 'leaf2'], ['&&&&&%&.', 'leaf1']],
  [['       ', ''], ['&&&&&&%&&', 'leaf1'], ['\\/', 'wood'], ['&%&&&&&&&&', 'leaf2']],
  [['        ', ''], ['`&&&%&&', 'leaf1'], ['\\|/', 'wood'], ['%&&&%&&&\'', 'leaf1']],
  [['          ', ''], ['`&&&', 'leaf1'], ['\\\\|//', 'wood'], ['&&%&&\'', 'leaf2'], ['     ', ''], ['.&&%.', 'leaf2']],
  [['  ', ''], ['.&&%&.', 'leaf2'], ['       ', ''], ['`\\\\|//`', 'wood'], ['      ', ''], ['.&&%', 'leaf1'], ['&&&&&.', 'leaf2']],
  [['', ''], ['.&&%', 'leaf1'], ['&&&&&.', 'leaf2'], ['       ', ''], ['\\|/', 'wood'], ['      ', ''], ['.&&&&%&&', 'leaf1'], ['&%&&.', 'leaf2']],
  [['', ''], ['&&&&&&%&&&&', 'leaf1'], ['       ', ''], ['|', 'wood'], ['      ', ''], ['&&&&&%&&&&&&%', 'leaf2']],
  [[' ', ''], ['`&&%&&', 'leaf1'], ['\\/', 'wood'], ['&&\'', 'leaf2'], ['      ', ''], ['|', 'wood'], ['      ', ''], ['`&&%&&', 'leaf1'], ['\\/', 'wood'], ['&&%&&\'', 'leaf2']],
  [['   ', ''], ['`&&&', 'leaf1'], ['\\\\|/`', 'wood'], ['     ', ''], ['/|\\', 'wood'], ['       ', ''], ['`&&', 'leaf1'], ['\\\\|/', 'wood'], ['&&\'', 'leaf1']],
  [['       ', ''], ['`\\\\|', 'wood'], ['     ', ''], ['/ | \\', 'wood'], ['        ', ''], ['//`', 'wood']],
  [['         ', ''], ['\\\\____/  |  \\_______//', 'wood']],
  [['           ', ''], ['`---\\  |  /------\'', 'wood']],
  [['                ', ''], ['\\ | /', 'wood']],
  [['                 ', ''], ['|||', 'wood']],
  [['                 ', ''], ['|||', 'wood']],
  [['             ', ''], ['____', 'pot'], ['|||', 'wood'], ['____', 'pot']],
  [['          ', ''], ['___/', 'pot'], ['  ', ''], ['~', 'leaf1'], ['   ', ''], ['~', 'leaf2'], ['  ', ''], ['\\___', 'pot']],
  [['         ', ''], ['|_________________|', 'pot']],
  [['          ', ''], ['\\_______________/', 'pot']],
];

const THEMES = {
  dark: {
    bg: '#0d1117',
    panelBorder: '#262c36',
    headerBg: '#12171f',
    divider: '#21262d',
    text: '#e6edf3',
    muted: '#7d8590',
    dim: '#484f58',
    key: '#79c0ff',
    hostUser: '#79c0ff',
    hostDomain: '#7ee787',
    section: '#e6edf3',
    leaf1: '#3fb950',
    leaf2: '#7ee787',
    wood: '#c69026',
    pot: '#8b949e',
  },
  light: {
    bg: '#f6f8fa',
    panelBorder: '#d0d7de',
    headerBg: '#eef2f6',
    divider: '#d8dee4',
    text: '#1f2328',
    muted: '#57606a',
    dim: '#8c959f',
    key: '#0969da',
    hostUser: '#0969da',
    hostDomain: '#1a7f37',
    section: '#1f2328',
    leaf1: '#1a7f37',
    leaf2: '#2da44e',
    wood: '#9a6700',
    pot: '#57606a',
  },
};

function renderRow(x, y, label, value, width, t) {
  const dots = dotPad(label, value, width);
  return `<text x="${x}" y="${y}" xml:space="preserve"><tspan fill="${t.key}">${escapeXml(label)}</tspan><tspan fill="${t.dim}">${escapeXml(dots)}</tspan><tspan fill="${t.text}">${escapeXml(value)}</tspan></text>`;
}

function renderDualRow(x, y, leftLabel, leftVal, rightLabel, rightVal, t) {
  const leftDots = dotPad(leftLabel, leftVal, 26);
  const rightDots = dotPad(rightLabel, rightVal, 34);
  return `<text x="${x}" y="${y}" xml:space="preserve"><tspan fill="${t.key}">${escapeXml(leftLabel)}</tspan><tspan fill="${t.dim}">${escapeXml(leftDots)}</tspan><tspan fill="${t.text}">${escapeXml(leftVal)}</tspan><tspan fill="${t.dim}">    </tspan><tspan fill="${t.key}">${escapeXml(rightLabel)}</tspan><tspan fill="${t.dim}">${escapeXml(rightDots)}</tspan><tspan fill="${t.text}">${escapeXml(rightVal)}</tspan></text>`;
}

function renderSvg(themeName, stats) {
  const t = THEMES[themeName];
  const today = new Date().toISOString().slice(0, 10);
  const uptime = formatUptime(stats.createdAt);
  const repoCount = String(stats.repositories.totalCount);
  const totalContrib = formatNumber(stats.contributionsCollection.contributionCalendar.totalContributions);
  const totalCommits = formatNumber(stats.contributionsCollection.totalCommitContributions);

  const projectRepos = stats.repositories.nodes.filter((r) => r.name !== stats.login);
  const latestRepo = projectRepos[0]?.name || 'tsalis-dev';

  const bonsaiSvg = BONSAI_LINES.map((segments, i) => {
    const y = 70 + i * 15.2;
    const tspans = segments
      .map(([txt, role]) => {
        if (!role) return escapeXml(txt);
        return `<tspan fill="${t[role]}">${escapeXml(txt)}</tspan>`;
      })
      .join('');
    return `    <text x="38" y="${y.toFixed(1)}" xml:space="preserve">${tspans}</text>`;
  }).join('\n');

  const COL_X = 412;
  const COL_W = 64;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 980 426" width="980" height="426" role="img" aria-label="${escapeXml(stats.login)} terminal profile">
  <defs>
    <clipPath id="win-clip-${themeName}">
      <rect x="0.5" y="0.5" width="979" height="425" rx="12" />
    </clipPath>
  </defs>

  <style>
    text {
      font-family: ui-monospace, 'Cascadia Mono', 'SFMono-Regular', Menlo, Monaco, Consolas, monospace;
      font-size: 13px;
    }
    .art text {
      font-size: 12.6px;
    }
    .hdr {
      font-size: 11.5px;
    }
    .sec {
      font-size: 12.5px;
      font-weight: 700;
    }
  </style>

  <g clip-path="url(#win-clip-${themeName})">
    <!-- Terminal background -->
    <rect x="0" y="0" width="980" height="426" fill="${t.bg}" />

    <!-- Minimal top bar -->
    <rect x="0" y="0" width="980" height="34" fill="${t.headerBg}" />
    <line x1="0" y1="34.5" x2="980" y2="34.5" stroke="${t.divider}" stroke-width="1" />

    <text class="hdr" x="20" y="21" xml:space="preserve"><tspan fill="${t.leaf1}">$</tspan><tspan fill="${t.muted}"> fastfetch --user ${escapeXml(stats.login)}</tspan></text>
    <text class="hdr" x="960" y="21" text-anchor="end" fill="${t.dim}">synced ${today}</text>

    <!-- Left column: Pure ASCII Bonsai -->
    <g class="art">
${bonsaiSvg}
    </g>

    <!-- Right column: Terminal Specs -->
    <g>
      <!-- Prompt header -->
      <text x="${COL_X}" y="76" font-weight="700" xml:space="preserve"><tspan fill="${t.hostUser}">${escapeXml(stats.login)}</tspan><tspan fill="${t.muted}">@</tspan><tspan fill="${t.hostDomain}">github</tspan></text>
      <line x1="${COL_X}" y1="88" x2="${COL_X + 500}" y2="88" stroke="${t.divider}" stroke-width="1" />

      <!-- Profile / Environment -->
      ${renderRow(COL_X, 110, 'Focus', 'Software, Mobile & AI Dev Tools', COL_W, t)}
      ${renderRow(COL_X, 131, 'Languages', 'TypeScript, JavaScript, Python, SQL', COL_W, t)}
      ${renderRow(COL_X, 152, 'Stack', 'React Native, Expo, Node.js, Docker', COL_W, t)}
      ${renderRow(COL_X, 173, 'AI Tooling', 'Agent Skills, Gemini API, Playwright', COL_W, t)}
      ${renderRow(COL_X, 194, 'Uptime', uptime, COL_W, t)}

      <!-- Projects -->
      <text class="sec" x="${COL_X}" y="228" fill="${t.section}">Projects</text>
      <line x1="${COL_X}" y1="237" x2="${COL_X + 500}" y2="237" stroke="${t.divider}" stroke-width="1" />
      ${renderRow(COL_X, 258, 'web-reframe', 'Portable Agent Skill (Codex / Claude / AGY)', COL_W, t)}
      ${renderRow(COL_X, 279, 'finetern-app', 'Internship Platform + Gemini AI Mentor', COL_W, t)}
      ${renderRow(COL_X, 300, 'save2safe', 'Offline-First Finance App (Expo + SQLite)', COL_W, t)}

      <!-- Live Stats -->
      <text class="sec" x="${COL_X}" y="334" fill="${t.section}">Stats</text>
      <text class="hdr" x="${COL_X + 500}" y="334" text-anchor="end" fill="${t.dim}">auto-updated daily</text>
      <line x1="${COL_X}" y1="343" x2="${COL_X + 500}" y2="343" stroke="${t.divider}" stroke-width="1" />
      ${renderDualRow(COL_X, 364, 'Repos', `${repoCount} public`, 'Contributions (1y)', totalContrib, t)}
      ${renderDualRow(COL_X, 385, 'Commits (1y)', totalCommits, 'Latest Push', latestRepo, t)}
    </g>
  </g>

  <!-- Crisp outer border -->
  <rect x="0.5" y="0.5" width="979" height="425" rx="12" fill="none" stroke="${t.panelBorder}" stroke-width="1" />
</svg>
`;
}

async function main() {
  const stats = await fetchStats();
  const outDir = path.join(ROOT, 'assets');
  await fs.mkdir(outDir, { recursive: true });

  await Promise.all([
    fs.writeFile(path.join(outDir, 'dark.svg'), renderSvg('dark', stats), 'utf8'),
    fs.writeFile(path.join(outDir, 'light.svg'), renderSvg('light', stats), 'utf8'),
  ]);

  console.log(
    `Updated dark.svg & light.svg for ${stats.login} (${stats.repositories.totalCount} repos, ${stats.contributionsCollection.contributionCalendar.totalContributions} contributions)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
