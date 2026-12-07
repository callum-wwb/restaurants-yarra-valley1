import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const fallbacks = [
  'wine-tasting-cellar-door-card.webp', 'vineyard-terrace-dining-card.webp',
  'cellar-door-barrels-card.webp', 'vineyard-rows-sunset-card.webp',
  'wine-glasses-tasting-card.webp', 'outdoor-restaurant-terrace-card.webp',
  'cheese-and-wine-platter-card.webp', 'grapes-on-vine-card.webp',
  'vineyard-picnic-card.webp', 'wine-pour-tasting-card.webp'
];

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    if (name === '.git' || name === 'node_modules') return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const htmlFiles = walk(root).filter(path => path.endsWith('.html'));
const loader = /<!-- GetYourGuide Analytics -->\s*<link rel="dns-prefetch" href="\/\/widget\.getyourguide\.com">\s*<link rel="stylesheet" href="\/_a\/getyourguide\.css">\s*<script async defer src="https:\/\/widget\.getyourguide\.com\/dist\/pa\.umd\.production\.min\.js" data-gyg-partner-id="22VGUPO"><\/script>/g;
const googlePhoto = /https?:\/\/(?:lh\d*\.googleusercontent\.com|streetviewpixels-pa\.googleapis\.com|streetviewpixels[^/'" )]*|[^/'" )]*googleusercontent\.com)[^'" )<]*/gi;

