/*
 * Run `node check.js` from this folder before publishing.
 *
 * The site is four static pages with no build step, which is the right shape for four
 * pages -- but it means the header is written out four times, and a thing written four
 * times drifts. This is the same bargain the app makes with StringCatalogueTest: keep the
 * duplication where it is readable, and let a script be the one that notices.
 *
 * Each check below is here because the mistake it catches has already happened once, in
 * this site or in the app it is about:
 *
 *   header drift   -- a link added to one page and not the other three.
 *   missing string -- a data-s written into HTML with no pair in the catalogue, which
 *                     renders as whatever placeholder the HTML happened to hold.
 *   half a pair    -- an English string with no Bangla, which silently shows English to
 *                     a reader who asked for Bangla.
 *   duplicate      -- two keys with the same English. The app's own catalogue grew one of
 *                     these three separate times.
 *   missing asset  -- an <img> or icon pointing at a file that is not there.
 */
const fs = require('fs');
const path = require('path');
// Every path below is the site's own; `node site/check.js` from the app folder used to die
// on the first read.
process.chdir(__dirname);

const PAGES = ['index.html', 'features.html', 'install.html', 'privacy.html'];
const SITE_JS = fs.readFileSync('assets/site.js', 'utf8');
// The repository and the always-newest file, as site.js spells them.
const REPO_M = SITE_JS.match(/const REPO = '([^/']+)\/([^']+)'/) || [];
const LATEST_APK = REPO_M[0] ? `https://github.com/${REPO_M[1]}/${REPO_M[2]}/releases/latest/download/LedgerBook.apk` : null;
// Pages with no header of their own -- the QR code's landing page -- still get every
// check but the two about the header. get.html was once left out entirely, so a renamed
// string or a moved icon there would have gone unreported.
const HEADERLESS = ['get.html'];
const problems = [];
const note = (m) => problems.push(m);

// -- the catalogue --------------------------------------------------------------
const S = (() => {
  const src = fs.readFileSync('assets/strings.js', 'utf8').replace(/^const S =/m, 'globalThis.S =');
  eval(src);
  return globalThis.S;
})();

for (const [k, v] of Object.entries(S)) {
  if (!Array.isArray(v) || v.length !== 2) note(`strings: ${k} is not a pair`);
  else if (!v[0] || !v[1]) note(`strings: ${k} is missing the ${v[0] ? 'Bangla' : 'English'} half`);
}

const english = new Map();
for (const [k, v] of Object.entries(S)) {
  if (!Array.isArray(v) || !v[0]) continue;
  if (english.has(v[0])) note(`strings: ${k} repeats ${english.get(v[0])} -- "${v[0].slice(0, 46)}"`);
  else english.set(v[0], k);
}

// -- the pages ------------------------------------------------------------------
const headers = new Map();

for (const page of [...PAGES, ...HEADERLESS]) {
  if (!fs.existsSync(page)) { note(`missing page: ${page}`); continue; }
  const html = fs.readFileSync(page, 'utf8');

  for (const m of html.matchAll(/data-s(-label|-rich|-alt|-content)?="([^"]+)"/g))
    if (!S[m[2]]) note(`${page}: data-s${m[1] || ''}="${m[2]}" has no entry in the catalogue`);

  // A meta description's content in the HTML is what a crawler without script reads; it has to
  // be the catalogue's English, as an <img>'s alt does.
  for (const m of html.matchAll(/<meta\b[^>]*\bdata-s-content="([^"]+)"[^>]*>/g)) {
    const content = (m[0].match(/\scontent="([^"]*)"/) || [])[1];
    if (S[m[1]] && content !== S[m[1]][0]) note(`${page}: a <meta data-s-content="${m[1]}"> says content="${content}", the catalogue "${S[m[1]][0]}"`);
  }

  // A picture's alt in the HTML is what a reader without script hears; it has to be the
  // catalogue's English, as every data-s element's text is.
  for (const m of html.matchAll(/<img\b[^>]*\bdata-s-alt="([^"]+)"[^>]*>/g)) {
    const alt = (m[0].match(/\salt="([^"]*)"/) || [])[1];
    if (S[m[1]] && alt !== S[m[1]][0]) note(`${page}: an <img data-s-alt="${m[1]}"> says alt="${alt}", the catalogue "${S[m[1]][0]}"`);
  }

  // The Content-Security-Policy allows each inline script by its hash. Change a byte of the
  // script and the hash no longer matches: the browser refuses it without a word, and the
  // theme a reader chose stops applying before first paint.
  {
    const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1];
    if (!csp) note(`${page}: has no Content-Security-Policy`);
    else for (const m of html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>([\s\S]*?)<\/script>/g)) {
      const h = 'sha256-' + require('crypto').createHash('sha256').update(m[1], 'utf8').digest('base64');
      if (!csp.includes(`'${h}'`)) note(`${page}: an inline script is not in the CSP -- add '${h}'`);
    }
  }

  for (const m of html.matchAll(/(?:src|srcset|href|data-bn)="((?:assets)\/[^"]+)"/g))
    for (const one of m[1].split(',').map(x => x.trim().split(/\s+/)[0]))
      if (one && !fs.existsSync(one)) note(`${page}: ${one} is referenced but not on disk`);
  // Links between the pages, which the line above never looked at.
  for (const m of html.matchAll(/href="([a-z0-9-]+\.html)(?:#[^"]*)?"/g))
    if (!fs.existsSync(m[1])) note(`${page}: links to ${m[1]}, which is not here`);
  // Every download link written into the page is the one site.js would put there, so a
  // renamed repository cannot leave the no-script links on the old one.
  for (const m of html.matchAll(/href="(https:\/\/github\.com\/[^"]*\.apk)"/g))
    if (m[1] !== LATEST_APK) note(`${page}: a download link goes to ${m[1]}, site.js's LATEST_APK is ${LATEST_APK}`);

  // Every <img> carries its own size so the page does not jump as pictures arrive.
  for (const m of html.matchAll(/<img\b[^>]*>/g))
    if (!/width="\d+"/.test(m[0]) || !/height="\d+"/.test(m[0]))
      note(`${page}: an <img> has no width/height -- ${m[0].slice(0, 60)}`);

  // Comments taken out first: a commented-out tag is not a load.
  const live = html.replace(/<!--[\s\S]*?-->/g, '');
  if (!/<link\b[^>]*href="assets\/site\.css"/.test(live)) note(`${page}: does not load assets/site.css`);
  for (const need of ['assets/strings.js', 'assets/site.js'])
    if (!live.includes(`<script src="${need}"></script>`)) note(`${page}: does not load ${need}`);

  if (HEADERLESS.includes(page)) continue;

  // aria-current is the one thing a header is *supposed* to differ by, so take it out
  // before comparing. Anything else that differs is drift.
  const header = html.match(/<header>[\s\S]*?<\/header>/);
  if (!header) note(`${page}: has no <header>`);
  else headers.set(page, header[0].replace(/ aria-current="page"/g, ''));

  const current = [...html.matchAll(/aria-current="page"/g)].length;
  if (current !== 1) note(`${page}: marks ${current} nav links as the current page, want 1`);
}

