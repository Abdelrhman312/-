import { readFile, writeFile } from 'node:fs/promises';

// The site URL and business facts live in the JSON block in index.html.
// Run `node generate-seo.mjs` after editing that block to refresh static SEO files.
const indexPath = new URL('./index.html', import.meta.url);
let html = await readFile(indexPath, 'utf8');
const configMatch = html.match(/<script type="application\/json" id="site-config">([\s\S]*?)<\/script>/);
if (!configMatch) throw new Error('Could not find the site-config JSON block in index.html');
const config = JSON.parse(configMatch[1]);
const siteUrl = String(config.siteUrl || '').replace(/\/+$/, '');
if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(siteUrl)) {
  throw new Error('Set siteUrl in the site-config block to an HTTPS production domain before generating SEO files.');
}

const hasValue = value => value != null && String(value).trim() !== '' && !String(value).trim().startsWith('TODO:');
const absoluteImage = `${siteUrl}${config.image || '/og-image.jpg'}`;
const business = {
  '@context': 'https://schema.org',
  '@type': 'ElectricalContractor',
  name: config.name,
};
if (hasValue(config.telephone)) business.telephone = config.telephone;
if (hasValue(config.address)) {
  business.address = {
    '@type': 'PostalAddress',
    streetAddress: config.address,
    addressCountry: 'EG',
  };
}
if (hasValue(config.openingHours)) business.openingHours = config.openingHours;
if (hasValue(config.areaServed)) business.areaServed = config.areaServed;
business.url = `${siteUrl}/`;
business.image = absoluteImage;

html = html.replace(/(<link rel="canonical" href=")[^"]*(">)/, `$1${siteUrl}/$2`);
html = html.replace(/(<meta property="og:url" content=")[^"]*(">)/, `$1${siteUrl}/$2`);
html = html.replace(/(<meta property="og:image" content=")[^"]*(">)/, `$1${absoluteImage}$2`);
html = html.replace(/(<script type="application\/ld\+json" id="local-business-schema">)[\s\S]*?(<\/script>)/, `$1${JSON.stringify(business)}$2`);
for (const [key, value] of Object.entries(config.counters || {})) {
  const match = html.match(new RegExp(`(<b data-counter="${key}" data-final=")[^"]*(">)[^<]*(<\\/b>)`));
  if (!match) continue;
  const finalValue = Number(value);
  const confirmed = hasValue(value) && Number.isFinite(finalValue) && finalValue >= 0;
  const text = confirmed ? String(finalValue) : 'قيد التأكيد';
  html = html.replace(match[0], `${match[1]}${confirmed ? finalValue : 'TODO'}${match[2]}${text}${match[3]}`);
}

await writeFile(indexPath, html, 'utf8');
await writeFile(new URL('./robots.txt', import.meta.url), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`, 'utf8');
await writeFile(new URL('./sitemap.xml', import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}/</loc></url>\n</urlset>\n`, 'utf8');
console.log(`Generated canonical/JSON-LD metadata, robots.txt and sitemap.xml for ${siteUrl}`);
