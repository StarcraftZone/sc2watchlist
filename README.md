# 星际2 天梯关注名单

查看关注账号在当前赛季的《星际争霸 II》1v1 天梯数据。每个账号按种族逐行显示 MMR、全球排名、区域排名、段位及小段位、场次、胜场、败场和胜率。赛季按各区域切换，暂无当前赛季数据的账号仍会显示。

表格第一列的排名按当前排序方式在整份名单内计算，筛选区域时保留原名次。

## 修改关注名单

编辑仓库根目录的 `watchlists.json`，提交 GitHub PR。PR 会校验配置并构建页面，合并到 `main` 后由 GitHub Actions 更新 GitHub Pages。

- `defaultId` 指定首页显示哪份名单。
- 在 `watchlists` 中使用不带前导零的正整数作为键。例如添加 `"3"` 会生成 `/3`。
- 每份名单填写 `name` 和 `players`。
- 每个账号填写 SC2 Pulse 的 `characterId`，可选 `name` 覆盖展示名。同一位选手的不同账号使用各自的角色 ID。每份名单最多 100 个账号。

可以在 SC2 Pulse 搜索角色并从角色页的 `id` 查询参数取得角色 ID。也可以请求搜索 API，查看结果中 `members.character.id` 和 `members.character.region`。

```sh
curl --get 'https://sc2pulse.nephest.com/sc2/api/characters' --data-urlencode 'query=Serral'
```

当前关注名单为 `/1`「星际2切磋群」。

## 本地预览

使用 Node.js 22 或更新版本运行 `npm run dev`，打开 `http://127.0.0.1:4173/1`。预览服务会转发 SC2 Pulse 请求。修改配置后运行 `npm run build` 重新生成页面。

`npm run build` 会在 `dist/` 生成可发布的静态文件。

## GitHub Pages

首次发布时，在仓库的 **Settings → Pages → Build and deployment** 中将 **Source** 设为 **GitHub Actions**，然后运行 **Watchlist Pages** 工作流。项目站点发布后可从 `https://starcraftzone.github.io/sc2watchlist/1` 等地址访问。

浏览器在 GitHub Pages 上直接查询 SC2 Pulse，无需数据库或 API 密钥。SC2 Pulse 向 `*.github.io` 开放跨域访问，若改用自定义域名，需要提供同源 API 代理并调整前端请求地址。

数据来自 [SC2 Pulse](https://sc2pulse.nephest.com/sc2/)。接口和使用条款见 [SC2 Pulse Swagger](https://sc2pulse.nephest.com/sc2/doc/swagger-ui/index.html)。
