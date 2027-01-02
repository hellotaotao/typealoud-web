import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { landingPages, pageLocales, pageMetadata, renderDocument, renderSitemap, sitePages, structuredData } from './site-pages.mjs';
const template = '<!doctype html><html lang="en"><head><title>Home</title><meta name="description" content="Home copy"/><meta property="og:title" content="Home"/><meta property="og:description" content="Home"/><link rel="canonical" href="https://typealoud.app/"/><script type="module" src="/assets/index.js"></script><link rel="stylesheet" href="/assets/index.css"></head><body><div id="root"></div></body></html>';
test('renders unique self-canonical documents with complete server HTML and reusable assets', () => {
  for(const page of ['updates','changelog']) {
    const html = renderDocument(template, '<main><h1>Real content</h1></main>', page);
    assert.ok(html.includes(`<link rel="canonical" href="https://typealoud.app/${page}"`));
    assert.ok(html.includes('data-prerendered="true"'));
    assert.ok(html.includes('<main><h1>Real content</h1></main>'));
    assert.ok(html.includes('/assets/index.css'));
    assert.ok(html.includes('/assets/index.js'));
    assert.ok(html.includes(`<meta property="og:url" content="https://typealoud.app/${page}"`));
    assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
    assert.ok(!html.includes('Home copy'));
  }
  assert.notEqual(pageMetadata('updates').title,pageMetadata('changelog').title);
});
test('rejects unknown routes and missing root rather than silently producing empty pages', () => {
  assert.throws(()=>pageMetadata('unknown'));
  assert.throws(()=>renderDocument('<html></html>', '<main/>', 'updates'));
});
test('sitemap exposes homepage and both independent views without artificial dates', () => {
  const xml = renderSitemap();
  for(const url of ['https://typealoud.app/','https://typealoud.app/updates','https://typealoud.app/changelog']) assert.ok(xml.includes(`<loc>${url}</loc>`));
  assert.ok(!xml.includes('<lastmod>'));
});

