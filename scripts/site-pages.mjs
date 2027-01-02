import { readFileSync } from 'node:fs';

export const siteUrl = 'https://typealoud.app';
export const landingPages = JSON.parse(readFileSync(new URL('../src/content/landingPages.json', import.meta.url), 'utf8')).pages;
const metadata = {
  en: {
    download: {
      title: 'Download TypeAloud for Mac, Windows and Linux',
      description: 'Every TypeAloud installer in one place, with steps: macOS, Windows from Microsoft Store or an installer, and Linux deb, rpm and AppImage for x64 and ARM64.',
    },
    home: {
      title: 'TypeAloud | Free Offline Voice Typing for Mac & Windows',
      description: 'Free local dictation for macOS and Windows, without an account or subscription. Optional cloud text polishing uses your own API key.',
    },
    updates: {
      title: 'TypeAloud product highlights — Milestones in local transcription',
      description: 'Explore the important changes in TypeAloud: local transcription, live dictation, recording recovery and model choice, with the versions that introduced them.',
    },
    changelog: {
      title: 'TypeAloud changelog — Complete version history and release notes',
      description: 'Browse every published TypeAloud release by version and date, with original release notes, fixes, improvements and links to the source.',
    },
    privacy: {
      title: 'TypeAloud privacy policy — Every connection the app makes',
      description: 'What TypeAloud keeps on your computer, every network connection the app makes, and exactly what its anonymous usage statistics contain.',
    },
  },
  zh: {
    download: {
      title: '下载 TypeAloud：Mac、Windows、Linux 安装方法',
      description: 'TypeAloud 全部安装包和安装步骤：macOS，Windows 微软商店或安装包，以及 Linux 的 deb、rpm、AppImage（x64 和 ARM64）。',
    },
    home: {
      title: 'TypeAloud：免费离线语音输入法，支持 macOS 和 Windows',
      description: '在 macOS 和 Windows 上开口输入，支持中英混说，可输出简体或繁体。本地听写免费，无需账号或订阅。可选云端文字润色使用你自己的 API key。',
    },
    updates: {
      title: 'TypeAloud 重要更新 — 本地语音转写的主要进展',
      description: '了解 TypeAloud 的重要更新：本地转写、实时听写、录音恢复与模型选择，以及这些功能首次引入和后续完善的版本。',
    },
    changelog: {
      title: 'TypeAloud 更新日志 — 完整版本历史与发布说明',
      description: '按版本与日期查看 TypeAloud 的完整发布记录，了解新增功能、改进与修复，并追溯原始发布说明。',
    },
    privacy: {
      title: 'TypeAloud 隐私说明 — App 发起的每一种连接',
      description: 'TypeAloud 哪些内容只留在你的电脑上，App 会发起哪些网络连接，以及匿名使用统计具体包含什么。',
    },
  },
};
for (const landing of landingPages) {
  // A landing page written for one language's readers has only that language's copy.
  for (const locale of ['en','zh']) if (landing[locale]) metadata[locale][landing.id] = {title:landing[locale].title, description:landing[locale].description};
}
const pageIds = ['home','download','updates','changelog','privacy',...landingPages.map(({id}) => id)];

export function pageMetadata(page, locale = 'en') {
  if (!Object.hasOwn(metadata, locale) || !Object.hasOwn(metadata[locale], page)) throw new Error(`Unknown page or locale: ${page}/${locale}`);
  const path = `${locale === 'zh' ? '/zh' : ''}${page === 'home' ? '' : `/${page}`}` || '/';
  return {...metadata[locale][page], path, url:`${siteUrl}${path}`, lang:locale === 'zh' ? 'zh-CN' : 'en', ogLocale:locale === 'zh' ? 'zh_CN' : 'en_US'};
}
export const pageLocales = page => ['en','zh'].filter(locale => Object.hasOwn(metadata[locale], page));
export const sitePages = ['en','zh'].flatMap(locale => pageIds.filter(page => pageLocales(page).includes(locale)).map(page => ({page,locale,...pageMetadata(page,locale)})));

const escape = value => value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const plainText = value => value.replace(/\[([^\]]+)\]\([a-z0-9-]+(?:#[a-z0-9-]+)?\)|`([^`]+)`/g, (_, label, code) => code ?? label);
// Structured data mirrors visible page content: the app on the home page; the FAQ and breadcrumb trail on landing pages.
export function structuredData(page, locale = 'en') {
  const meta = pageMetadata(page,locale);
  const landing = landingPages.find(({id}) => id === page);
  if (landing) {
    const hub = landingPages[0];
    const underHub = landing !== hub && (landing.kind === 'compare' || landing.kind === 'review');
    const trail = [{name:'TypeAloud', url:pageMetadata('home',locale).url}, ...(underHub ? [{name:hub[locale].nav, url:pageMetadata(hub.id,locale).url}] : []), {name:landing[locale].nav, url:meta.url}];
    return {'@context':'https://schema.org','@graph':[
      {'@type':'FAQPage',inLanguage:meta.lang,mainEntity:landing[locale].faq.map(({q,a}) => ({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:plainText(a)}}))},
      {'@type':'BreadcrumbList',itemListElement:trail.map(({name,url},index) => ({'@type':'ListItem',position:index + 1,name,item:url}))},
    ]};
  }
  if (page === 'home') return {'@context':'https://schema.org','@type':'SoftwareApplication',name:'TypeAloud',url:meta.url,description:meta.description,inLanguage:meta.lang,applicationCategory:'UtilitiesApplication',operatingSystem:'macOS, Windows',offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}};
  return null;
}
export function renderDocument(template, markup, page, locale = 'en') {
  if (!template.includes('<div id="root"></div>')) throw new Error('Missing empty root in Vite template');
  const meta = pageMetadata(page,locale);
  const locales = pageLocales(page);
  const alternate = locales.map(language => {
    const target = pageMetadata(page,language);
    return `    <link rel="alternate" hreflang="${target.lang}" href="${target.url}" />`;
  }).join('\n');
  const otherLocale = locales.length > 1 ? `    <meta property="og:locale:alternate" content="${locale === 'zh' ? 'en_US' : 'zh_CN'}" />\n` : '';
  const data = structuredData(page,locale);
  const jsonLd = data ? `    <script type="application/ld+json">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>\n` : '';
  return template
    .replace(/<html\b[^>]*>/, `<html lang="${meta.lang}">`)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escape(meta.title)}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, `<meta name="description" content="${escape(meta.description)}" />`)
    .replace(/<meta\s+name="keywords"[\s\S]*?\/?>/, '')
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${escape(meta.title)}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${escape(meta.description)}" />`)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${meta.url}" />`)
    .replace('</head>', () => `    <meta property="og:url" content="${meta.url}" />\n    <meta property="og:locale" content="${meta.ogLocale}" />\n${otherLocale}${alternate}\n    <link rel="alternate" hreflang="x-default" href="${pageMetadata(page,locales[0]).url}" />\n${jsonLd}  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root" data-prerendered="true">${markup}</div>`);
}
export function renderSitemap() {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitePages.map(({url}) => `  <url><loc>${url}</loc></url>`).join('\n')}\n</urlset>\n`;
}
