import { mkdir, readFile, writeFile, cp, stat } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const siteDir = path.join(root, "_site");
const localCursors = path.join(root, "_local", "console-cursors");

async function renderLocalCursorStyle() {
  try {
    if (!(await stat(localCursors)).isDirectory()) return "";
  } catch (error) {
    if (error.code === "ENOENT") return "";
    throw error;
  }
  await cp(localCursors, path.join(siteDir, "assets", "local-cursors"), { recursive: true });
  return `<style>
    @media (pointer: fine) {
      .console, .channel-dialog {
        --hand: url('/assets/local-cursors/Wii%20Cursor.cur'), auto;
        --hand-link: url('/assets/local-cursors/wii-pointer-blue.cur'), pointer;
        --hand-pressed: url('/assets/local-cursors/wii-grab.cur'), pointer;
      }
    }
  </style>`;
}

function stripFrontMatter(source) {
  return source.replace(/^---[\s\S]*?---\s*/, "");
}

function parseFrontMatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const data = {};

  if (!match) {
    return data;
  }

  for (const line of match[1].split("\n")) {
    const index = line.indexOf(":");
    if (index === -1) continue;
    data[line.slice(0, index).trim()] = line.slice(index + 1).trim();
  }

  return data;
}

function renderLiquidBasics(source, page = {}) {
  const title = page.title ? `${page.title} | Jacob Sutton` : "Home | Jacob Sutton";
  const description = page.description || "Portfolio, writing, and basketball data work by Jacob Sutton.";

  return source
    .replaceAll("{{ site.lang | default: 'en' }}", "en")
    .replaceAll("{{ page.description | default: site.description }}", description)
    .replaceAll("{% if page.title %}{{ page.title }} | {% endif %}{{ site.title }}", title)
    .replaceAll("{{ site.title }}", "Jacob Sutton")
    .replaceAll(/{{\s*'([^']+)'\s*\|\s*relative_url\s*}}/g, "$1");
}

const layout = await readFile(path.join(root, "_layouts", "default.html"), "utf8");
const navigation = [
  '<a href="/#writing">Writing</a>',
  '<a href="/#reading">Reading</a>',
  '<a href="/#about">About</a>',
  '<a href="https://github.com/JSuttHoops">GitHub</a>',
].join("\n        ");

function renderDefault(content, page) {
  return renderLiquidBasics(layout, page)
  .replace(/        {% for item in site\.data\.navigation %}[\s\S]*?        {% endfor %}/, `        ${navigation}`)
    .replace("    {{ content }}", content.trim());
}

function renderArticleLayout(content, page) {
  let articleLayout = stripFrontMatter(articleLayoutSource);

  articleLayout = articleLayout
    .replace(/      {% if page\.kicker %}[\s\S]*?      {% endif %}/, page.kicker ? `      <p class="article-kicker">${page.kicker}</p>` : "")
    .replace(/      {% if page\.subtitle %}[\s\S]*?      {% endif %}/, page.subtitle ? `      <p class="article-subtitle">${page.subtitle}</p>` : "")
    .replace(/        {% if page\.author_url %}[\s\S]*?        {% endif %}/, page.author_url ? `        <a href="${page.author_url}">${page.author || ""}</a>` : `        ${page.author || ""}`)
    .replace("{% if page.date_label %}<span>{{ page.date_label }}</span>{% endif %}", page.date_label ? `<span>${page.date_label}</span>` : "")
    .replace("{% if page.status %}<span>{{ page.status }}</span>{% endif %}", page.status ? `<span>${page.status}</span>` : "")
    .replaceAll("{{ page.title }}", page.title || "")
    .replace("      {{ content }}", content.trim());

  return articleLayout;
}

await mkdir(siteDir, { recursive: true });

const indexSource = await readFile(path.join(root, "index.html"), "utf8");
const indexPage = parseFrontMatter(indexSource);
const consoleLayout = await readFile(path.join(root, "_layouts", "console.html"), "utf8");
const localCursorStyle = await renderLocalCursorStyle();
const indexHtml = renderLiquidBasics(consoleLayout, indexPage)
  .replace("</head>", `${localCursorStyle}\n  </head>`)
  .replace("    {{ content }}", () => stripFrontMatter(indexSource).trim());
await writeFile(path.join(siteDir, "index.html"), indexHtml);

const articleLayoutSource = await readFile(path.join(root, "_layouts", "article.html"), "utf8");
const articleSource = await readFile(path.join(root, "writing", "narrative-economics-nba.html"), "utf8");
const articlePage = parseFrontMatter(articleSource);
const articleContent = renderArticleLayout(stripFrontMatter(articleSource), articlePage);
const articleHtml = renderDefault(articleContent, articlePage);
const articleDir = path.join(siteDir, "writing", "narrative-economics-nba");
await mkdir(articleDir, { recursive: true });
await writeFile(path.join(articleDir, "index.html"), articleHtml);

await cp(path.join(root, "assets"), path.join(siteDir, "assets"), {
  recursive: true,
  // A playing track can keep the preview file open on Windows.
  async filter(source, target) {
    if (!source.endsWith(".webm")) return true;
    const previous = await readFile(target).catch(error => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    return !previous || !previous.equals(await readFile(source));
  },
});

console.log(`Preview written to ${siteDir}`);
