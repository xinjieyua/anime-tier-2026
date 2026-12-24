# 番评社 · 2026 年度动画从夯到拉

一月、四月、七月、十月番单，按首播季度整理。点选或拖放排榜，完成后复制带榜单的链接。链接片段含所选条目和档位，收到链接的人可查看。首页分享只复制站点地址。

## 开发

使用 Node 24 和 npm。执行 npm ci、npm run build。使用 npx wrangler d1 migrations apply DB --local --config dist/server/wrangler.json --persist-to .wrangler/state 应用本地迁移，再执行 npm start。在本地 Worker 的环境中设置 ADMIN_KEY，用长随机字符串，切勿提交密钥。执行 node check.mjs 验证 SQLite 匹配和统计逻辑。

Sites 部署使用 .openai/hosting.json 的 D1 绑定 DB，自行部署需换成自己的项目 ID，配置生产密钥 ADMIN_KEY，并应用 drizzle 下的迁移。GitHub 仓库存放源代码，运行依赖 Worker 与 D1。

## 统计和隐私

站长打开 /#admin，输入密钥查看每部番总数和五档分布。服务端只存随机浏览器标识的摘要和最后一份评分。清除浏览器数据或换设备会被当成新用户。未做实名去重或反刷，适合朋友间娱乐。五档均有至少一部同档同番才计为相似，排除自己。提交会扫描历史榜单，大规模开放前应增加限流和索引。

## 资料

番表及远程封面索引参考 [一月](https://yuc.wiki/202601/)、[四月](https://yuc.wiki/202604/)、[七月](https://yuc.wiki/202607/)、[十月](https://yuc.wiki/202610/)。条目见 app/anime.json，维护时保留原 ID。封面由第三方提供，加载失败时显示番名。OP 按钮打开 B 站外链，未核对直链的作品使用番名搜索。仓库不含视频和音频。
