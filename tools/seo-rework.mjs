// SEO clean-up pass over the static site. Safe to re-run: every step is idempotent.
// Usage: node tools/seo-rework.mjs
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';

const root = process.cwd();
const SITE = 'https://www.restaurantsyarravalley.com.au';
const TODAY = new Date().toISOString().slice(0, 10);

// Duplicate listings: the duplicate's canonical points at the main page and it leaves the sitemap.
const duplicates = {
  'restaurants/warburton-ellen-cottage-nwalk-to-iga-river-walk-local-restaurants-n/':
    'restaurants/warburton-ellen-cottage-walk-to-iga-river-walk-and-local-restaurants/',
  'restaurants/yarra-fox-farm-farmstay-in-the-heart-of-the-yarra-valley-winery-region-dixons-creek/':
    'restaurants/yarra-fox-farm-farmstay-in-the-heart-of-the-yarra-valley-winery-region/',
};

// Listings whose scraped names were cut off mid-phrase in the title.
const titleFixes = {
  'restaurants/warburton-ellen-cottage-nwalk-to-iga-river-walk-local-restaurants-n/': 'Warburton Ellen Cottage | Stay & Dine in Warburton',
  'restaurants/warburton-ellen-cottage-walk-to-iga-river-walk-and-local-restaurants/': 'Warburton Ellen Cottage | Stay & Dine in Warburton',
  'restaurants/yarra-fox-farm-farmstay-in-the-heart-of-the-yarra-valley-winery-region/': 'Yarra Fox Farm Farmstay | Dixons Creek, Yarra Valley',
  'restaurants/yarra-fox-farm-farmstay-in-the-heart-of-the-yarra-valley-winery-region-dixons-creek/': 'Yarra Fox Farm Farmstay | Dixons Creek, Yarra Valley',
  'restaurants/tarrawarra-yarra-valley-winery-restaurant-and-cellar-door/': 'TarraWarra Winery Restaurant & Cellar Door | Yarra Glen',
  'restaurants/de-bortoli-wines-yarra-valley-cellar-door-and-restaurant/': 'De Bortoli Wines Cellar Door & Restaurant | Dixons Creek',
  'restaurants/spectacular-yarra-valley-wineries-gin-distilleries-restaurants-on-the-doorstep/': 'Healesville Stay near Wineries & Restaurants | Yarra Valley',
};

const descFixes = {
  'guides/romantic-yarra-valley/': 'The Yarra Valley\'s most romantic restaurants, cellar doors and stays, from hatted dining to fireplace pubs and mountain retreats. Your date night guide.',
  'location/dandenong-ranges/': 'Dining in the Dandenong Ranges near the Yarra Valley: tea rooms, cafés and village restaurants in Olinda, Sassafras and Mount Dandenong.',
};

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    if (name.startsWith('.') || name === 'node_modules') return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const decode = s => s.replace(/&amp;|&#38;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;|&#34;/g, '"');
const encodeAttr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const abs = u => (typeof u === 'string' && u.startsWith('/') && !u.startsWith('//') ? SITE + u : u);

function clip(text, max = 158) {
  if (text.length <= max) return text;
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [];
  let out = '';
  for (const s of sentences) {
    if ((out + s).trim().length > max) break;
    out += s;
  }
  if (out.trim().length >= 90) return out.trim();
  const cut = text.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:—-]+$/, '').trim() + '…';
}

// "11AMto4PM" / "12to3PM,5to9PM" / "Open24hours" -> ["11:00-16:00", ...]
function to24(t, fallbackSuffix) {
  const m = t.match(/^(\d{1,2})(?::(\d{2}))?(AM|PM)?$/);
  if (!m) return null;
  let h = +m[1];
  const min = m[2] || '00';
  const suffix = m[3] || fallbackSuffix;
  if (suffix === 'PM' && h < 12) h += 12;
  if (suffix === 'AM' && h === 12) h = 0;
  return { h, min, text: `${String(h).padStart(2, '0')}:${min}` };
}
function convertRange(range) {
  if (/^open24hours$/i.test(range)) return '00:00-23:59';
  const [a, b] = range.split('to');
  if (!a || !b) return null;
  const end = to24(b);
  if (!end) return null;
  let start = to24(a, /AM|PM/.test(a) ? undefined : b.match(/AM|PM/)?.[0]);
  // "11to2PM" style: when borrowing the end suffix makes the start later than the end, it was AM.
  if (start && !/AM|PM/.test(a) && start.h > end.h && start.h >= 12) start = to24(a, 'AM');
  if (start && start.h === 0 && !/AM|PM/.test(a) && a.startsWith('12')) start = to24(a, 'PM');
  return start ? `${start.text}-${end.text}` : null;
}
function fixHours(list) {
  const out = [];
  for (const entry of list) {
    const m = String(entry).match(/^([A-Z][a-z](?:-[A-Z][a-z])?) (.+)$/);
    if (!m) { out.push(entry); continue; }
    if (/^\d\d:\d\d-\d\d:\d\d$/.test(m[2])) { out.push(entry); continue; }
    if (/closed/i.test(m[2])) continue;
    for (const r of m[2].split(',')) {
      const c = convertRange(r.trim());
      if (c) out.push(`${m[1]} ${c}`);
    }
  }
  return out;
}