test('serves language-specific metadata documents with reciprocal alternatives', () => {
  for (const page of ['home','download','updates','changelog','privacy']) {
    for (const locale of ['en','zh']) {
      const meta = pageMetadata(page,locale);
      const path = `${locale === 'zh' ? '/zh' : ''}${page === 'home' ? '' : `/${page}`}` || '/';
      assert.equal(meta.url, `https://typealoud.app${path}`);
      const html = renderDocument(template,'<main>Localized content</main>',page,locale);
      assert.ok(html.includes(`<html lang="${locale === 'zh' ? 'zh-CN' : 'en'}"`));
      assert.ok(html.includes(`rel="canonical" href="${meta.url}"`));
      for (const language of ['en','zh-CN','x-default']) assert.ok(html.includes(`hreflang="${language}"`));
      assert.equal((html.match(/hreflang=/g)||[]).length,3);
      assert.ok(html.includes(locale === 'zh' ? 'og:locale" content="zh_CN' : 'og:locale" content="en_US'));
      assert.equal((html.match(/<title>/g)||[]).length,1);
    }
    assert.notEqual(pageMetadata(page,'zh').title,pageMetadata(page,'en').title);
  }
  assert.throws(()=>pageMetadata('home','fr'));
});
test('sitemap includes every language each page is written in', () => {
  const sitemap = renderSitemap();
  assert.equal((sitemap.match(/<loc>/g)||[]).length,10 + landingPages.reduce((sum,page) => sum + pageLocales(page.id).length,0));
  assert.deepEqual(pageLocales('dragon-mac-alternative'),['en']);
  assert.deepEqual(pageLocales('best-chinese-voice-input-mac'),['zh']);
  assert.ok(!sitemap.includes('/zh/dragon-mac-alternative'));
  for (const path of ['/zh','/zh/updates','/zh/changelog','/privacy','/zh/privacy']) assert.ok(sitemap.includes(`<loc>https://typealoud.app${path}</loc>`));
});
test('landing pages have unique localized metadata and FAQ structured data that survives embedding', () => {
  assert.equal(new Set(sitePages.map(({title}) => title)).size, sitePages.length);
  assert.equal(new Set(sitePages.map(({description}) => description)).size, sitePages.length);
  for (const {id} of landingPages) {
    for (const locale of pageLocales(id)) {
      const meta = pageMetadata(id,locale);
      assert.equal(meta.url, `https://typealoud.app${locale === 'zh' ? '/zh' : ''}/${id}`);
      const data = structuredData(id,locale);
      const [faq, breadcrumbs] = data['@graph'];
      assert.equal(faq['@type'],'FAQPage');
      assert.ok(faq.mainEntity.length >= 3);
      for (const {acceptedAnswer} of faq.mainEntity) assert.ok(!/\]\(/.test(acceptedAnswer.text), 'FAQ answers must not leak link markup');
      assert.equal(breadcrumbs['@type'],'BreadcrumbList');
      assert.equal(breadcrumbs.itemListElement.at(-1).item, meta.url);
      const html = renderDocument(template,'<main>Landing</main>',id,locale);
      const embedded = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
      assert.deepEqual(JSON.parse(embedded),data);
    }
  }
  assert.equal(structuredData('home')['@type'],'SoftwareApplication');
  assert.equal(structuredData('updates'),null);
});
test('a one-language page links only its own language and is the x-default', () => {
  const html = renderDocument(template,'<main>Landing</main>','best-chinese-voice-input-mac','zh');
  assert.equal((html.match(/hreflang=/g)||[]).length,2);
  assert.ok(html.includes('hreflang="x-default" href="https://typealoud.app/zh/best-chinese-voice-input-mac"'));
  assert.ok(!html.includes('og:locale:alternate'));
  assert.throws(()=>pageMetadata('best-chinese-voice-input-mac','en'));
});
test('every redirect of a removed page lands on a published page and replaces no published one', () => {
  const {redirects} = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url),'utf8'));
  const published = new Set(sitePages.map(({path}) => path));
  for (const {source,destination,permanent} of redirects.filter(({source}) => !source.startsWith('/download/'))) {
    assert.equal(permanent,true,source);
    assert.ok(published.has(destination),`${source} -> ${destination}`);
    assert.ok(!published.has(source),`${source} is still published`);
  }
});
test('large files under /download/ are sent to R2 with redirects that can be undone', () => {
  const {redirects} = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url),'utf8'));
  assert.deepEqual(redirects.filter(({source}) => source.startsWith('/download/')), [
    {source: '/download/models/:path*', destination: 'https://models.typealoud.app/models/:path*', permanent: false},
    {source: '/download/runtime/:path*', destination: 'https://models.typealoud.app/runtime/:path*', permanent: false},
    {source: '/download/releases/:tag(v[^/]+)/:file', destination: 'https://models.typealoud.app/releases/:tag/:file', permanent: false},
  ]);
});
test('fixed platform download rewrites precede the wildcard rewrite, which serves the small manifests from R2', () => {
  const {rewrites} = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url),'utf8'));
  const wildcardIndex = rewrites.findIndex(rule => rule.source === '/download/:path*');
  assert.ok(wildcardIndex >= 0);
  assert.equal(rewrites[wildcardIndex].destination, 'https://models.typealoud.app/:path*');
  for (const [source, destination] of [
    ['/download/mac', '/api/download?platform=macos'],
    ['/download/macos', '/api/download?platform=macos'],
    ['/download/windows', '/api/download?platform=windows'],
    ['/download/linux', '/api/download?platform=linux'],
  ]) {
    const index = rewrites.findIndex(rule => rule.source === source && rule.destination === destination);
    assert.ok(index >= 0 && index < wildcardIndex, `${source} must come before /download/:path*`);
  }
});
