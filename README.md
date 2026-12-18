# Legato · 我的谱架

适用于电脑、平板和手机的离线读谱与练习应用。入口为 `index.html`，各模块用原生 ES Modules 引入。页面不依赖第三方 CDN，乐谱和音视频不会提交到 GitHub。

## 第一次使用

1. 从部署好的 HTTPS 地址打开，等待「设置与备份」中显示「离线可用」。
2. 用「添加到主屏幕」安装。iPhone 或 iPad 可以从 Safari 的分享菜单操作。安装后，建议从新图标联网打开一次并确认离线状态。
3. 打开任意乐谱，底部可切换到演奏模式。普通阅读可在「阅读设置」里选择翻页或连续下滑。演奏模式下，轻点谱面左半边回到上一页，右半边进入下一页。连续滚动时可在顶栏实时调速，向右拖动更快。
4. 需要更新时在「设置与备份」点击「检查更新」。发现更新后，等下载完成，保存手头的工作，再点「确认更新并重新打开」。浏览器也可能在关闭旧标签页后自动启用已准备好的版本。

首次打开时谱架为空。导入的乐谱会随机分配一款默认封面，也可以在「编辑乐谱」中选择默认封面、重新随机或上传图片。

### 数据与迁移

- IndexedDB 数据库 `legato` 保存乐谱、附件、标注和收藏。阅读设置使用 localStorage。更新应用资源不会重建数据库。
- 从旧版 HTML、其他网站、其他浏览器或设备迁移时，先在旧版导出全部资料，再在新版导入 ZIP。恢复前核对本数及重复项处理方式。请勿将个人备份放进公开仓库。
- 清除站点数据、无痕窗口关闭或系统回收存储空间都可能使数据丢失。定期把备份另存到设备。
- 离线资源仅供本机使用。共享设备上的其他使用者也可能读到本机资料。

## 部署与运行

GitHub Pages 可直接从 main 分支的根目录发布。在仓库 Settings → Pages 中选择 Deploy from a branch，指定 main 和 /(root)。所有资源均用相对地址，可部署到项目子目录。默认项目地址为 `https://gloria-yin.github.io/legato_music/`，以 Pages 显示的地址和状态为准。

本地调试可在仓库根目录运行以下命令，再访问 http://localhost:8080/ 。浏览器需要 HTTPS 或 localhost 才能启用离线缓存。不要直接双击 index.html。

```sh
python -m http.server 8080 --bind 127.0.0.1
```

## 源码导航

| 路径 | 维护内容 |
| --- | --- |
| app.js、src/actions.js、src/state.js、src/ui.js | 启动、交互分发、运行状态、公共控件 |
| src/library.js、src/editor.js、src/settings.js | 谱架、资料与封面编辑、设置 |
| src/database.js、src/backup.js、src/importer.js | 持久化、备份、重复处理 |
| src/parser.js、src/midi.js、src/notation.js | MusicXML、MXL、MIDI、谱面与分谱 |
| src/reader.js、src/annotations.js | 读谱与文字标注 |
| src/performance.js、src/performance-layout.js、src/pagination.js | 演奏设置、演奏排版、翻页和滚动 |
| src/audio.js、src/playback.js、src/mixer.js、src/media.js | 采样、播放时间轴、独奏与原曲 |
| src/exports.js、src/mp3.js、src/pdf.js | 文件导出 |
| src/demo.js、src/icons.js、styles/ | 内置练习片段、图标和分区样式 |
| src/updates.js、tools/worker.js、tools/release.mjs | 更新界面、离线缓存策略、版本生成 |
| lib/、s/ | 第三方库和内置乐器采样。许可信息见 lib/credits.txt 和 lib/sound.txt |

## 发布更新

使用 Node.js 22 或更高版本，无需安装 npm 依赖。

1. 修改功能模块和对应样式，在 `src/updates.js` 修改 VERSION。
2. 运行下列命令生成新版 `sw.js` 并测试。不要手改生成文件。新增顶层资源或新目录时同步更新 `tools/release.mjs` 的文件清单。
3. 将源码、资源及 `sw.js` 一起提交到发布分支。站点部署完成后，从原应用检查更新。不同站点各自维护版本。

```sh
npm run release
npm test
```

测试覆盖资源哈希、无网络缓存读取、拒绝损坏版本、复用未变更文件，以及八首简化乐谱在两种页面宽度下的排版与 MIDI 时间轴。更改数据库结构时另行编写迁移和旧备份恢复测试。
