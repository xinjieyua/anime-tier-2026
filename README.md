# 番top20 · 2026 年度动画从夯到拉

[打开国内站](https://qihkmznfq6he.site.creght.cn/)

[查看 2026 年度夯榜 TOP 20](https://qihkmznfq6he.site.creght.cn/top20)

[最佳片头曲 OP TOP 10](https://qihkmznfq6he.site.creght.cn/op) · [最佳片尾曲 ED TOP 10](https://qihkmznfq6he.site.creght.cn/ed)

按季度浏览番剧、剧场版和 OVA，也可以用番名、别名、类型搜索全年作品。点选或拖放排榜，完成后生成 JPEG 长图，可长按保存、下载或通过支持文件分享的浏览器分享。图片在浏览器内生成，底部二维码只指向国内站首页。旧版榜单链接仍可打开。首页分享只复制站点地址。

长图布局由 `app/poster.ts` 生成。切换正式域名时，请使用 `qrcode` 的 `create(url, {errorCorrectionLevel: "Q"})` 重新生成 `app/homeQr.ts` 中的点阵，每行包含 `modules.size` 位。导出时会自动添加四个模块宽的白边。

## 国内站维护

国内站由 Creght 托管。页面、番单和样式来自 `app/`，同域接口 `/func/vote` 使用 `cn/vote.ts` 和项目的 `ballots` 数据表。它和旧版 Sites 的 D1 数据库相互独立，跨域不会自动同步草稿、投票或统计。分享链接里的 `#list=...` 片段兼容两个版本。

使用 Node 24 和 Creght CLI。执行 `creght login` 后用 `creght project list` 查找项目。首次连接工作目录时在仓库根目录运行 `creght pull --site_id=<项目ID>/<站点ID> --dir=work/china`。仅为新建的空项目执行以下初始化。请把尖括号里的内容换成实际 ID。

```sh
creght table create --site_id=<项目ID>/<站点ID> --key=ballots --name=年度动画评分 --schema=cn/ballots.json
creght table create --site_id=<项目ID>/<站点ID> --key=opvotes --name=年度片头曲投票 --schema=cn/song-table.json
creght table create --site_id=<项目ID>/<站点ID> --key=edvotes --name=年度片尾曲投票 --schema=cn/song-table.json
creght env set ADMIN_KEY --dir work/china --type secret
```

在隐藏提示中输入独立的长随机密钥，保存在本机安全位置。不要提交密钥或将其存放在上传目录中。后续更新前先同步远端，检查编辑器里是否有需要保留的改动。`prepare.mjs` 会用仓库源文件重新生成页面、样式、配置、番单、图标和函数，并从番单自动计算评分接口的有效 ID 范围。

```sh
creght pull --dir work/china
node cn/check.mjs
node cn/song-check.mjs
node cn/prepare.mjs
creght diff --dir work/china
creght push --dir work/china
```

验证预览后，用 `creght publish --site_id=<项目ID>/<站点ID>` 上线。预览和正式站共用项目数据表，`node cn/check.mjs` 只在内存中测试，不会向线上写入记录。

## 旧版 Sites 开发

使用 Node 24 和 npm。执行 npm ci、npm run build。使用 npx wrangler d1 migrations apply DB --local --config dist/server/wrangler.json --persist-to .wrangler/state 应用本地迁移，再执行 npm start。在本地 Worker 的环境中设置 ADMIN_KEY，用长随机字符串，切勿提交密钥。执行 node check.mjs 验证 SQLite 匹配和统计逻辑。

Sites 部署使用 .openai/hosting.json 的 D1 绑定 DB，自行部署需换成自己的项目 ID，配置生产密钥 ADMIN_KEY，并应用 drizzle 下的迁移。GitHub 仓库存放源代码，运行依赖 Worker 与 D1。

## 统计和隐私

首页按季度选番，点「开始排榜」后可在「动画排榜」「OP TOP 10」「ED TOP 10」之间切换。候选曲只来自已选动画，待排区的作品也算。同一部作品可以有多首候选曲。返回选番后，增删作品会更新候选范围，已提交的票要在对应榜单确认更新或撤回才会改变。

歌曲和动画都用夯、顶级、人上人、NPC、拉五档。个人榜没有十首上限，全部分档后可提交。公开榜单 /op 和 /ed 分别按全年夯数取前十，同数按曲目编号升序排列。旧版推荐票按夯计入。更新和撤回仅影响当前榜。站点按浏览器本地随机标识去重，换设备或清除浏览器数据后无法认领旧票。

歌曲目录见 `app/songs.json`。曲目编号使用 `op` 或 `ed` 前缀和固定序号，关联的 `show` 为原番单编号。新增曲目需保留旧编号并运行 `node cn/song-check.mjs`。浏览器分别保存两份草稿和投票标识，国内站 `/func/songs` 由 `cn/songs.ts` 处理，分别读写 `opvotes`、`edvotes`。公开返回值仅包含当前榜上榜曲目的编号和票数。旧版 D1 对应迁移为 `drizzle/0001_song_ballots.sql`。

首页的 1月、4月、7月、10月分别代表四个季度。公开的 `/top20` 按全年「夯」票数统一排名，番剧、剧场版和 OVA 一起参榜。只展示拿到夯票的前 20 部，票数相同的按原番单编号升序排列。打开或刷新夯榜时，页面向评分接口发送 `{"action":"top20"}`，服务端只返回上榜编号和夯票数，读取操作不改动评分。

站长打开 /#admin，输入密钥查看每部番总数和五档分布。服务端只存随机浏览器标识的摘要和最后一份评分。清除浏览器数据或换设备会被当成新用户。未做实名去重或反刷，适合朋友间娱乐。五档均有至少一部同档同番才计为相似，排除自己。提交会扫描历史榜单，大规模开放前应增加限流和索引。

## 收录范围和资料

歌曲名、署名和 OP / ED 分类参考オトアトラス的 [冬](https://oto-atlas.com/ja/anime/seasons/2026-winter/)、[春](https://oto-atlas.com/ja/anime/seasons/2026-spring/)、[夏](https://oto-atlas.com/ja/anime/seasons/2026-summer/)、[秋](https://oto-atlas.com/ja/anime/seasons/2026-autumn/)曲目表，[アニしま](https://anime-song-info.com/)及作品官网，包括 [BEASTARS](https://bst-animation.com/)、[JOJO](https://jojo-portal.com/news/anime/642/)、[愚者之夜](https://www.foolnight.com/)等。范围以本站收录作品为基础，暂不纳入未明确区分 OP / ED 的主题曲。歌曲卡片的 ▶ 直达 B 站对应的投稿和分 P。桌面浏览器优先单独开窗，手机端使用系统的外链打开方式。未核实直链时保留排榜功能，省略跳转按钮。

番剧与封面索引参考 Yuc 的[一月](https://yuc.wiki/202601/)、[四月](https://yuc.wiki/202604/)、[七月](https://yuc.wiki/202607/)和[十月](https://yuc.wiki/202610/)番表。剧场版与 OVA 参考 [Yuc 特别篇表](https://yuc.wiki/sp/)和[年度日本动画列表](https://zh.wikipedia.org/wiki/2026年日本動畫列表)，再按发行方资料补充。

- 以日本正式上映日期归季。先行放映、宣传片、普通电视特番、园区专映和旧片重映不单独计票。同一部作品的影院版和网络配信只占一个条目。例如《[超时空辉夜姬](https://www.animatetimes.com/news/details.php?id=1783997824)》和《[缎带英雄](https://prtimes.jp/main/html/rd/p/000000150.000032680.html)》按院线上映的 2 月和 9 月归季。
- 有正式影院档期的 OVA 按上映日归季，直接发行的 OVA 和漫画附赠 OAD 按发售日归季。本篇和独立新作分开评分，同一套光盘的多集特典合为一个条目。补充资料见[转生恶女的黑历史](https://www.hakusensha.co.jp/comicslist/78230/)、[百姓贵族](https://www.shinshokan.co.jp/book/b669147.html)、[异世界的安泰全看社畜](https://iseshachi.com/blu-ray/)和[和机器人相关的 OVA](https://hanisuka.deregula.com/disc/743/index.html)。
- 另收录有正式院线公映的[少女与战车外传](https://gup-mottolovelove.jp/theater-4/)、[最强王图鉴](https://www.gakken.co.jp/ja/news/20249370289940374.html)、[おしり前マン](https://saigate.co.jp/oshirifront/)、[看家](https://www.cinemacafe.net/movies/37262/)和[偶像大师 SideM](https://idolmaster-official.jp/news/01_19798)。

`app/anime.json` 中的 `id` 从 1 连续递增。新增作品时追加编号并保持已有编号不变，别名写在同一条目的 `aliases` 中。`m` 为季度首月（1、4、7、10），剧场版和 OVA 另有 `kind` 和 `date`（YYYY-MM-DD）。封面由第三方提供。封面没有开放跨域画布读取时，将 `ticket` 设为 true，分享图会用带日期的电影票样式展示该作，片名保留在下方。

### B 站歌曲链接

[按季度查看视频索引和待补充曲目](./SONG-LINKS.md)。常用来源有空小白__的[一月](https://www.bilibili.com/video/BV1tmc5z6Eoq/)、[七月](https://www.bilibili.com/video/BV1PBug68EZA/)、[十月](https://www.bilibili.com/video/BV1UGxx6nENj/)合集，以及鸫咪的[四月合集](https://www.bilibili.com/video/BV1Yi95BYEmD/)和小千代字幕组的[七月](https://www.bilibili.com/video/BV1bFTB6GEjW/)与[十月合集](https://www.bilibili.com/video/BV14QJr67Exm/)。按投稿和分 P 标题、曲名、歌手、播出顺序核对。仓库不含视频和音频。

在 `app/song-videos.json` 按歌曲编号记录 `bvid`、分 P 页码 `page` 和对应 `cid`，可选 `version` 标明其他版本。更新后运行 `node scripts/song-links.mjs` 生成索引，再运行 `node cn/song-check.mjs`。如果已保存 B 站公开投稿元数据为 `<BV号>.json`，可以运行 `node scripts/song-links.mjs --check --metadata=目录` 比对页码与 cid，检查合集有无调序。

《FX战士久留美》同一首片尾曲的两个名称合并为 ed263。旧编号 ed264 不再用于新曲，原草稿和统计按同一首处理，同一个浏览器最多贡献一次夯。