// -- the English in the HTML ----------------------------------------------------
// Every element with a key also carries that key's English as its content, so a crawler,
// a link preview or a reader whose script did not run sees real words, not empty boxes.
// The two drifted twice -- a lead sentence shortened in the HTML and never in the
// catalogue -- so they are compared here. `node check.js --fix` rewrites the HTML to
// match the catalogue, which is the one source.
const FIX = process.argv.includes('--fix');
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rich = (t) => esc(t).split('**').map((p, n) => n % 2 ? '<b>' + p + '</b>' : p).join('');
for (const page of [...PAGES, ...HEADERLESS]) {
  let html = fs.readFileSync(page, 'utf8'), changed = false;
  html = html.replace(/(<([a-z0-9]+)\b[^>]*?\sdata-s(-rich)?="([^"]+)"[^>]*>)([\s\S]*?)(<\/\2>)/g,
    (all, open, tag, isRich, key, inner, close) => {
      if (!S[key]) return all;
      if (!isRich && /</.test(inner)) return all;      // holds markup of its own: not ours
      const want = isRich ? rich(S[key][0]) : esc(S[key][0]);
      if (inner === want) return all;
      if (!FIX) note(`${page}: data-s${isRich || ''}="${key}" says "${inner.slice(0, 40)}", the catalogue "${S[key][0].slice(0, 40)}"`);
      changed = true;
      return open + want + close;
    });
  if (FIX && changed) { fs.writeFileSync(page, html); console.log('rewrote ' + page); }
}

// Keys the script builds into markup of its own.
for (const m of SITE_JS.matchAll(/data-s(?:-rich|-label)?="([^"]+)"/g))
  if (!S[m[1]]) note(`site.js: builds data-s="${m[1]}", which the catalogue does not have`);

