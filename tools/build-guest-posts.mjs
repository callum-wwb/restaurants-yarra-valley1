// Builds the /blog/ guest post pages from plain-text sources in content/blog/,
// using an existing guide page as the layout template (header, footer, styles).
// Run from the repo root: node tools/build-guest-posts.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const SITE = 'https://www.restaurantsyarravalley.com.au';
const CID = 'data-astro-cid-2u677oxp';

const posts = [
  {
    slug: 'key-considerations-for-a-successful-kitchen-renovation',
    title: 'Key Considerations for a Successful Kitchen Renovation',
    seoTitle: 'Key Considerations for a Successful Kitchen Renovation | Guest Post',
    description: 'Planning a kitchen renovation? Budget, layout, materials, lighting, storage, appliances, sustainability and permits: the key steps to get right before work begins.',
    date: '2026-12-07',
    author: 'Guest contributor',
    hero: '/images/blog/kitchen-renovation-hero.jpg',
    heroW: 1600, heroH: 1067,
    heroAlt: 'Bright renovated kitchen with a white island bench, pendant lights and timber floors',
    // Images placed where they appear in the source document (by blank marker order).
    images: [
      null, // first image in the doc is used as the hero
      { src: '/images/blog/kitchen-renovation-layout.jpg', w: 1200, h: 800, alt: 'Open-plan kitchen with a long island bench, bar stools and recessed lighting' },
    ],
    // First occurrence of each phrase becomes a link.
    links: [{ text: 'kitchen renovator in Sydney', href: 'https://jonathan-homes.com.au/kitchen-renovations/' }],
  },
];

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fmtDate = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const template = readFileSync(join(root, 'guides/romantic-yarra-valley/index.html'), 'utf8');
const styleStart = template.indexOf('<link rel="stylesheet"');
const headerToMain = template.slice(template.indexOf('</head>'), template.indexOf('<main id="main">'));
const footer = template.slice(template.indexOf('</main>'));

function head({ title, description, url, image, imageAlt, type, ld }) {
  const gtag = template.slice(template.indexOf('<!-- Performance -->'), template.indexOf('<!-- Structured data -->'));
  const websiteLd = template.match(/<script type="application\/ld\+json">\{"@context":"https:\/\/schema.org","@type":"WebSite".*?<\/script>/)[0];
  return `<!DOCTYPE html><html lang="en-AU"> <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${url}"><link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="alternate icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="mask-icon" href="/favicon.svg" color="#1f3a2e"><link rel="manifest" href="/site.webmanifest"><meta name="theme-color" content="#1f3a2e"><!-- OpenGraph --><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="${type}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}${image}"><meta property="og:image:alt" content="${esc(imageAlt)}"><meta property="og:site_name" content="Restaurants Yarra Valley"><meta property="og:locale" content="en_AU"><!-- Twitter --><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${SITE}${image}">${gtag}<!-- Structured data -->${websiteLd}${ld.map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('')}${template.slice(styleStart, template.indexOf('</head>'))}`;
}

const crumbs = items => `<nav class="breadcrumbs" aria-label="Breadcrumb"> ${items.map(([n, h]) => (h ? `<a href="${h}">${esc(n)}</a>` : `<span>${esc(n)}</span>`)).join('<span class="sep" aria-hidden="true">›</span>')} </nav>`;
const crumbLd = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([n, h], i) => ({ '@type': 'ListItem', position: i + 1, name: n, ...(h ? { item: SITE + h } : {}) })) });

function body(post) {
  const lines = readFileSync(join(root, 'content/blog', post.slug + '.txt'), 'utf8').replace(/^﻿/, '').split(/\r?\n/).map(l => l.trim());
  let imgIdx = 0, prevBlank = false;
  const linked = new Set();
  const out = [];
  for (const line of lines.slice(1)) { // first line is the title
    if (!line) {
      if (!prevBlank) { const img = post.images[imgIdx++]; if (img) out.push(`<figure style="margin:1.6rem 0"><img src="${img.src}" width="${img.w}" height="${img.h}" alt="${esc(img.alt)}" loading="lazy" decoding="async" style="width:100%;height:auto;border-radius:8px"></figure>`); }
      prevBlank = true; continue;
    }
    prevBlank = false;
    const isHeading = !/[.!?:]$/.test(line) && line.split(' ').length <= 10;
    if (isHeading) { out.push(`<h2 id="${slugify(line)}" ${CID}>${esc(line)}</h2>`); continue; }
    let html = esc(line);
    for (const l of post.links) {
      if (linked.has(l.text)) continue;
      if (html.includes(l.text)) { html = html.replace(l.text, `<a href="${l.href}" target="_blank" rel="noopener">${l.text}</a>`); linked.add(l.text); }
    }
    out.push(`<p ${CID}>${html}</p>`);
  }
  const words = lines.join(' ').split(/\s+/).length;
  return { html: out.join('\n'), minutes: Math.max(1, Math.round(words / 220)) };
}

