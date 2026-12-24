# 番top20 · 2026 年度动画从夯到拉

[打开国内站](https://qihkmznfq6he.site.creght.cn/)

一月、四月、七月、十月番单，按首播季度整理。点选或拖放排榜，完成后生成 JPEG 长图，可长按保存、下载或通过支持文件分享的浏览器分享。图片在浏览器内生成，底部二维码只指向国内站首页。旧版榜单链接仍可打开。首页分享只复制站点地址。

长图布局由 `app/poster.ts` 生成。切换正式域名时，请使用 `qrcode` 的 `create(url, {errorCorrectionLevel: "Q"})` 重新生成 `app/homeQr.ts` 中的点阵，每行包含 `modules.size` 位。导出时会自动添加四个模块宽的白边。

## 国内站维护

国内站由 Creght 托管。页面、番单和样式来自 `app/`，同域接口 `/func/vote` 使用 `cn/vote.ts` 和项目的 `ballots` 数据表。它和旧版 Sites 的 D1 数据库相互独立，跨域不会自动同步草稿、投票或统计。分享链接里的 `#list=...` 片段兼容两个版本。

使用 Node 24 和 Creght CLI。执行 `creght login` 后用 `creght project list` 查找项目。首次连接工作目录时在仓库根目录运行 `creght pull --site_id=<项目ID>/<站点ID> --dir=work/china`。仅为新建的空项目执行以下初始化。请把尖括号里的内容换成实际 ID。

```sh
creght table create --site_id=<项目ID>/<站点ID> --key=ballots --name=年度动画评分 --schema=cn/ballots.json
creght env set ADMIN_KEY --dir work/china --type secret
```

在隐藏提示中输入独立的长随机密钥，保存在本机安全位置。不要提交密钥或将其存放在上传目录中。后续更新前先同步远端，检查编辑器里是否有需要保留的改动。`prepare.mjs` 会用仓库源文件重新生成页面、样式、配置、番单、图标和函数。新增番剧时保持连续 ID，并同步修改 `cn/vote.ts` 中的条目数。

```sh
creght pull --dir work/china
node cn/check.mjs
node cn/prepare.mjs
creght diff --dir work/china
creght push --dir work/china
```

验证预览后，用 `creght publish --site_id=<项目ID>/<站点ID>` 上线。预览和正式站共用项目数据表，`node cn/check.mjs` 只在内存中测试，不会向线上写入记录。

## 旧版 Sites 开发

使用 Node 24 和 npm。执行 npm ci、npm run build。使用 npx wrangler d1 migrations apply DB --local --config dist/server/wrangler.json --persist-to .wrangler/state 应用本地迁移，再执行 npm start。在本地 Worker 的环境中设置 ADMIN_KEY，用长随机字符串，切勿提交密钥。执行 node check.mjs 验证 SQLite 匹配和统计逻辑。

Sites 部署使用 .openai/hosting.json 的 D1 绑定 DB，自行部署需换成自己的项目 ID，配置生产密钥 ADMIN_KEY，并应用 drizzle 下的迁移。GitHub 仓库存放源代码，运行依赖 Worker 与 D1。

## 统计和隐私

站长打开 /#admin，输入密钥查看每部番总数和五档分布。服务端只存随机浏览器标识的摘要和最后一份评分。清除浏览器数据或换设备会被当成新用户。未做实名去重或反刷，适合朋友间娱乐。五档均有至少一部同档同番才计为相似，排除自己。提交会扫描历史榜单，大规模开放前应增加限流和索引。

## 资料

番表及远程封面索引参考 [一月](https://yuc.wiki/202601/)、[四月](https://yuc.wiki/202604/)、[七月](https://yuc.wiki/202607/)、[十月](https://yuc.wiki/202610/)。条目见 app/anime.json，维护时保留原 ID。封面由第三方提供，加载失败时显示番名。OP 按钮打开 B 站外链，未核对直链的作品使用番名搜索。仓库不含视频和音频。