// The 404 page is served at any depth, so it names its files from the root
// (/assets/...) and loads no script; its header is meant to differ. It still gets the
// file and picture checks -- a renamed logo broke it once without anyone being told.
{
  const html = fs.readFileSync('404.html', 'utf8');
  const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1];
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    const h = 'sha256-' + require('crypto').createHash('sha256').update(m[1], 'utf8').digest('base64');
    if (!csp || !csp.includes(`'${h}'`)) note(`404.html: an inline script is not in the CSP -- add '${h}'`);
  }
  for (const m of html.matchAll(/(?:src|srcset|href)="\/(assets\/[^"]+)"/g))
    if (!fs.existsSync(m[1])) note(`404.html: /${m[1]} is referenced but not on disk`);
  for (const m of html.matchAll(/href="\/([a-z0-9-]+\.html)"/g))
    if (!fs.existsSync(m[1])) note(`404.html: links to /${m[1]}, which is not here`);
  for (const m of html.matchAll(/<img\b[^>]*>/g))
    if (!/width="\d+"/.test(m[0]) || !/height="\d+"/.test(m[0]))
      note(`404.html: an <img> has no width/height -- ${m[0].slice(0, 60)}`);
}

const [first, ...rest] = [...headers.keys()];
for (const page of rest)
  if (headers.get(page) !== headers.get(first))
    note(`${page}: its header has drifted from ${first}'s`);

