# 《斩夜行》字体

菜单、战斗画布与录制工具共用 [typography.ts](../typography.ts)。现有题字保存在 [title.png](../../public/art/title.png)。六款字体按游戏字符集裁剪为 WOFF2，随项目提供的文件可直接构建。开发、运行与录制都无需在线字体服务。各字体的版权信息和 SIL OFL 1.1 全文见 [THIRD_PARTY_NOTICES.txt](../../public/THIRD_PARTY_NOTICES.txt)。

| 场合 | 文件 | 原始字体及版本 |
|---|---|---|
| 菜单、装备名称、标题英文 | Song | [思源宋体 CN SemiBold 2.003](https://github.com/adobe-fonts/source-han-serif/tree/release/SubsetOTF/CN) |
| 说明、小字号提示、键位 | Hei | [思源黑体 CN Medium 2.005](https://github.com/adobe-fonts/source-han-sans/tree/release/SubsetOTF/CN) |
| 对白、手记、题辞 | Kai | [霞鹜文楷 Regular 1.250](https://github.com/lxgw/LxgwWenKai)，取自 [lxgw-wenkai-webfont 1.7.0](https://www.npmjs.com/package/lxgw-wenkai-webfont/v/1.7.0) 的常规字重分片 |
| 章节名、区域名 | Script | [Long Cang 2.001](https://github.com/google/fonts/tree/main/ofl/longcang) |
| 招式、合体奥义、首领名 | Brush | [Ma Shan Zheng 2.003](https://github.com/google/fonts/tree/main/ofl/mashanzheng) |
| 生命、经验、冷却、伤害和成绩数字 | Digits | [Jersey 10 1.001](https://github.com/google/fonts/tree/main/ofl/jersey10) 的 0–9 |

## 更新字符集

新增剧情或招式后，可重新生成六份字体。将以下原始文件放在仓库外的同一目录，保留文楷分片的 files 子目录。

```text
SourceHanSerifCN-SemiBold.otf
SourceHanSansCN-Medium.otf
LongCang-Regular.ttf
MaShanZheng-Regular.ttf
Jersey10-Regular.ttf
files/lxgwwenkai-regular-subset-*.woff2
```

从项目根目录运行下列命令，把最后的路径换成上面的字库目录。

```sh
uv run --no-project --with fonttools==4.60.2 --with brotli==1.2.0 python tools/subset-fonts.py /path/to/fonts
npm run test:story
npm run test:duet
npm run build
node tools/check-offline.mjs dist/Nightfall-Blades.html output/Nightfall-Blades-DEV.html
```

脚本收集 src 顶层 TypeScript 文件、样式、入口 HTML 和录制脚本里的字符。书法字体的少量箭头与标点由内置文楷或宋体补齐，数字字形之外的状态文字由思源黑体绘制。新字若超出原始字体范围，生成脚本会报告缺字。自定义手柄名称等外部文本可以调用系统字体。
