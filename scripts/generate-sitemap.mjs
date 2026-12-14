import { readFileSync, writeFileSync } from 'node:fs';
const values = {};
try { for (const line of readFileSync('.env', 'utf8').split('\n')) { const match = line.match(/^([A-Z_]+)=["']?(.*?)["']?$/); if (match) values[match[1]] = match[2]; } } catch {}
const base = 'https://magougroups.com';
const url = process.env.VITE_SUPABASE_URL || values.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || values.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('Sitemap generation requires public store connection settings');
const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const paths = ['/', '/products', '/about', '/contact', '/reviews', '/return-policy'];
for (let start = 0; ; start += 1000) {
  const response = await fetch(`${url}/rest/v1/products?select=id&order=id&offset=${start}&limit=1000`, { headers: { apikey: key }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Sitemap product read failed (${response.status})`);
  const products = await response.json();
  for (const product of products) paths.push(`/products/${encodeURIComponent(product.id)}`);
  if (products.length < 1000) break;
}
writeFileSync('public/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(path => `<url><loc>${escape(base + path)}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`Sitemap contains ${paths.length} pages`);