// -- what the stylesheet loads ----------------------------------------------------
for (const m of fs.readFileSync('assets/site.css', 'utf8').matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g))
  if (!/^(data:|https?:|#)/.test(m[1]) && !fs.existsSync(path.join('assets', m[1])))
    note(`site.css: url(${m[1]}) is not on disk`);

// -- the SVGs -------------------------------------------------------------------
// An SVG file is XML, and XML forbids "--" inside a comment. A browser that meets one
// refuses the whole file, silently: logo.svg carried an explanatory comment with a
// dash pair in it, and for as long as it did every tab fell back to the PNG icon.
for (const f of fs.readdirSync('assets').filter(n => n.endsWith('.svg')))
  for (const m of fs.readFileSync('assets/' + f, 'utf8').matchAll(/<!--([\s\S]*?)-->/g))
    if (m[1].includes('--')) note(`assets/${f}: a comment contains "--", which makes the file invalid XML`);

// -- the website's version -------------------------------------------------------
// SITE_VERSION in site.js is the number; each footer also carries it as plain text for
// a reader without script. A publish that raises one and not the other is caught here.
{
  const sv = (SITE_JS.match(/const SITE_VERSION = '([^']+)'/) || [])[1];
  if (!sv) note('site.js: SITE_VERSION not found');
  else {
    for (const page of PAGES) {
      const m = fs.readFileSync(page, 'utf8').match(/data-site-version>([^<]*)</);
      if (!m) note(`${page}: its footer has no website version`);
      else if (m[1] !== 'Website v' + sv) note(`${page}: footer says "${m[1]}", SITE_VERSION is ${sv}`);
    }
    // The other places a publish raises by hand, which agreed only because nobody forgot.
    const readme = (fs.readFileSync('README.md', 'utf8').match(/Every footer says "Website v([^"]+)"/) || [])[1];
    if (readme !== sv) note(`README.md: says the footer reads v${readme}, SITE_VERSION is ${sv}`);
    const top = (fs.readFileSync('CHANGELOG.md', 'utf8').match(/^\| (\d+\.\d+\.\d+) \|/m) || [])[1];
    if (top !== sv) note(`CHANGELOG.md: its newest row is ${top}, SITE_VERSION is ${sv}`);
  }
}

// -- which app release, everywhere it is named -------------------------------------
{
  const app = (fs.readFileSync('assets/screens/SOURCE', 'utf8').split(/\r?\n/)[0] || '').trim();
  const tool = (fs.readFileSync('_tools/README.md', 'utf8').match(/worktree add --detach "\$S\/g" v(\S+)/) || [])[1];
  const changes = (fs.readFileSync('_tools/gallery-changes.js', 'utf8').match(/release tag \(v(\d+\.\d+\.\d+)/) || [])[1];
  if (tool !== app) note(`_tools/README.md: renders from v${tool}, assets/screens/SOURCE says ${app}`);
  if (changes !== app) note(`_tools/gallery-changes.js: line 2 says v${changes}, assets/screens/SOURCE says ${app}`);
}

// -- what the script reaches for ------------------------------------------------
const js = SITE_JS;
for (const m of js.matchAll(/\bS\.([A-Za-z][A-Za-z0-9]*)/g))
  if (!S[m[1]]) note(`site.js: reads S.${m[1]}, which the catalogue does not have`);
// And S[...] with the key worked out: the names it can come out as -- a quoted name that is
// the whole expression or a branch of ?: (not one it is compared with).
for (const m of js.matchAll(/\bS\[([^\]]+)\]/g))
  for (const q of m[1].matchAll(/(?:^\s*|[?:]\s*)'([A-Za-z][A-Za-z0-9]*)'/g))
    if (!S[q[1]]) note(`site.js: reads S['${q[1]}'], which the catalogue does not have`);

// -- the releases repository ------------------------------------------------------
//
// The site downloads from REPO; the app asks the same repository what the newest release
// is. They have to name it identically, and for a while they did not: the site said
// oslraahat long after the repository was transferred to rayhan27bd, and worked only on
// GitHub's redirect. That redirect holds exactly as long as nothing occupies the old
// path, and the old account is live. A first install comes from this page, so the page
// is the half with no safety net -- Android refuses an update signed with another key,
// but it has nothing to say about the first APK somebody downloads.
//
// Checked against the app's own source rather than the network: it is the same answer,
// it needs no connection, and the two drifting apart is the actual fault. Silent when
// the app source is not beside us, which is what a clone of the site alone looks like.
{
  const appSrc = path.join('..', 'app', 'src', 'main', 'java', 'com', 'ledgerbook', 'app',
    'data', 'update', 'GitHubReleaseService.kt');
  const siteOwner = REPO_M;
  if (!siteOwner[1]) note('site.js: no REPO line found, so the repository could not be compared');
  else if (fs.existsSync(appSrc)) {
    const kt = fs.readFileSync(appSrc, 'utf8');
    const owner = (kt.match(/defaultOwner:\s*String\s*=\s*"([^"]+)"/) || [])[1];
    const repo = (kt.match(/defaultRepo:\s*String\s*=\s*"([^"]+)"/) || [])[1];
    // A reworded line in the app would otherwise pass this check without comparing a thing.
    if (!owner || !repo) note(`${appSrc}: defaultOwner/defaultRepo not found, so the repository could not be compared`);
    if (owner && owner !== siteOwner[1]) {
      note(`site.js: downloads from ${siteOwner[1]}, the app updates from ${owner}`);
    }
    if (repo && repo !== siteOwner[2]) {
      note(`site.js: downloads ${siteOwner[2]}, the app updates from ${repo}`);
    }
  }
}

// -- which app the pictures show ----------------------------------------------------
//
// assets/screens/SOURCE carries the app version the screenshots were taken on. It exists
// because the README used to say it in prose, among the versions of every earlier
// retake, so nothing could tell today's answer from the history of the question.
{
  const f = 'assets/screens/SOURCE';
  if (!fs.existsSync(f)) note(`${f}: missing — it names the app version the screenshots show`);
  else if (!/^\d+\.\d+\.\d+$/.test((fs.readFileSync(f, 'utf8').split(/\r?\n/)[0] || '').trim())) {
    note(`${f}: its first line is not a version, so nothing records which app the pictures show`);
  }
}

// -- the sitemap's dates ---------------------------------------------------------
//
// lastmod has fallen behind twice: once fixed in v2.14.2, and again by v2.15.0, which
// rewrote all four pages and left every date reading 2026-10-09. A crawler takes that
// literally and has no reason to come back for the change. Nothing watched it, because
// everything above this reads the pages and the catalogue and the sitemap is neither.
//
// Against git rather than the file's mtime: a fresh clone writes today's mtime on every
// file, so mtime would call a year-old sitemap current.
{
  const { execFileSync } = require('child_process');
  const gitDay = (f) => {
    try {
      return execFileSync('git', ['log', '-1', '--format=%cs', '--', f], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {
      return ''; // no git here (a zip, a CI checkout without history): not this check's business
    }
  };
  const sitemap = fs.existsSync('sitemap.xml') ? fs.readFileSync('sitemap.xml', 'utf8') : '';
  if (!sitemap) note('sitemap.xml: missing');
  const listed = new Set();
  for (const u of sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = (u[1].match(/<loc>[^<]*?\/([^/<]*)<\/loc>/) || [])[1];
    const lastmod = (u[1].match(/<lastmod>([^<]+)<\/lastmod>/) || [])[1];
    if (loc === undefined || !lastmod) { note(`sitemap.xml: an entry has no <loc> or no <lastmod> -- ${u[1].trim().slice(0, 60)}`); continue; }
    const page = loc || 'index.html';
    listed.add(page);
    if (!fs.existsSync(page)) { note(`sitemap.xml: lists ${page}, which is not here`); continue; }
    const m = [null, loc, lastmod];
    const changed = gitDay(page);
    if (changed && m[2] < changed) {
      note(`sitemap.xml: ${page} says lastmod ${m[2]}, but it last changed ${changed}`);
    }
  }
  for (const page of PAGES) if (sitemap && !listed.has(page)) note(`sitemap.xml: does not list ${page}`);
}

// -- say so ---------------------------------------------------------------------
if (problems.length) {
  for (const p of problems) console.error('  ' + p);
  console.error(`\n${problems.length} problem${problems.length > 1 ? 's' : ''}.`);
  process.exit(1);
}
console.log(`${PAGES.length + HEADERLESS.length} pages, ${Object.keys(S).length} strings, nothing to report.`);
