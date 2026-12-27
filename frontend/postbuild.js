const fs = require('node:fs')
const { origin, pages } = require('./src/pages.json')
const shell = fs.readFileSync('build/index.html', 'utf8')
const titleTag = '<title>FarmConnect</title>'
if (!shell.includes(titleTag)) throw new Error('Missing FarmConnect title in production shell')

fs.writeFileSync('build/app.html', shell.replace(titleTag, `${titleTag}<meta name="robots" content="noindex">`))
for (const [path, [title, description]] of Object.entries(pages)) {
  const url = origin + path
  const head = `<title>${title}</title>
    <meta name="description" content="${description}">
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="FarmConnect">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${origin}/farmconnect-share.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="FarmConnect: Crop guides, local weather and mandi prices">
    <meta name="twitter:card" content="summary_large_image">`
  fs.writeFileSync(`build${path === '/' ? '/index' : path}.html`, shell.replace(titleTag, head))
}
const urls = Object.keys(pages).map(path => `  <url><loc>${origin}${path}</loc></url>`).join('\n')
fs.writeFileSync('build/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>\n`)
fs.appendFileSync('build/robots.txt', `\nSitemap: ${origin}/sitemap.xml\n`)
