import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { posix } from 'node:path';
import { stat } from 'node:fs/promises';
import { log } from 'node:console';
import { URL } from 'node:url';
import GithubSlugger from 'github-slugger';
import { JSDOM } from 'jsdom';
import MarkdownIt from 'markdown-it';

const root = new URL('../', import.meta.url);
const repository = 'https://github.com/dabeng/vue-orgchart';
const publishedSite = 'https://dabeng.github.io/vue-orgchart/';
const markdown = new MarkdownIt({ html: true, linkify: true });
const locales = [
  { lang: 'en', name: 'English', dir: '', file: 'README.md', title: 'Documentation',
    toc: 'On this page', browse: 'Browse sections', jump: 'Go to section', demos: 'Demos', versions: 'Other versions', skip: 'Skip to content' },
  { lang: 'zh-CN', name: '简体中文', dir: 'zh-cn/', file: 'README.zh-cn.md', title: '文档',
    toc: '本页目录', browse: '浏览章节', jump: '跳到本节', demos: '演示', versions: '其他版本', skip: '跳到正文' },
  { lang: 'zh-TW', name: '繁體中文', dir: 'zh-tw/', file: 'README.zh-tw.md', title: '文件',
    toc: '本頁目錄', browse: '瀏覽章節', jump: '跳到本節', demos: '示範', versions: '其他版本', skip: '跳到正文' }
];
const escape = markdown.utils.escapeHtml;
const fragment = id => `#${encodeURIComponent(id)}`;

function renderToc(entries, jump, firstItem = '') {
  return `<ul>${firstItem}${entries.map(({ id, text, children }) => {
    const href = fragment(id);
    const label = escape(text);
    if (!children.length) return `<li><a href="${href}">${label}</a></li>`;
    const sectionLink = `<li><a href="${href}" aria-label="${jump}: ${label}">${jump}</a></li>`;
    return `<li><details class="disclosure"><summary>${label}</summary>${renderToc(children, jump, sectionLink)}</details></li>`;
  }).join('')}</ul>`;
}

for (const locale of locales) {
  const docs = locale.dir ? '../' : './';
  const demos = `${docs}../`;
  const source = await readFile(new URL(`docs/${locale.file}`, root), 'utf8');
  const content = JSDOM.fragment(markdown.render(source));
  const document = content.ownerDocument;
  for (const link of content.querySelectorAll('a[href]')) {
    const href = link.getAttribute('href');
    if (href.startsWith(publishedSite)) {
      link.setAttribute('href', demos + href.slice(publishedSite.length));
    } else if (!/^(?:[a-z]+:|\/\/|#)/i.test(href)) {
      const [pathname, hash] = href.split('#', 2);
      const target = posix.normalize(posix.join('docs', pathname));
      const translation = locales.find(item => target === 'docs/' + item.file);
      const suffix = hash === undefined ? '' : '#' + hash;
      if (translation) link.setAttribute('href', docs + translation.dir + 'index.html' + suffix);
      else {
        const info = await stat(new URL(target, root));
        link.setAttribute('href', repository + (info.isDirectory() ? '/tree/master/' : '/blob/master/') + target + suffix);
      }
    }
  }
  for (const image of content.querySelectorAll('img[src="../cover.jpg"]')) {
    image.setAttribute('src', docs + 'cover.jpg');
    image.classList.add('cover');
  }
  for (const table of content.querySelectorAll('table')) {
    const wrapper = document.createElement('div');
    wrapper.className = 'table-scroll';
    table.replaceWith(wrapper);
    wrapper.append(table);
  }

  const slugger = new GithubSlugger();
  const entries = [];
  const stack = [{ level: 1, children: entries }];
  for (const heading of content.querySelectorAll('h2, h3, h4, h5, h6')) {
    const text = heading.textContent.trim();
    const level = Number(heading.tagName.slice(1));
    heading.id = slugger.slug(text);
    while (stack.at(-1).level >= level) stack.pop();
    const entry = { level, id: heading.id, text, children: [] };
    stack.at(-1).children.push(entry);
    stack.push(entry);
  }

  const body = document.createElement('article');
  body.append(content);
  const toc = renderToc(entries, locale.jump);
  const languages = locales.map(item => `<a href="${docs}${item.dir}index.html" lang="${item.lang}" hreflang="${item.lang}"${item === locale ? ' aria-current="page"' : ''}>${item.name}</a>`).join('');
  const output = new URL(`public/docs/${locale.dir}`, root);
  await mkdir(output, { recursive: true });
  await writeFile(new URL('index.html', output), `<!doctype html>
<html lang="${locale.lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Vue OrgChart API · ${locale.title}</title>
  <link rel="icon" href="${docs}logo.png">
  <link rel="stylesheet" href="${docs}style.css">
</head>
<body>
  <a class="skip" href="#content">${locale.skip}</a>
  <header class="site-header"><div class="topbar">
    <a class="brand" href="${docs}${locale.dir}index.html"><img src="${docs}logo.png" alt="">Vue OrgChart <span>${locale.title}</span></a>
    <nav class="site-links" aria-label="OrgChart">
      <a href="${demos}">${locale.demos}</a><a href="${repository}">GitHub</a>
    </nav>
    <nav class="languages" aria-label="Language">${languages}</nav>
  </div></header>
  <div class="layout">
    <nav class="sidebar section-tree" aria-label="${locale.toc}">${toc}</nav>
    <details class="mobile-toc disclosure">
      <summary>${locale.browse}</summary>
      <nav class="section-tree" aria-label="${locale.toc}">${toc}</nav>
    </details>
    <main id="content" tabindex="-1">${body.outerHTML}</main>
  </div>
</body>
</html>
`);
  log(`Generated public/docs/${locale.dir}index.html`);
}

for (const [source, target] of [['cover.jpg', 'cover.jpg'], ['public/logo.png', 'logo.png'], ['docs/style.css', 'style.css']]) {
  await copyFile(new URL(source, root), new URL('public/docs/' + target, root));
}
