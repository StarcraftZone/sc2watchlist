import { loadLadder, pulseApi, sortRows } from './ladder.js';

const players = JSON.parse(document.querySelector('#watchlist-data').textContent);
const table = document.querySelector('#table-scroll');
const rowsElement = document.querySelector('#rows');
const region = document.querySelector('#region');
const sort = document.querySelector('#sort');
const refresh = document.querySelector('#refresh');
const status = document.querySelector('#status');
const season = document.querySelector('#season');
const highest = document.querySelector('#highest');
const bestRank = document.querySelector('#best-rank');

const number = new Intl.NumberFormat('zh-CN', { useGrouping: false });
const percent = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 });
const regions = { US: '美服', EU: '欧服', KR: '韩服', CN: '国服' };
const races = { TERRAN: '人族', PROTOSS: '神族', ZERG: '虫族', RANDOM: '随机' };
const leagues = ['青铜', '白银', '黄金', '铂金', '钻石', '大师', '宗师'];
const tiers = ['I', 'II', 'III'];
const mark = '—';
const base = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ? '/api' : pulseApi;
let rows;

function formatRank(rank) {
  return rank > 0 ? formatNumber(rank) : mark;
}

function formatNumber(value) {
  return Number.isFinite(value) ? number.format(value) : mark;
}

function cell(text, className = '') {
  const element = document.createElement('td');
  element.className = className;
  element.textContent = text;
  return element;
}

function renderRow(row) {
  const element = document.createElement('tr');
  const league = leagues[row.league];
  const tier = tiers[row.tier];
  const division = league ? [league, tier].filter(Boolean).join(' ') : (row.rating === undefined ? '暂无数据' : mark);
  const account = cell('', 'account');
  const link = document.createElement('a');
  link.href = `https://sc2pulse.nephest.com/sc2/?type=character&id=${row.characterId}&m=1`;
  link.textContent = row.name;
  account.append(link);
  if (row.account && row.account !== row.name) {
    const details = document.createElement('small');
    details.textContent = row.account;
    account.append(details);
  }
  element.append(
    cell(formatRank(row.watchlistRank), 'number rank'),
    account,
    cell(formatNumber(row.rating), 'number rating'),
    cell(regions[row.region] ?? mark),
    cell(races[row.race] ?? mark, 'race ' + (row.race?.toLowerCase() ?? '')),
    cell(division),
    cell(formatNumber(row.games), 'number'),
    cell(formatNumber(row.wins), 'number'),
    cell(formatNumber(row.losses), 'number'),
    cell(row.winRate === undefined ? mark : percent.format(row.winRate), 'number'),
    cell(formatRank(row.globalRank), 'number rank'),
    cell(formatRank(row.regionRank), 'number'),
  );
  return element;
}

function render() {
  const sortBy = sort.value;
  const ordered = sortRows(rows, sortBy).map((row, index) => {
    const hasRank = sortBy === 'rating' ? Number.isFinite(row.rating) : row.globalRank > 0;
    return { ...row, watchlistRank: hasRank ? index + 1 : undefined };
  });
  const visible = region.value ? ordered.filter((row) => row.region === region.value) : ordered;
  const seasons = [...new Set(visible.filter((row) => row.season)
    .map(({ season }) => `${season.year} 年第 ${season.number} 赛季`))];
  season.textContent = seasons.length === 1 ? seasons[0] : '各区域当前赛季';

  const ranked = rows.filter((row) => row.globalRank > 0);
  const rated = rows.filter((row) => row.rating !== undefined);
  bestRank.textContent = formatRank(Math.min(...ranked.map((row) => row.globalRank), Infinity));
  highest.textContent = rated.length ? number.format(Math.max(...rated.map((row) => row.rating))) : mark;

  rowsElement.replaceChildren(...visible.map(renderRow));
  table.hidden = false;
  status.hidden = true;
}

async function refreshLadder() {
  refresh.disabled = true;
  refresh.textContent = '刷新中…';
  status.hidden = false;
  status.textContent = '正在读取 SC2 Pulse 天梯数据…';
  try {
    rows = await loadLadder(players, base);
    const selected = region.value;
    const available = [...new Set(rows.map((row) => row.region).filter((key) => regions[key]))];
    region.replaceChildren(new Option('全部区域', ''), ...available.map((key) => new Option(regions[key], key)));
    region.value = available.includes(selected) ? selected : '';
    region.disabled = !available.length;
    sort.disabled = false;
    render();
  } catch (error) {
    const message = error instanceof TypeError || error.name === 'TimeoutError'
      ? '暂时无法连接 SC2 Pulse，请稍后刷新。'
      : error.message;
    status.textContent = rows ? `${message} 当前显示上一次获取的数据。` : message;
  } finally {
    refresh.disabled = false;
    refresh.textContent = '刷新数据';
  }
}

if (players.length) {
  region.addEventListener('change', render);
  sort.addEventListener('change', render);
  refresh.addEventListener('click', refreshLadder);
  refreshLadder();
} else {
  refresh.disabled = true;
  status.textContent = '这份关注名单还没有配置账号。';
}
