import assert from 'node:assert';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const app = read('./app.js');
const index = read('./index.html');
const mixtape = read('./mixedtape.html');
const headers = read('./_headers');
const worker = read('./worker/src/index.js');
const ship = read('./ship.sh');

assert(!app.includes('ipapi.co'), 'the browser must not disclose visitor IPs to a third party');
assert(!app.includes('script.google.com'), 'the public visitor collector must stay removed');
assert(app.includes("window.open(item.url, '_blank', 'noopener,noreferrer')"),
  'external command results must sever their opener');

for (const directive of [
  "default-src 'self'",
  "script-src-attr 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  'Strict-Transport-Security: max-age=31536000',
  'Permissions-Policy:',
]) assert(headers.includes(directive), `security header missing: ${directive}`);

const inlineScripts = [index, mixtape].flatMap((html) =>
  [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]));
assert.equal(inlineScripts.length, 3, 'review CSP hashes when inline script count changes');
for (const source of inlineScripts) {
  const hash = `sha256-${createHash('sha256').update(source).digest('base64')}`;
  assert(headers.includes(`'${hash}'`), `CSP is missing inline script hash ${hash}`);
}

// The policy must pin EXACTLY the inline scripts that exist — not one
// missing (the browser blocks the script and the self-heal stops existing,
// silently) and not one stale. Checking only for presence cannot see a
// leftover hash, and a leftover hash is how a policy rots.
const scriptSrc = headers.match(/script-src ([^;]*);/)[1].split(/\s+/).filter(Boolean);
const computed = inlineScripts.map(
  (s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`);
assert.deepEqual(scriptSrc.filter((t) => /^'sha256-/.test(t)), computed,
  'the CSP must pin exactly the inline scripts that exist, no more and no fewer');
assert.equal(scriptSrc.filter((t) => t === "'self'").length, 1,
  "script-src must name 'self' exactly once — a duplicate means the generator never converged");

assert(index.includes('integrity="sha384-lQXOAyZwHXE55JFyrOMB7nY2Wv+m5ZWNtJcHrd1rceRQXAYNLak8ukN5TjBTcIwz"'),
  'QR dependency must retain its verified SRI digest');
for (const token of [
  'isCaptureOriginAllowed',
  'captureRateLimited',
  'CAPTURE_MAX_BYTES',
  'startsWith("application/json")',
]) assert(worker.includes(token), `capture boundary missing: ${token}`);

for (const file of ['./test-door.mjs', './test-overlap.mjs', './scripts/msh/overlap.mjs']) {
  assert(!/from\s+['"]\/Users\//.test(read(file)),
    `${file} must not static-import a path from a developer machine`);
}

for (const file of ['./.github/workflows/cloudflare-pages.yml', './.github/workflows/security.yml']) {
  const workflow = read(file);
  for (const use of workflow.matchAll(/uses:\s*[^@\s]+@([^\s#]+)/g)) {
    assert(/^[0-9a-f]{40}$/.test(use[1]), `${file} action is not pinned to a commit: ${use[1]}`);
  }
}

assert(ship.includes('LIVE_BODY=$(curl -fsS'), 'deployment verifier must capture the full response before matching');
assert(!/curl[^\n]+\|\s*grep\s+-m1/.test(ship),
  'deployment verifier must not let an early-exit grep turn a successful curl into a pipefail error');
assert(ship.includes('scripts/msh/csp.mjs --write'),
  'ship.sh must refresh the CSP hashes before staging, or a stale hash ships and the heal dies silently');

const ignore = read('./.deployignore');
for (const internal of ['/tasks/', '/design/', '/scripts/', '/AGENTS.md', '/CLAUDE.md',
  '/.non-slop/', '/.cursor/', '/.windsurf/', '/GEMINI.md', '/STYLE.md', '/non-slop-baseline.json']) {
  assert(ignore.split('\n').includes(internal),
    `.deployignore must keep ${internal} off the public site: it was served to anyone who asked`);
}
assert(!/searchParams\.get\("key"\) !==/.test(worker),
  'shared secrets must go through keyOk (constant-time, header-capable), not a bare !== on the query');

// Pages answers an unknown path with the homepage and a 200 unless a
// 404.html exists. A missing module then parses HTML as JavaScript, and
// robots.txt, favicon.ico and every typo look like real pages.
for (const f of ['./404.html', './robots.txt']) {
  assert(existsSync(new URL(f, import.meta.url)), `${f.slice(2)} must exist, or every unknown path is a 200 homepage`);
}
// The page runs no third-party code but Cloudflare's beacon: a CDN that is
// blocked (China, office filters) took the contact card down with it.
const thirdParty = [...read('./index.html').matchAll(/<script[^>]+src="(https?:[^"]+)"/g)].map((m) => m[1])
  .filter((u) => !u.startsWith('https://static.cloudflareinsights.com/'));
assert.deepEqual(thirdParty, [], `index.html loads third-party scripts: ${thirdParty.join(', ')}`);

console.log('security: CSP hashes · SRI · privacy · capture boundary · pinned CI · honest deploy verification');
