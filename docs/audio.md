# 声音与录制

在主菜单选「游戏设置」。先调音乐、音效、环境音，再用「环境」和「配乐」分别选地点与战斗阶段。下方十个按钮可试听动作。调整值保存在当前浏览器。开发版支持在战斗中按 Tab 调音，录制时按 1 隐藏界面。

![试听面板](audio.jpg)

## 声音设计

- 主菜单使用 wipics 的《Menu Music》，以较慢速度播放。剧情、迷雾与后半关加入 SkyleTheFrench 的《Dark Place》。
- 关卡配乐由本项目的脚本生成。探索、交战、首领三条声轨均为 96 BPM、16 小节、40 秒。播放时共享起点，按战况渐变音量。探索层有拨弦、笛声与弦乐，交战层有节奏型和低鼓，首领层有密鼓和弦乐重音。鬼将进入狂暴后首领层加重。
- 每个地点有独立的环境混音。竹林有远鸟和虫鸣，石桥以流水为主，竹海突出风声，古村有余火，山门叠加低沉的氛围音乐。夜鸟、虫鸣与蛙声按区域间歇出现。
- 挥刀与命中分开播放。赤焰和苍雷的地面、空中、突进与上挑攻击都在命中时叠加切入、刃口摩擦声，击穿盾兵防御或打中精英敌人时加一层金属声。挥空只播放破风与衣料声。盾挡使用独立刀剑相击采样。设置里的「轻击」「重击」可试听赤焰的挥刀和命中。部分音效随机改变音高，按事件在镜头中的位置设置左右声像。重击和合体时配乐短暂降低，场景反射与低频延续。格挡成功时不会重复播放普通命中。
- 试听「烈焰斩」和「雷闪突进」时会播放完整的出手与命中。战斗中技能被打断只保留起手声，挥空能听到破风与元素声。命中时增加刀刃切入声，每次出招只播一次。雷闪传导时最多再加三声短促放电。取自 lentikula 的 Fire Spell Impact 3 与 Lightning Spell Impact 1、2，剪出四段采样。
- 赤焰的点火、持续燃烧和余烬分别使用三份录音。苍雷先响近雷，约 130 毫秒后叠入低沉滚雷。两种奥义都在战斗判定时播放一次主音效。双人合体时，点火和短雷分别从两人的站位同时响起，接着两道挥刀声从两侧切入。双刃交叉时触发一次爆发，火声先于雷声约 115 毫秒。设置面板可试听最后一拍。
- 敌人的起手、出招和命中分别播放。守住时只叠加格挡声，闪开时保留出招声。相同类型的预警在 150 毫秒内合并，出招和命中各有 65 毫秒的间隔，避免同类敌人围攻时叠音。弓手、术士和鬼将的提示按敌人位置设置声像，命中声按玩家所在位置播放。
- 敌方音效从 Tinysized SFX 中选了箭羽、皮革、口哨破风、金属撞击、枯枝、撕纸和金属扣七份录音。魔法与岩石声取自 lentikula 的 Earth Spell Impact 1、Plant Spell Impact 2 和 Ice Spell Impact 1。
- 游戏资源包括原有的 40 段拟音，以及新增的 61 段声音。其中 19 段来自 Tinysized SFX，29 段取自战斗合集的 28 份录音，10 段来自自然与环境录音，风、火星与放电三段由脚本生成。音乐单独计算。

## 随包授权

- `tools/score.mjs` 生成探索、交战、首领三首配乐，加 `--story` 生成其余四首章节配乐。`tools/soundbank.mjs` 合成 `arc`、`wind`、`embers` 三段音效。以上随包音频适用[素材许可](../ASSETS.md)，生成脚本适用 [MIT](../LICENSE)。
- `menu.mp3` 和 `shadow.mp3` 来自下表的菜单音乐和氛围曲。`foley.wav` 收录 Kenney 的 40 段拟音。`field.wav` 的 61 段声音中，除三段自制音效外，其余 58 段取自下表的第三方来源。战斗合集仅取用来源编号 s01、s02、s04、s06、s07、s08。
- 片段起点和时长见 [field.json](../src/field.json) 和 [foley.json](../src/foley.json)。无损转换为 FLAC 后沿用相同声明。