for (const post of posts) {
  const url = `${SITE}/blog/${post.slug}/`;
  const { html, minutes } = body(post);
  post.minutes = minutes;
  const trail = [['Home', '/'], ['Guest posts', '/blog/'], [post.title]];
  const ld = [
    { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title, description: post.description, author: { '@type': 'Person', name: post.author }, publisher: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'Restaurants Yarra Valley', logo: { '@type': 'ImageObject', url: `${SITE}/logo.svg` } }, datePublished: post.date, dateModified: post.date, image: SITE + post.hero, mainEntityOfPage: { '@type': 'WebPage', '@id': url } },
    crumbLd(trail),
  ];
  const page = head({ title: post.seoTitle, description: post.description, url, image: post.hero, imageAlt: post.heroAlt, type: 'article', ld })
    + headerToMain
    + `<main id="main"> <section class="hero" ${CID}> <div class="hero-bg" ${CID}><img fetchpriority="high" src="${post.hero}" width="${post.heroW}" height="${post.heroH}" alt="${esc(post.heroAlt)}" loading="eager" decoding="async"></div> <div class="hero-overlay" ${CID}></div> <div class="container" ${CID}> ${crumbs(trail)} <p class="eyebrow" style="color:var(--c-ochre-light)" ${CID}>Guest post · ${minutes} min read</p> <h1 ${CID}>${esc(post.title)}</h1> <p class="lede" style="color:var(--c-cream);max-width:760px" ${CID}>${esc(post.description)}</p> </div> </section>`
    + `<article class="container container-narrow" style="padding-top:var(--s-7);padding-bottom:var(--s-8)" ${CID}> <p class="meta" style="margin-bottom:var(--s-5);color:var(--c-muted, #6b6b6b)">Written by a guest contributor · Published <time datetime="${post.date}">${fmtDate(post.date)}</time></p> <div class="prose" ${CID}>\n${html}\n<p ${CID} style="font-size:.95rem;font-style:italic;margin-top:2rem">This is a guest post. The views expressed are the author's own and not necessarily those of Restaurants Yarra Valley.</p> </div> </article>  `
    + footer;
  mkdirSync(join(root, 'blog', post.slug), { recursive: true });
  writeFileSync(join(root, 'blog', post.slug, 'index.html'), page);
}

// Index page
const indexUrl = `${SITE}/blog/`;
const indexDesc = 'Guest posts from contributors to Restaurants Yarra Valley, covering home, lifestyle and travel topics.';
const cards = posts.map(p => `<a href="/blog/${p.slug}/" class="listing-card"> <div class="photo" style=""><img src="${p.hero}" width="800" height="600" alt="${esc(p.heroAlt)}" loading="lazy" decoding="async"></div> <div class="body"> <p class="meta" style="margin-bottom:6px">Guest post · ${p.minutes} min read</p> <h3 class="name">${esc(p.title)}</h3> <p class="blurb">${esc(p.description)}</p> </div> </a>`).join('');
const indexTrail = [['Home', '/'], ['Guest posts']];
const indexPage = head({ title: 'Guest Posts | Restaurants Yarra Valley', description: indexDesc, url: indexUrl, image: posts[0].hero, imageAlt: 'Restaurants Yarra Valley guest posts', type: 'website', ld: [crumbLd(indexTrail)] })
  + headerToMain
  + `<main id="main">  <div class="container"> ${crumbs(indexTrail)} <header style="margin:var(--s-5) 0 var(--s-6)"> <p class="eyebrow">Guest posts</p> <h1>Guest posts</h1> <p class="lede">${esc(indexDesc)}</p> </header> <div class="card-grid"> ${cards} </div> <p style="margin:var(--s-7) 0 var(--s-8)">Interested in contributing? <a href="/contact/">Get in touch</a>.</p> </div> `
  + footer;
mkdirSync(join(root, 'blog'), { recursive: true });
writeFileSync(join(root, 'blog', 'index.html'), indexPage);
console.log(`Built ${posts.length} guest post(s) and /blog/ index.`);