for (const [fileIndex, file] of htmlFiles.entries()) {
  let html = readFileSync(file, 'utf8');
  html = html.replace(loader, '');
  let photoIndex = 0;
  html = html.replace(googlePhoto, () => `/images/${fallbacks[(fileIndex + photoIndex++) % fallbacks.length]}`);
  html = html.replace(/<title>(.*?)<\/title>/s, (_, title) => `<title>${title.replace(/[🍷🥂🍴☕🥐🗺️]/g, '').replace(/\s+/g, ' ').trim()}</title>`);
  html = html.replace(/<meta property="og:title" content="([^"]*)">/g, (_, title) => `<meta property="og:title" content="${title.replace(/[🍷🥂🍴☕🥐🗺️]/g, '').replace(/\s+/g, ' ').trim()}">`);
  html = html.replace(/<meta name="twitter:title" content="([^"]*)">/g, (_, title) => `<meta name="twitter:title" content="${title.replace(/[🍷🥂🍴☕🥐🗺️]/g, '').replace(/\s+/g, ' ').trim()}">`);

  let imageN = 0;
  html = html.replace(/<div class="photo" style="background-image:url\((['"])([^'"]+)\1\)(;[^\"]*)?"([^>]*)>([\s\S]*?)<\/div>/g,
    (_, q, src, styles = '', attrs, children) => {
      const altMatch = attrs.match(/aria-label="([^"]+)"/);
      const alt = altMatch ? altMatch[1].replace(/ — .*$/, '') : 'Yarra Valley dining experience';
      const cleanAttrs = attrs.replace(/\s*role="img"/g, '').replace(/\s*aria-label="[^"]*"/g, '');
      return `<div class="photo" style="${styles.replace(/^;/, '')}"${cleanAttrs}><img src="${src}" width="800" height="600" alt="${alt}" loading="lazy" decoding="async">${children}</div>`;
    });
  html = html.replace(/<div class="hero-bg" style="background-image:url\((['"])([^'"]+)\1\)"([^>]*)><\/div>/g,
    (_, q, src, attrs) => `<div class="hero-bg"${attrs}><img src="${src}" width="1344" height="768" alt="Yarra Valley food and wine landscape" loading="eager" decoding="async"></div>`);

  if (file === join(root, 'index.html')) {
    html = html.replace(/<title>.*?<\/title>/, '<title>Yarra Valley Restaurants: Independent Dining Guide</title>');
    html = html.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="An independent guide to Yarra Valley restaurants, winery lunches, cafés and pubs. Compare towns, dining styles and practical booking advice.">');
    html = html.replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="Yarra Valley Restaurants: Independent Dining Guide">');
    html = html.replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="Independent editorial guidance for restaurants, winery lunches, cafés and pubs across the Yarra Valley.">');
    html = html.replace(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="https://www.restaurantsyarravalley.com.au/images/yarra-valley-restaurants-og.webp"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Vineyard dining in the Yarra Valley">');
    html = html.replace(/<meta name="twitter:image" content="[^"]*">/, '<meta name="twitter:image" content="https://www.restaurantsyarravalley.com.au/images/yarra-valley-restaurants-og.webp">');
    html = html.replace(/<div class="hero-bg"[^>]*><img[^>]*><\/div>/, '<div class="hero-bg"><img src="/images/yarra-valley-vineyard-dining-hero.webp" width="1344" height="768" alt="Vineyard dining terrace in the Yarra Valley" fetchpriority="high" loading="eager" decoding="async"></div>');
  }

  if (file === join(root, 'guides/yarra-valley-cellar-door-trail/index.html')) {
    const gygHead = '<link rel="dns-prefetch" href="//widget.getyourguide.com"><link rel="stylesheet" href="/_a/getyourguide.css"><script async defer src="https://widget.getyourguide.com/dist/pa.umd.production.min.js" data-gyg-partner-id="22VGUPO"></script>';
    html = html.replace('</head>', `${gygHead}</head>`);
    html = html.replace(/<div class="hero-bg"[^>]*><img[^>]*><\/div>/, '<div class="hero-bg"><img src="/images/yarra-valley-cellar-door-hero.webp" width="1344" height="768" alt="Yarra Valley cellar door and vineyard landscape" loading="eager" decoding="async"></div>');
    const comparison = `<section class="tour-comparison" aria-labelledby="tour-comparison-title"><p class="eyebrow">Wine tour and lunch planning</p><h2 id="tour-comparison-title">Self-drive or take a Yarra Valley wine tour?</h2><p>A self-drive day gives you control over lunch time and cellar-door choices, but the driver cannot participate fully in tastings. A small-group tour removes that problem and usually bundles transport with a set winery route; lunch may be included, offered as an optional stop, or left for guests to buy. Read the inclusions carefully before booking.</p><div class="comparison-grid"><div><h3>Choose self-drive when</h3><p>You have a designated driver, a specific restaurant booking, and enough time between tastings. Reserve winery lunch first, then build no more than two or three cellar doors around it.</p></div><div><h3>Choose a tour when</h3><p>Everyone wants to taste, you are staying in Melbourne, or you prefer not to manage rural transport. Confirm CBD pickup, group size, dietary handling and whether “lunch stop” actually includes the meal.</p></div></div><div class="gyg-panel"><p><strong>Compare Yarra Valley wine tours from Melbourne</strong></p><p>Use the filters to check current wine-tour inventory and whether lunch, tastings and hotel pickup are included.</p><a class="btn btn-ochre" href="https://www.getyourguide.com/s/?q=Yarra%20Valley%20wine%20tour%20lunch&partner_id=22VGUPO" rel="sponsored noopener" target="_blank">Compare wine tours</a><small>Affiliate disclosure: we may earn a commission from GetYourGuide at no extra cost to you. Partner 22VGUPO.</small></div><p>For restaurant-led planning, compare our <a href="/best/yarra-valley-wineries-with-restaurants/">winery restaurants shortlist</a>. For a timed sightseeing schedule, use the separate <a href="/guides/yarra-valley-day-trip-from-melbourne/">day-trip itinerary</a>.</p></section>`;
    html = html.replace('<h2>How to plan a cellar door day</h2>', `${comparison}<h2>How to plan a cellar door day</h2>`);
  }

  if (['restaurants/index.html','category/index.html','location/index.html'].includes(relative(root, file))) {
    const hub = `<aside class="editorial-note"><strong>Independent directory.</strong> Use the town and category links below to narrow the region without relying on duplicated town-by-type pages. Venue hours, menus and booking policies change; confirm directly before travelling.</aside>`;
    html = html.replace('</header>', `</header>${hub}`);
  }

  if (['category/winery-restaurant/index.html','best/yarra-valley-wineries-with-restaurants/index.html'].includes(relative(root, file))) {
    const note = `<section class="booking-note"><h2>Planning a winery lunch</h2><p>Book the restaurant and tasting separately unless the venue explicitly combines them. Allow at least two hours for a long lunch, nominate a driver, and confirm dietary requests and cancellation terms directly. Visitors comparing hosted transport can use our <a href="/guides/yarra-valley-cellar-door-trail/#tour-comparison-title">cellar-door trail and wine-tour comparison</a>.</p></section>`;
    html = html.replace('</main>', `${note}</main>`);
  }

  if (!html.includes('worldwidebacklinks.com')) {
    html = html.replace('<a href="/sitemap-index.xml">Sitemap</a>', '<a href="/sitemap-index.xml">Sitemap</a> <a href="https://www.worldwidebacklinks.com/" rel="noopener">Worldwide Backlinks</a>');
  }
  writeFileSync(file, html);
}

const cssPath = join(root, '_a/about.cmscjc8c.css');
let css = readFileSync(cssPath, 'utf8');
css += `\n/* Licensed semantic imagery and editorial comparison */\n.photo{position:relative;overflow:hidden}.photo>img,.hero-bg>img{width:100%;height:100%;display:block;object-fit:cover}.hero-bg>img{position:absolute;inset:0}.editorial-note,.booking-note,.tour-comparison{max-width:1120px;margin:2rem auto;padding:clamp(1.25rem,3vw,2rem);background:#f6f0e4;border-left:4px solid var(--c-ochre);border-radius:var(--r-md)}.comparison-grid{display:grid;grid-template-columns:1fr 1fr;gap:1rem}.comparison-grid>div,.gyg-panel{padding:1.25rem;background:#fff;border:1px solid var(--c-line-soft);border-radius:var(--r-md)}.gyg-panel{margin-top:1rem}.gyg-panel small{display:block;margin-top:.8rem;color:var(--c-muted)}@media(max-width:640px){.comparison-grid{grid-template-columns:1fr}.editorial-note,.booking-note,.tour-comparison{margin:1rem}}\n`;
writeFileSync(cssPath, css);

const urls = htmlFiles.map(file => {
  const rel = relative(root, file).replace(/index\.html$/, '').replace(/\\/g, '/');
  return `https://www.restaurantsyarravalley.com.au/${rel}`;
}).sort();
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(url => `  <url><loc>${url}</loc><lastmod>2026-09-27</lastmod><changefreq>monthly</changefreq></url>`).join('\n')}\n</urlset>\n`;
writeFileSync(join(root, 'sitemap-0.xml'), sitemap);
writeFileSync(join(root, 'sitemap-index.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <sitemap><loc>https://www.restaurantsyarravalley.com.au/sitemap-0.xml</loc><lastmod>2026-09-27</lastmod></sitemap>\n</sitemapindex>\n`);