## 来源与重建

运行和构建时无需再下载声音文件。仓库保留混音脚本、音频文件和索引。第三方素材的来源标为 CC0，详见[随包声明](../public/THIRD_PARTY_NOTICES.txt)。以下说明针对重新制作素材的开发者。

| 作品 | 作者 | 采用部分 |
| --- | --- | --- |
| [Bonfire Being Lit](https://freesound.org/people/samararaine/sounds/186374/) | samararaine | 点燃，`186374_2421128-hq.mp3` |
| [R09-70-Building on Fire](https://freesound.org/people/craigsmith/sounds/483313/) | craigsmith | 火场，`483313_2524442-hq.mp3` |
| [Fire Crackling](https://opengameart.org/content/fire-crackling) | AntumDeluge | 余烬，`fire-1.wav` |
| [Loud Thunderclap](https://freesound.org/people/JPBILLINGSLEYJR/sounds/570351/) | JPBILLINGSLEYJR | 近雷，`570351_9786444-hq.mp3` |
| [thunder crack](https://freesound.org/people/cognito%20perceptu/sounds/347853/) | cognito perceptu | 滚雷，`347853_57789-hq.mp3` |
| [Fantasy Sound Effects (Tinysized SFX)](https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx) | Vehicle / Jan Schupke | 破风、出鞘、刃口摩擦、刀剑碰撞及敌方动作拟音 |
| [150 Combat Sound Effects](https://opengameart.org/content/150-combat-sound-effects) | untamedpixels 整理 | Kenney、CoMiGo、lentikula 的部分撞击、破碎、爆发与法术采样 |
| [Park ambiences](https://opengameart.org/content/park-ambiences) | Thimras | 鸟声文件开头 7.5 秒、溪水文件开头 7 秒，截取后交叉淡化循环 |
| [Bird,cricket,frog and mosquito sounds](https://opengameart.org/content/birdcricketfrog-and-mosquito-sounds) | Aj_ | 夜鸟、蛙和虫鸣 |
| [Menu Music](https://opengameart.org/content/menu-music-2) | wipics | 菜单曲 MP3 |
| [Dark Place (loop)](https://opengameart.org/content/dark-place-loop) | SkyleTheFrench | 氛围曲 OGG 转 MP3 |
| [50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) | Kenney | 原有脚步、布料、金属等拟音 |

在素材目录新建 `elements/`，放入表中前五份音频，保留表内文件名。四份 Freesound 录音使用 HQ MP3 预览版本，裁剪起点以该版本为准。

将 Tinysized SFX、战斗和自然声压缩包解压到同一素材目录，保留文件夹层级。确认该目录下有 `sfx-cc0`、`01_combat_melee`、`03_explosions_destruction`、`04_magic_spells`、`birdsCrickets`，以及 `park_ambience_birds.wav`、`park_ambience_river.wav`、`menu_1.mp3`、`dark_place.ogg`。脚本使用 Node.js 和带 MP3 编码器的 FFmpeg。

```sh
node tools/soundbank.mjs 素材目录
node tools/score.mjs
node tools/score.mjs --story
node tools/audio.mjs 旧版Kenney素材目录/OGG
```

`node tools/listen.mjs 旧版.html 新版.html` 用 Chrome 按相同的操作顺序从游戏音频输出录音，分别生成 `versions/sound-0.mp3`、`versions/sound-1.mp3`。两次战斗的走位与随机音色会有少量差异。录制仅包含游戏音频。

## 本地素材库

若已保存原始音频库，打开项目内的 `audio-library/index.html` 即可离线试听和筛选。上方重建命令中的素材目录可用 `audio-library/originals`，Kenney 音源位于 `audio-library/originals/OGG`。本地音频库独立于游戏发布包，包含额外的备选音频和许可说明。
