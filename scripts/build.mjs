import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const config = JSON.parse(await readFile(new URL('../watchlists.json', import.meta.url), 'utf8'));
const output = new URL('../dist/', import.meta.url);
const maxPlayers = 100;
const repository = 'https://github.com/StarcraftZone/sc2watchlist';

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function validate({ defaultId, watchlists }) {
  if (!watchlists || typeof watchlists !== 'object' || Array.isArray(watchlists)) {
    throw new Error('watchlists 必须是以数字 ID 为键的对象');
  }
  if (typeof defaultId !== 'string' || !Object.hasOwn(watchlists, defaultId)) {
    throw new Error('defaultId 必须是已配置的名单 ID 字符串');
  }
  for (const [id, list] of Object.entries(watchlists)) {
    if (!/^[1-9]\d*$/.test(id)) throw new Error(`名单 ID 必须是正整数，且不能以 0 开头：${id}`);
    if (!isText(list?.name) || (list.description !== undefined && !isText(list.description))) {
      throw new Error(`/${id} 缺少有效的 name 或 description`);
    }
    if (!Array.isArray(list.players) || list.players.length > maxPlayers) {
      throw new Error(`/${id} 的 players 必须是数组，最多包含 ${maxPlayers} 个账号`);
    }

    const seen = new Set();
    for (const player of list.players) {
      if (!Number.isSafeInteger(player?.characterId) || player.characterId <= 0 ||
          (player.name !== undefined && !isText(player.name))) {
        throw new Error(`/${id} 有无效的 characterId 或 name`);
      }
      if (seen.has(player.characterId)) throw new Error(`/${id} 的角色 ID 重复：${player.characterId}`);
      seen.add(player.characterId);
    }
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function page(id, base) {
  const list = config.watchlists[id];
  const name = escapeHtml(list.name);
  const description = escapeHtml(list.description ?? '查看当前赛季的星际争霸 II 1v1 天梯排名。');
  const tabs = Object.entries(config.watchlists).map(([tabId, tab]) => (
    `<a href="${base}${tabId}/"${tabId === id ? ' aria-current="page"' : ''}>${escapeHtml(tab.name)}</a>`
  )).join('');
  const players = JSON.stringify(list.players).replaceAll('<', '\\u003c');

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${description}">
  <meta name="theme-color" content="#11141b">
  <title>${name} · 星际 II 天梯关注</title>
  <link rel="stylesheet" href="${base}assets/site.css">
  <script type="module" src="${base}assets/site.js"></script>
</head>
<body>
  <header class="masthead">
    <div class="frame masthead-inner">
      <a href="${base}" class="brand"><span class="brand-mark" aria-hidden="true">Ⅱ</span><span>星际 II <b>天梯关注</b></span></a>
      <a class="repo" href="${repository}">GitHub 仓库</a>
    </div>
  </header>

  <main class="frame">
    <section class="hero" aria-labelledby="page-title">
      <div class="hero-copy">
        <p class="eyebrow">STARCRAFT II <span></span> 1V1 LADDER</p>
        <h1 id="page-title">${name}</h1>
        <p class="description">${description}</p>
      </div>
      <dl class="metrics">
        <div><dt>关注账号</dt><dd>${list.players.length}</dd></div>
        <div><dt>最高 MMR</dt><dd id="highest">—</dd></div>
        <div><dt>最佳全球排名</dt><dd id="best-rank">—</dd></div>
      </dl>
    </section>

    <nav class="watchlists" aria-label="关注名单">${tabs}</nav>

    <section class="panel" aria-labelledby="ladder-title">
      <div class="panel-head">
        <div>
          <h2 id="ladder-title">天梯排名</h2>
          <p id="season" class="season">当前赛季</p>
        </div>
        <div class="controls">
          <label><span class="sr-only">区域筛选</span><select id="region" disabled><option value="">全部区域</option></select></label>
          <label><span class="sr-only">排序方式</span><select id="sort" disabled>
            <option value="globalRank">按全球排名</option>
            <option value="rating">按 MMR</option>
          </select></label>
          <button type="button" id="refresh">${list.players.length ? '刷新数据' : '名单为空'}</button>
        </div>
      </div>

      <div class="table-scroll" id="table-scroll" tabindex="0" role="region" aria-label="天梯数据" hidden>
        <table>
          <caption class="sr-only">每个账号显示当前赛季 MMR 最高的种族</caption>
          <thead><tr>
            <th scope="col">全球排名</th><th scope="col">区域排名</th><th scope="col">账号</th>
            <th scope="col">MMR</th><th scope="col">区域</th><th scope="col">种族</th>
            <th scope="col">段位</th><th scope="col">场次</th><th scope="col">胜场</th>
            <th scope="col">败场</th><th scope="col">胜率</th>
          </tr></thead>
          <tbody id="rows"></tbody>
        </table>
      </div>
      <p id="status" class="status" role="status">正在读取 SC2 Pulse 天梯数据…</p>
      <noscript><p class="status">请启用 JavaScript 以读取天梯数据。</p></noscript>
    </section>

    <footer>
      <span>数据来源 <a href="https://sc2pulse.nephest.com/sc2/">SC2 Pulse</a></span>
      <a href="${repository}/blob/main/watchlists.json">查看名单配置</a>
    </footer>
  </main>
  <script type="application/json" id="watchlist-data">${players}</script>
</body>
</html>`;
}

validate(config);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(new URL('../public/', import.meta.url), new URL('assets/', output), { recursive: true });
await writeFile(new URL('index.html', output), page(config.defaultId, './'));
await writeFile(new URL('404.html', output), `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><title>找不到关注名单</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<body style="color-scheme:dark;background:#11141b;color:#eff3f8;font:1rem system-ui;margin:4rem 2rem">
<h1>找不到关注名单</h1><p>请确认 URL 中的名单 ID 已配置。</p>
</body></html>`);
for (const id of Object.keys(config.watchlists)) {
  const directory = new URL(`${id}/`, output);
  await mkdir(directory);
  await writeFile(new URL('index.html', directory), page(id, '../'));
}
console.log(`已生成 ${Object.keys(config.watchlists).length} 个关注名单。`);
