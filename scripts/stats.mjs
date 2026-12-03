// Draws assets/stats-{light,dark}.svg from GitHub's own contribution calendar.
// Runs in .github/workflows/stats.yml; no dependencies.
import { mkdirSync, writeFileSync } from 'node:fs';

const login = process.env.LOGIN ?? 'PranayHaldiya';
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error('Set GITHUB_TOKEN');

async function query(q, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'user-agent': 'profile-readme' },
    body: JSON.stringify({ query: q, variables: { login, ...variables } }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(JSON.stringify(body.errors ?? res.status));
  return body.data.user.contributionsCollection;
}

const { contributionYears } = await query(
  'query($login: String!) { user(login: $login) { contributionsCollection { contributionYears } } }',
);
const today = new Date().toISOString().slice(0, 10);
const days = new Map();
for (const year of contributionYears) {
  const { contributionCalendar } = await query(
    `query($login: String!, $from: DateTime!, $to: DateTime!) { user(login: $login) { contributionsCollection(from: $from, to: $to) {
      contributionCalendar { weeks { contributionDays { date contributionCount } } } } } }`,
    { from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` },
  );
  for (const week of contributionCalendar.weeks)
    for (const d of week.contributionDays)
      if (d.date <= today) days.set(d.date, d.contributionCount);
}

const counts = [...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, count]) => count);
const total = counts.reduce((sum, c) => sum + c, 0);
let longest = 0;
let run = 0;
for (const c of counts) {
  run = c > 0 ? run + 1 : 0;
  longest = Math.max(longest, run);
}
// The current streak stands until a full day passes without a contribution.
const upToNow = counts.at(-1) === 0 ? counts.slice(0, -1) : counts;
const current = upToNow.length - 1 - upToNow.lastIndexOf(0);

const n = (v) => v.toLocaleString('en-US');
const tiles = [
  [n(total), `contributions since ${Math.min(...contributionYears)}`],
  [n(current), 'days, current streak'],
  [n(longest), 'days, longest streak'],
];
const W = 640;
const H = 64;
const xs = [2, 240, 430];

const svg = ({ text, muted }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tiles.map((t) => t.join(' ')).join('; ')}">
<style>text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}.v{font-size:26px;font-weight:600;fill:${text}}.l{font-size:14px;fill:${muted}}</style>
${tiles.map(([value, label], i) => `<text x="${xs[i]}" y="28" class="v">${value}</text><text x="${xs[i]}" y="52" class="l">${label}</text>`).join('\n')}
</svg>
`;

mkdirSync('assets', { recursive: true });
writeFileSync('assets/stats-light.svg', svg({ text: '#1f2328', muted: '#59636e' }));
writeFileSync('assets/stats-dark.svg', svg({ text: '#f0f6fc', muted: '#9198a1' }));
console.log(tiles.map((t) => t.join(' ')).join('; '));