const organization = {
  '@type': 'Organization',
  '@id': `${SITE}/#organization`,
  name: 'Restaurants Yarra Valley',
  url: `${SITE}/`,
  logo: `${SITE}/logo.svg`,
};

function fixJsonLd(data) {
  if (Array.isArray(data)) return data.map(fixJsonLd);
  if (!data || typeof data !== 'object') return data;
  if (data['@type'] === 'WebSite') {
    // The site has no /search/ page, so the SearchAction pointed at a 404.
    delete data.potentialAction;
    data['@id'] = `${SITE}/#website`;
    data.url = `${SITE}/`;
    data.inLanguage = 'en-AU';
    data.publisher = organization;
  }
  for (const [k, v] of Object.entries(data)) {
    if (k === 'image' || k === 'logo' || k === 'thumbnailUrl') {
      data[k] = Array.isArray(v) ? v.map(abs) : typeof v === 'string' ? abs(v) : fixJsonLd(v);
    } else if (k === 'item' || k === 'url') {
      data[k] = abs(v);
    } else if (k === 'openingHours' && Array.isArray(v)) {
      const hours = fixHours(v);
      if (hours.length) data[k] = hours; else delete data[k];
    } else if (typeof v === 'object') {
      data[k] = fixJsonLd(v);
    }
  }
  return data;
}

function restaurantDescription(html) {
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(m => { try { return JSON.parse(m[1]); } catch { return null; } })
    .find(d => d && typeof d['@id'] === 'string' && d['@id'].endsWith('#listing'));
  const eyebrow = html.match(/<p class="eyebrow">([^<]*) · ([^<]*)<\/p>\s*<h1>/);
  if (!ld || !eyebrow) return null;
  const name = decode(ld.name).replace(/\\n/g, ' ').replace(/\s+/g, ' ').replace(/[.,\s]+$/, '').trim();
  const type = decode(eyebrow[1]).trim().toLowerCase();
  const town = decode(eyebrow[2]).trim();
  const article = /^[aeiou]/.test(type) ? 'an' : 'a';
  let text = `${name} is ${article} ${type} in ${town}, Yarra Valley`;
  const known = (ld.description || '').match(/known for (.+?)\.?$/);
  if (known) text += `, known for ${known[1].replace(/,\s*([^,]+)$/, ' and $1')}`;
  text += '.';
  const r = ld.aggregateRating;
  if (r && r.ratingValue && r.reviewCount >= 5) text += ` Rated ${r.ratingValue}★ from ${r.reviewCount} reviews.`;
  const extra = ' See opening hours, address, phone and directions.';
  const shortExtra = ' See hours and directions.';
  if ((text + extra).length <= 158) text += extra;
  else if ((text + shortExtra).length <= 158) text += shortExtra;
  if (name.length > 60) return null; // fall back to generic clean-up for oddly long scraped names
  return clip(text);
}

function cleanDescription(desc, urlPath) {
  let d = decode(desc);
  // Guides are about planning a trip, not booking a single table.
  if (urlPath.startsWith('guides/')) d = d.replace('Compare menus and book your table.', 'Plan your Yarra Valley visit.');
  d = d.replace(/\s*Independent Yarra Valley dining tips\b.*$/, '');
  // Remove the stock CTA when the description already has its own call to action.
  if (/Compare menus and book your table\./.test(d)) {
    const without = d.replace(/\s*Compare menus and book your table\./, '');
    if (/\b(book|Compare|plan your visit)\b/i.test(without)) d = without;
  }
  d = d.replace(/\s+/g, ' ').trim();
  if (!/[.!?…]$/.test(d)) d += '.';
  return clip(d);
}

