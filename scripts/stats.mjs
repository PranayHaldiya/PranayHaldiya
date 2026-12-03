// Draws assets/stats-{light,dark}.svg from GitHub's own contribution calendar.
// Runs in .github/workflows/stats.yml; no dependencies.
import { mkdirSync, writeFileSync } from 'node:fs';

const login = process.env.LOGIN ?? 'PranayHaldiya';
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error('Set GITHUB_TOKEN');

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `bearer ${token}`, 'user-agent': 'profile-readme' },
  body: JSON.stringify({
    query: `query($login: String!) { user(login: $login) { contributionsCollection {
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } } } }`,
    variables: { login },
  }),
});
const body = await res.json();
if (!res.ok || body.errors) throw new Error(JSON.stringify(body.errors ?? res.status));
const { totalContributions, weeks } = body.data.user.contributionsCollection.contributionCalendar;

const days = weeks.flatMap((w) => w.contributionDays);
const activeDays = days.filter((d) => d.contributionCount > 0).length;
let longest = 0;
let run = 0;
for (const d of days) {
  run = d.contributionCount > 0 ? run + 1 : 0;
  longest = Math.max(longest, run);
}

const n = (v) => v.toLocaleString('en-US');
const tiles = [
  [n(totalContributions), 'contributions in the last year'],
  [n(activeDays), 'active days'],
  [n(longest), 'days, longest streak'],
];
const W = 640;
const H = 64;
const xs = [2, 270, 440];

const svg = ({ text, muted }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tiles.map((t) => t.join(' ')).join(', ')}">
<style>text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}.v{font-size:26px;font-weight:600;fill:${text}}.l{font-size:14px;fill:${muted}}</style>
${tiles.map(([value, label], i) => `<text x="${xs[i]}" y="28" class="v">${value}</text><text x="${xs[i]}" y="52" class="l">${label}</text>`).join('\n')}
</svg>
`;

mkdirSync('assets', { recursive: true });
writeFileSync('assets/stats-light.svg', svg({ text: '#1f2328', muted: '#59636e' }));
writeFileSync('assets/stats-dark.svg', svg({ text: '#f0f6fc', muted: '#9198a1' }));
console.log(tiles.map((t) => t.join(' ')).join(', '));
