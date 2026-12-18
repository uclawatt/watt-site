const fs = require('node:fs');
const path = require('node:path');
const Handlebars = require('handlebars');
const { boardMembers, houseScores, getHousePodium } = require('./site-data');

const root = path.resolve(__dirname, '..');
const views = path.join(root, 'views');
const publicDir = path.join(root, 'public');
const output = path.join(root, 'dist');
const assetDirectories = new Set(['css', 'fonts', 'img', 'js']);
const assetExtensions = new Set(['.css', '.js', '.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.svg', '.ico', '.mp4', '.ttf', '.woff2', '.json', '.txt']);
const assets = new Set();

for (const entry of fs.readdirSync(path.join(views, 'partials'), { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith('.hbs')) {
    Handlebars.registerPartial(path.basename(entry.name, '.hbs'), fs.readFileSync(path.join(views, 'partials', entry.name), 'utf8'));
  }
}

function addAsset(reference, from = '') {
  if (/^(?:https?:)?\/\//i.test(reference)) throw new Error('External page resource: ' + reference);
  const clean = decodeURIComponent(reference.replaceAll('&amp;', '&').split(/[?#]/)[0]);
  const relative = clean.startsWith('/') ? clean.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(from), clean));
  if (!assetDirectories.has(relative.split('/')[0]) || !assetExtensions.has(path.extname(relative).toLowerCase())) {
    throw new Error('Unexpected asset path: ' + reference);
  }
  if (assets.has(relative)) return;

  const source = path.join(publicDir, relative);
  const realSource = fs.realpathSync(source);
  if (!realSource.startsWith(publicDir + path.sep) || !fs.statSync(realSource).isFile()) {
    throw new Error('Invalid asset: ' + reference);
  }
  assets.add(relative);

  if (relative.endsWith('.css')) {
    const css = fs.readFileSync(source, 'utf8');
    for (const match of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
      if (!match[1].startsWith('data:')) addAsset(match[1], relative);
    }
  } else if (relative.endsWith('manifest.json')) {
    for (const icon of JSON.parse(fs.readFileSync(source, 'utf8')).icons) addAsset(icon.src, relative);
  }
}

const context = { boardMembers, houseScores, housePodium: getHousePodium(houseScores) };
const pages = new Map();
for (const entry of fs.readdirSync(views, { withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.hbs')) continue;
  const render = Handlebars.compile(fs.readFileSync(path.join(views, entry.name), 'utf8'));
  let html = render(context);
  // Root-relative asset URLs work with clean URLs and trailing slashes.
  html = html.replace(/\b(src|href|poster|srcset)\s*=\s*(["'])(.*?)\2/g, (match, attribute, quote, value) => {
    const assetPath = /^(?:\.\.\/|\.\/|\/)?(?:css|img|fonts|js)\//;
    if (attribute === 'href' && !assetPath.test(value)) return match;
    const normalize = reference => reference.replace(/^(?:\.\.\/|\.\/)?(?=(?:css|img|fonts|js)\/)/, '/');
    const normalized = attribute === 'srcset'
      ? value.split(',').map(part => normalize(part.trim())).join(', ')
      : normalize(value);
    for (const part of attribute === 'srcset' ? normalized.split(',') : [normalized]) {
      addAsset(attribute === 'srcset' ? part.trim().split(/\s+/)[0] : part);
    }
    return attribute + '=' + quote + normalized + quote;
  });
  pages.set(entry.name.replace(/\.hbs$/, '.html'), html);
}

// Include redistribution notices for the bundled fonts.
for (const entry of fs.readdirSync(path.join(publicDir, 'fonts'))) {
  if (entry.endsWith('.txt')) addAsset('/fonts/' + entry);
}

if (path.dirname(output) !== root || path.basename(output) !== 'dist') throw new Error('Invalid build directory');
if (fs.existsSync(output) && fs.lstatSync(output).isSymbolicLink()) throw new Error('Build directory must not be a link');
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output);

for (const [name, html] of pages) fs.writeFileSync(path.join(output, name), html);
for (const asset of assets) {
  const target = path.join(output, asset);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(publicDir, asset), target);
}

console.log('Built ' + pages.size + ' static pages and ' + assets.size + ' referenced assets in dist.');