function altFromContext(html, index) {
  const after = html.slice(index, index + 900);
  const h = after.match(/<h[2-6][^>]*>([\s\S]*?)<\/h[2-6]>/);
  if (!h) return '';
  const text = decode(h[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
  return text ? `${text}, Yarra Valley` : '';
}

const htmlFiles = walk(root).filter(p => p.endsWith('.html'));
const sitemapPages = [];

for (const file of htmlFiles) {
  const rel = relative(root, file).replace(/\\/g, '/');
  const urlPath = rel === 'index.html' ? '' : rel.replace(/index\.html$/, '');
  let html = readFileSync(file, 'utf8');
  const original = html;
  const is404 = rel === '404.html';

  // Titles
  html = html.replace(/<title>([\s\S]*?)<\/title>/, (m, t) => {
    let title = titleFixes[urlPath] ? encodeAttr(titleFixes[urlPath]) : t.replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim();
    title = title.replace(/^([^|]+\| [^|]+ in [^|]+) \| Yarra Valley$/, '$1, Yarra Valley');
    if (!is404 && decode(title).length < 35 && !/yarra/i.test(title)) title += / in [^|]+$/.test(title) ? ', Yarra Valley' : ' | Yarra Valley';
    return `<title>${title}</title>`;
  });
  const title = html.match(/<title>([\s\S]*?)<\/title>/)[1];
  html = html.replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${title}">`);
  html = html.replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${title}">`);

  // Descriptions
  const descMatch = html.match(/<meta name="description" content="([^"]*)">/);
  if (descMatch && !is404) {
    let desc = descFixes[urlPath]
      || (rel.startsWith('restaurants/') && rel !== 'restaurants/index.html' ? restaurantDescription(html) : null)
      || cleanDescription(descMatch[1], urlPath);
    desc = encodeAttr(desc);
    html = html.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${desc}">`);
    html = html.replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${desc}">`);
    html = html.replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${desc}">`);
  }

  // Canonical for duplicate listings
  if (duplicates[urlPath]) {
    html = html.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${SITE}/${duplicates[urlPath]}">`);
  }

  // Social images: absolute URLs, and the same image for OpenGraph and Twitter.
  const og = html.match(/<meta property="og:image" content="([^"]*)">/);
  if (og) {
    const img = abs(og[1]);
    html = html.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${img}">`);
    html = html.replace(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${img}">`);
    if (!html.includes('og:image:alt')) {
      html = html.replace(/(<meta property="og:image" content="[^"]*">)/, `$1<meta property="og:image:alt" content="${title}">`);
    }
  }

  // Structured data
  html = html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (m, json) => {
    try {
      const data = fixJsonLd(JSON.parse(json));
      return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
    } catch { return m; }
  });

  // Visible scraped "\n" artefacts in headings and text
  html = html.replace(/(<h1>[^<]*)<\/h1>/, (m, h) => m.replace(/\s*\\n\s*/g, ' ').replace(/ ,/g, ','));
  html = html.replace(/ \\n /g, ' ');

  // Generic image alt text: describe the card the image belongs to.
  html = html.replace(/<img\b[^>]*alt="Yarra Valley dining experience"[^>]*>/g, (tag, offset) => {
    const alt = altFromContext(html, offset + tag.length);
    return tag.replace('alt="Yarra Valley dining experience"', `alt="${encodeAttr(alt)}"`);
  });
  html = html.replace(/(<div class="hero-bg"[^>]*>)<img\b(?![^>]*fetchpriority)([^>]*loading="eager")/g, '$1<img fetchpriority="high"$2');

  // Footer link to a page that doesn't exist
  html = html.replace(/\s*<a href="\/terms\/">Terms<\/a>/g, '');

  if (html !== original) writeFileSync(file, html);

  const robotsNoindex = /<meta name="robots" content="[^"]*noindex/.test(html);
  if (!is404 && !robotsNoindex && !duplicates[urlPath]) sitemapPages.push(urlPath);
}

// Sitemap
sitemapPages.sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b)));
const priority = p => (p === '' ? '1.0' : /^(restaurants|location|category|best|guides)\/$/.test(p) ? '0.9' : /^restaurants\//.test(p) ? '0.6' : '0.8');
const urls = sitemapPages.map(p => `  <url><loc>${SITE}/${p}</loc><lastmod>${TODAY}</lastmod><priority>${priority(p)}</priority></url>`);
writeFileSync(join(root, 'sitemap-0.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
writeFileSync(join(root, 'sitemap-index.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <sitemap><loc>${SITE}/sitemap-0.xml</loc><lastmod>${TODAY}</lastmod></sitemap>\n</sitemapindex>\n`);
console.log(`Processed ${htmlFiles.length} HTML files; sitemap has ${urls.length} URLs.`);
