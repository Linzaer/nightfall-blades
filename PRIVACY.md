# 《斩夜行》本地数据说明 · Local data in Nightfall Blades

## 中文

本项目提供的游戏无需账号。单文件 HTML 可断网游玩。游戏代码没有接入广告、统计、崩溃上报或云存档服务。访问网页版或下载文件时，提供页面或文件的服务器仍会收到正常的网络请求，具体记录方式由服务提供方决定。

- 游戏初次运行会读取浏览器语言。游玩时会处理键盘、指针和手柄输入。手柄改键时，浏览器提供的设备标识可能会用作本地映射的索引。
- 石灯进度、历史备份、成就、最佳纪录、语言、音量和操作偏好保存在当前浏览器的 `localStorage` 中。保存项使用 `tb-` 前缀、`tbBindings`、`tbDead`、`tbMuted` 和 `nightfall-language`。手动恢复损坏的槽位时，可能会在本地保留损坏数据的副本。
- 导出文件包含当前单人和双人进度、保存时间、成就及纪录。文件不含历史备份、设备标识和按键设置。导入只在本机读取你选择的文件。分享存档会让收件人看到游戏进度与时间。
- 同一浏览器配置下能访问该存储空间的人或同源脚本可能读到这些数据。建议将网页版部署在独立来源。清除对应站点或本地文件的浏览器数据会影响存档和偏好。清除前请先导出需要保留的进度。已下载的 JSON 需单独删除。
- 提交公开问题时，请删去截图中的个人信息、路径和浏览器账号。通常只需提供游戏版本、浏览器、系统和复现步骤。

## English

The supplied game requires no account. The standalone HTML runs offline. The game includes no advertising, analytics, crash reporting or cloud save service. When you visit a hosted build or download files, the hosting provider receives normal web requests and may keep its own logs.

- The game reads the browser language on first use and processes keyboard, pointer and gamepad input. Remapping a controller may use its browser-provided identifier as a local lookup key.
- Checkpoints, backups, achievements, records, language, volume and controls use browser `localStorage`. Keys include the `tb-` prefix, `tbBindings`, `tbDead`, `tbMuted` and `nightfall-language`. Manual recovery of a damaged slot may leave a local copy of the damaged data.
- Exports contain current solo and co-op saves, save times, achievements and records. They exclude backup history, device identifiers and control mappings. Imports read the selected file locally. Sharing a save reveals your progress and timestamps.
- People with access to the same browser storage and scripts on the same origin may be able to read this data. A dedicated origin is recommended for web hosting. Export your progress before clearing browser data for the site or local file. Delete downloaded JSON files separately.
- Remove personal details, local paths and browser accounts from public screenshots. Game version, browser, operating system and reproduction steps are usually enough for bug reports.
