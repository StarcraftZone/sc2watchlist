export const pulseApi = 'https://sc2pulse.nephest.com/sc2/api';
const races = ['TERRAN', 'PROTOSS', 'ZERG', 'RANDOM'];
const knownRegions = new Set(['US', 'EU', 'KR', 'CN']);

async function getList(base, path, params = {}) {
  const url = new URL(`${base}/${path}`, globalThis.location?.origin ?? 'http://localhost');
  url.search = new URLSearchParams(params);
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (response.status === 429) throw new Error('SC2 Pulse 请求较多，请稍后刷新。');
  if (!response.ok) throw new Error(`SC2 Pulse 返回 HTTP ${response.status}，请稍后刷新。`);
  const result = await response.json();
  if (!Array.isArray(result)) throw new Error('SC2 Pulse 返回了无法读取的数据。');
  return result;
}

function currentSeasons(seasons, now) {
  const byRegion = new Map();
  for (const season of seasons) {
    const start = Date.parse(season.start);
    if (!knownRegions.has(season.region) || !(start <= now) ||
        !Number.isInteger(season.pulseSeasonId)) continue;
    if (start > (Date.parse(byRegion.get(season.region)?.start) || 0)) {
      byRegion.set(season.region, season);
    }
  }
  return byRegion;
}

function pickRace(team, member) {
  const raceId = Number(team.legacyId?.split('.').at(-1));
  return races[raceId - 1] ?? Object.entries(member.raceGames ?? {})
    .sort((left, right) => right[1] - left[1])[0]?.[0];
}

export function sortRows(rows, sort) {
  const rank = (row) => row.globalRank > 0 ? row.globalRank : Infinity;
  const rating = (row) => row.rating ?? -Infinity;
  return [...rows].sort((left, right) => {
    if (sort === 'rating') return rating(right) - rating(left) || rank(left) - rank(right);
    return rank(left) - rank(right) || rating(right) - rating(left);
  });
}

export async function loadLadder(players, base, now = Date.now()) {
  const ids = players.map((player) => player.characterId);
  const [seasons, profiles] = await Promise.all([
    getList(base, 'seasons'),
    getList(base, 'characters', { characterId: ids.join(',') }),
  ]);
  const regionalSeasons = currentSeasons(seasons, now);
  if (!regionalSeasons.size) throw new Error('SC2 Pulse 暂无可用赛季，请稍后刷新。');

  const members = new Map(profiles.map(({ members }) => [members.character.id, members]));
  const idsBySeason = new Map();
  for (const id of ids) {
    const region = members.get(id)?.character.region;
    const season = regionalSeasons.get(region)?.pulseSeasonId;
    if (season === undefined) continue;
    if (!idsBySeason.has(season)) idsBySeason.set(season, []);
    idsBySeason.get(season).push(id);
  }
  const batches = await Promise.all([...idsBySeason].map(([season, characterIds]) =>
    getList(base, 'character-teams', { queue: 'LOTV_1V1', season, characterId: characterIds.join(',') })
  ));

  const bestTeams = new Map();
  for (const team of batches.flat()) {
    const [member] = team.members ?? [];
    const id = member?.character.id;
    if (!members.has(id) || !Number.isFinite(team.rating) ||
        team.season !== regionalSeasons.get(team.region)?.pulseSeasonId) continue;
    const chosen = bestTeams.get(id);
    if (!chosen || team.rating > chosen.rating ||
        (team.rating === chosen.rating && team.globalRank > 0 &&
          (!(chosen.globalRank > 0) || team.globalRank < chosen.globalRank))) {
      bestTeams.set(id, team);
    }
  }

  const rows = players.map(({ name, characterId }) => {
    const member = members.get(characterId);
    const team = bestTeams.get(characterId);
    const wins = team?.wins;
    const losses = team?.losses;
    const games = (wins ?? 0) + (losses ?? 0) + (team?.ties ?? 0);
    const region = member?.character.region;
    return {
      characterId,
      name: name ?? member?.proNickname ?? member?.character.name ?? `角色 ${characterId}`,
      account: member?.character.name,
      region,
      season: regionalSeasons.get(region),
      race: team && pickRace(team, team.members[0]),
      league: team?.league?.type,
      tier: team?.tierType,
      rating: team?.rating,
      globalRank: team?.globalRank,
      regionRank: team?.regionRank,
      games: team ? games : undefined,
      wins,
      losses,
      winRate: games ? (wins ?? 0) / games : undefined,
    };
  });
  return rows;
}
