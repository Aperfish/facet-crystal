<div align="center">

<img src=".claude-plugin/icon.png" width="128" alt="Facet crystal 图标" />

# Facet crystal

**为 Claude 桌面版 Code 标签页带来水晶主题、GPU 地平线辉光，以及两只手绘像素桌宠。**

[English](./README.md) · 简体中文

四套水晶外观 · GPU 辉光与水波纹 · 切面玻璃气泡 · 水晶状态环 · 实时底栏统计 · 用量与设置面板 · Claude蟹 & Gemini猫 桌宠 · 水晶提示音 · 四种界面语言

[Releases](https://github.com/Aperfish/facet-crystal/releases) · [Issues](https://github.com/Aperfish/facet-crystal/issues) · [NOTICE](./NOTICE) · [许可证](./LICENSE)

[![Release](https://img.shields.io/github/v/release/Aperfish/facet-crystal?label=Release)](https://github.com/Aperfish/facet-crystal/releases)
![Version](https://img.shields.io/badge/version-1.0.1-d97757)
![Platform](https://img.shields.io/badge/platform-Claude%20Desktop%20%C2%B7%20Code%20tab-8c3f27)
[![License](https://img.shields.io/badge/license-GPL--3.0--only-blue)](./LICENSE)
[![Attribution](https://img.shields.io/badge/attribution-required%20(NOTICE)-f6bd60)](./NOTICE)

<img src="docs/preview.gif" width="860" alt="Code 标签页中的 Facet crystal：暖色地平线辉光，Claude蟹 在问号下思考，Gemini猫 在打盹，以及底栏统计" />

<sub>Code 标签页中的 Facet crystal：暖色地平线辉光、工作指示器、问号下思考的 Claude蟹 与打盹的 Gemini猫，以及底栏统计。</sub>

</div>

> **非关联与商标声明**
>
> Facet crystal（插件 id `facet`，命令 `/facet`）是一个独立的非官方 mod。它是 [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) 的衍生作品，以 GPL-3.0-only 授权，**不是** Obsidian Prism 的官方版本。它与 Obsidian Prism 作者、Anthropic 和 Google 均无关联，也未获得其赞助或认可。
> “Claude” 是 Anthropic, PBC 的商标，“Gemini” 是 Google LLC 的商标。桌宠名称提及这些产品，仅用于说明每只桌宠代表哪个助手。
> 详见 [NOTICE](./NOTICE) 与 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。

> [!IMPORTANT]
> Facet crystal **只能在 Claude 桌面版的 Code 标签页中使用**（Windows 与 macOS）。它不支持终端里的 `claude` CLI、VS Code 或 JetBrains 扩展、网页版 claude.ai、移动端 App，也不支持桌面版的 Chat 标签页。

---

## 亮点

- **桌宠从零重绘。** Claude蟹（一只高个子的赤陶色像素蟹）和 Gemini猫（一只紫色像素猫）是专为 Facet 逐帧绘制的原创像素画，没有使用任何 Prism 或 Clawd 的像素。它们会对每一轮对话的各个阶段作出反应，可以摸、喂、扔、叠起来，还有自己的作息。
- **只有两样东西原样沿用。** Prism 的四套配色和水晶状态环是仅有的直接复用部分。其余全部是为 Claude Code mod API 新写的代码：背景着色器、玻璃表面、底栏、面板、对话样式、音效、桌宠舞台以及美术本身。
- **为 Code 标签页而做。** Facet 接入桌面版自身的主题、背景、底栏、面板、右键菜单和对话插槽，不会挡住 App 的控件。
- **说你的语言。** Facet 写出的所有文字，从底栏、面板到菜单和 `/facet` 的回复，都有简体中文、繁體中文、日本語和 English 四种版本，默认跟随系统语言。
- **切换快，也容易调低。** 每个部分都有独立开关，三个一键预设在辉光与续航之间取舍；系统开启“减少动态效果”时动画会停下。

## 为什么是 Facet crystal

[Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) 通过注入窗口来装扮 Antigravity。Claude 桌面版没有这样的入口，但它的 Code 标签页可以运行 mod：通过带类型的 API 绘制背景、设置主题颜色、添加行、面板和菜单项的钩子。Facet crystal 把 Prism 的外观和趣味带到了这套 API 上。因为几乎没有什么能直接搬过来，几乎所有部分都是重写的。

| 部分 | 在 Facet crystal 中的状态 |
| --- | --- |
| 四套配色（Obsidian Dark、Daylight Crystal、Warm Charcoal、Warm Alabaster） | **复用。** 数值取自 Prism 的 `style.css`，映射到桌面版设计系统的颜色上。 |
| 水晶状态环（锥形轨道环、等待点、对勾、叉号） | **复用。** 移植自 Prism 的 `style.css`，以 SVG 绘制在 Facet 的工具行上。 |
| 桌宠 Claude蟹 和 Gemini猫 | **重绘。** 原创像素画，由 `tools/build_facet_pets.py` 生成。 |
| 桌宠舞台、反应与小剧场 | **重写。** 输入框上方横栏里的全新 TypeScript，编排参照 Prism 的双吉祥物设计。 |
| 地平线辉光、水波纹、光晕、棱镜边框 | **重写。** 全新的 WebGL 着色器加矢量 SVG 后备方案，节奏与手感参照 Prism 的波纹、光晕和边框画布。 |
| 底栏统计、用量面板、设置面板 | **重写。** 基于 App 自身组件构建的新面板与状态行。 |
| 切面气泡、工具行、折叠、音效、壁纸 | **重写。** 新的矢量填充、对话钩子和音频素材。 |

NOTICE 中逐个文件列出了 Facet 的哪些功能参照了 Prism 设计的哪些部分。

## 功能一览

### 1. 外观

共有六种外观。两种自动外观跟随系统的浅色或深色设置，四种固定外观保持不变。

| 外观 | 命令 | 深色 | 浅色 | 说明 |
| --- | --- | --- | --- | --- |
| Obsidian（默认） | `/facet obsidian` | Obsidian Dark | Daylight Crystal | 冷调烟熏黑曜石，钴蓝与鸢尾紫辉光 |
| Warm | `/facet warm` | Warm Charcoal | Warm Alabaster | 赤陶与琥珀 |
| Obsidian Dark | `/facet obsidian-dark` | ● | | 固定深色 |
| Daylight Crystal | `/facet daylight-crystal` | | ● | 固定浅色 |
| Warm Charcoal | `/facet warm-charcoal` | ● | | 固定深色 |
| Warm Alabaster | `/facet warm-alabaster` | | ● | 固定浅色 |

每种外观还会按烟熏玻璃的层级设置各个表面、匹配的代码主题和强调色。你还可以继续微调：

- **强调色：** `/facet accent follow|cobalt|iris|amber|mono`
- **圆角：** `/facet corner sharp|balanced|soft`
- **消息气泡：** `/facet bubble classic|prism|aura`。三种都是带切角、顶部高光、内斜面和光泽的切面矢量气泡；`prism` 加上棱镜边，`aura` 加上强调色光晕。
- **玻璃：** `/facet glass <10-90>` 设置面板在辉光上的不透明度，`/facet blur <0-64>` 设置面板后辉光的模糊程度。

### 2. 背景：地平线辉光、水波纹与光晕

- **GPU 地平线辉光。** WebGL2 着色器在对话后面绘制辉光，使用线性光混合、胶片式高光压缩和抖动。无法运行着色器时（减少动态效果、较旧的版本），由矢量 SVG 场景代替。
- **水波纹。** 点击会在背景上激起波纹，指针会留下拖尾。`/facet ripple off|home|on`：默认的 `home` 只在空对话里产生波纹。
- **会说话的光晕。** 回复开始时辉光涌起，Claude 等你操作时（包括权限提示）转为琥珀色，出错时泛起玫红，长任务完成时以翡翠色回响。`/facet aura <0-100>` 设置强度，0 为关闭。
- **棱镜边框。** 输入框周围的光会随指针移动并带棱镜色散，Claude 工作时会闪烁。`/facet rim default|warm|cobalt|iris|amber|mono`。
- **动态与帧率。** `/facet motion off|subtle|standard|ultra` 与 `/facet fps 30|60`。
- **自定义壁纸。** 用 `python -I tools/vectorize_wallpaper.py "<图片>" "<输出.svg>"`（需要 Pillow）把图片转成矢量 SVG，然后运行 `/facet wallpaper "<输出.svg>"`。壁纸位于辉光之下，并会随波纹弯曲。用 `/facet wallpaper opacity|blur|dim|scrim <n>` 调整，或用 `/facet wallpaper off` 移除。

### 3. 桌宠：Claude蟹 & Gemini猫

两只像素桌宠住在输入框上方的横栏里，都是专为 Facet 从零绘制的。`/facet pets on|off` 显示或隐藏它们，`/facet pets duo|shard` 显示两只或只显示 Claude蟹。

**它们跟着对话走**

| Claude 在做什么 | Claude蟹 | Gemini猫 |
| --- | --- | --- |
| 思考 | 在问号下摆出思考姿势 | 打盹直到工作完成 |
| 写回复或运行工具 | 埋头打字 | 打盹 |
| 编辑文件 | 编辑落地时敬礼 | |
| 工具失败 | 吓一跳 | |
| 向你提问或等待权限 | 先站直，再好奇地向左歪头 8° | |
| 一轮结束 | 15 秒以上的长轮次欢呼，短轮次蹦一下 | 跟着欢呼或蹦跳 |
| 一轮失败或被停止 | 生气或担心 | 一脸担心 |
| 从回复中复制代码 | 对复制作出反应 | |
| 推理强度调到 high 及以上 | 一阵干劲 | |

**它们回应你**

| 你这样做 | 它们这样做 |
| --- | --- |
| 单击 | 摸摸头或转圈跳 |
| 快速点击四次 | 挠痒痒 |
| 右键（或 Shift+单击） | 吃甜甜圈 |
| Alt+单击 | 喝咖啡 |
| 拖动、甩动再松手 | 被拎着时晃荡，松手后带着惯性飞出去，落地弹跳 |
| 把一只丢到另一只身上 | 叠在一起，下面那只被压扁 |
| 在输入框里打字 | Claude蟹 跟着写；以 `?`（或 `？`）结尾时它会歪头，`!`（或 `！`）会吓它一跳 |

**它们有自己的生活**

- **斜杠命令小剧场。** `/plan`、`/goal`、`/boost`、`/teamwork`、`/swarm`、`/browser`、`/compact`、`/schedule`、`/grill-me` 和 `/learn` 各有一段双宠短剧。
- **二重奏。** 空闲时它们会互相打招呼、隔着横栏点头、一起看书，或者猫蹭蹭蟹。
- **日常小剧场。** 伸懒腰、打哈欠、挥手、转圈、吃零食、东张西望；深夜更容易打哈欠和伸懒腰，还有一个罕见彩蛋。
- **睡觉。** 3 分钟无操作后（23:00 到 5:00 为 2 分钟）它们会打哈欠睡着，头顶冒出 Z。任何操作都会叫醒它们。
- **表情气泡。** 像素风的 ?、!、Z、爱心、火花、音符、青筋和汗滴气泡浮在桌宠头顶，并跟着它移动。

### 4. 工作指示器与对话

- **水晶转圈。** 状态只显示「处理中」时由旋转的棱镜水晶取代指示器；思考中、正在执行指令等具体步骤保留 Claude 原本的动画。`/facet spinner on|off`。
- **工具行上的水晶状态环。** 工具行显示运行中、等待、完成、待办和出错五种状态环，并带耗时、顶部对齐的行和徽标。`/facet toolrows on|off`。
- **折叠。** 48 行及以上的代码块会有折叠胶囊和复制按钮。长工具输出（Bash、Read、Grep、Glob、WebFetch、MCP）和长粘贴提示也会折叠。`/facet fold on|off`。

### 5. 底栏统计

一行紧凑的统计位于底栏的状态位，在模型与推理强度旁边：

`3轮 12步 · 48 tok/s · 首字 1.2s · 86.4K · 命中 91%`

它显示轮次与步数、按流式时间计算的输出速度、首字延迟、token 数和提示缓存命中率。桌面端限制了这个位置的宽度，放不下时依次省略首字延迟、缓存命中率、输出速度；轮次、步数和 token 数始终保留。这些数据随对话保存，重新打开对话时会回来。`/facet hud on|off` 隐藏这一行和边框。

### 6. 用量面板与设置面板

**用量面板：** `/facet usage`，或右键 → 打开 Facet crystal 用量。

- **概览卡片：** 上下文占用（80% 起琥珀色，92% 起玫红）、缓存命中率、速度和配额。
- **上下文：** 占用明细，上下文达到 70% 后出现压缩按钮。
- **Token 与速度：** token 构成图、tok/s 走势和四项速度数据。
- **提示缓存：** 到期倒计时、未命中原因和重新缓存的成本。
- **配额：** 5 小时与每周窗口，各带进度标记、重置倒计时和触顶时间估算，另含消费上限。
- **子代理：** 主对话与子代理分开记账。

**设置面板：** `/facet settings`，或用量面板里的 ⚙ 按钮。

- **标签页：** 外观、工作区、模块和关于，每个开关都有对应控件。
- **预设：** 全光学、深度专注和静默节能。
- **复制与导入：** 把全部设置复制为 JSON，或导入设置。

### 7. 语言

Facet 自己的文字有四种语言：简体中文、繁體中文、日本語和 English，覆盖底栏、两个面板、右键菜单项、折叠胶囊以及所有 `/facet` 回复。默认跟随系统语言：中文系统按文字和地区选择简体或繁体，日语系统选择日本語，其他系统使用 English。

- **指定语言：** `/facet lang zh-cn|zh-tw|ja|en`，或用 `/facet lang auto` 重新跟随系统。
- **或在面板里选：** 设置面板“外观”标签页中的“语言”控件，每种语言都以它自己的名字列出。

切换立即生效，并在会话之间保留。它只影响 Facet 的文字，App 自身的界面仍使用 App 的语言。

### 8. 更多

- **右键“/btw”。** 选中文字后右键，选择“/btw 追问选中内容”，即可在不打断当前任务的情况下就它追问。`/facet menu on|off`。
- **水晶提示音。** 一轮结束、出错以及 Claude 等你操作时会响起轻柔的提示音。`/facet sound on|off`。`/facet sound tool on|off` 会在每个工具启动时加一声轻响。
- **与 theme-examples 共存。** 与 Anthropic 官方的 `theme-examples` 插件一起使用时，用 `/custom-theme <名称>` 选择背景，Facet 会在其上保留自己的颜色、气泡、工具行、底栏和桌宠。`/custom-theme off` 恢复 Facet 自己的辉光。
- **以正确的外观打开。** Facet 会记住上一次的外观，并在会话开始时最先设置它，重启的对话不会闪一下默认主题。

<details>
<summary><b>技术细节</b></summary>

- **入口。** 一个钩子模块 `hooks/register.tsx` 注册 `/facet`，并挂接 `Backdrop`、`AbovePrompt`、`ContextMenu`、`ToolUse` 和 `Pane` 的 `ui.render`，以及轮次、步骤、工具调用、提示和复制事件。
- **主题。** `$.theme.set` 接收由配色（`hooks/palettes.js`）生成的颜色，以及背景、样式和音效素材。
- **背景。** `hooks/backdrop-shader.ts` 是带乒乓波纹缓冲的 WebGL2 片段着色器，由 `tools/sync-shader-fps.mjs` 维护 30 与 60 fps 两个版本。`hooks/scene.js` 是 SVG 后备方案。
- **桌宠。** `hooks/pets-stage.ts` 负责舞台物理：拖动、投掷、弹跳、叠放、二重奏和日常小剧场。`hooks/pet-touch.tsx` 是桌面端客户端，逐帧跟随指针。`hooks/clean-pixels.js` 存放美术，由 `tools/build_facet_pets.py` 生成。
- **语言。** `hooks/i18n.js` 以原文为键，存放 Facet 每一行文字的四种语言版本。没有译文的行按原文显示；测试会检查每一行四种语言齐全、占位符一致。
- **保存的状态。** 底栏数据存在 `$.state` 中并设为 `lasts: 'transcript'`，随对话保留。设置存在 mod 的 store 中，跨会话保留。
- **测试。** 16 个测试文件，用 `claude plugin test` 运行。

</details>

## 快速开始

> [!IMPORTANT]
> 你需要 **Claude 桌面版**，并在其 **Code** 标签页中开启会话。Facet crystal 基于桌面版自带的 Claude Code 引擎（2.1.334 与 2.1.335）构建和测试。可在 Code 标签页中用 `/status` 查看你的版本。只保留一份启用的 Facet。

### 方式 A：从 Release 安装（推荐）

1. 从 [Releases](https://github.com/Aperfish/facet-crystal/releases) 下载 `facet-crystal-v<版本>.zip`。可以用旁边的 `.sha256` 文件校验。
2. 解压到 `~/.claude/skills/` 下新建的 `facet` 文件夹。在 Windows 上，清单文件应位于 `%USERPROFILE%\.claude\skills\facet\.claude-plugin\plugin.json`。
3. 在 Code 标签页中开启新的本地会话，并在 `/plugin` 中确认 Facet 已启用。
4. 试几条命令：

   ```text
   /facet warm
   /facet settings
   /facet usage
   /facet lang zh-cn
   ```

### 方式 B：从源码安装

```sh
git clone https://github.com/Aperfish/facet-crystal.git ~/.claude/skills/facet
```

然后按方式 A 的第 3、4 步操作。

### 常见问题

<details>
<summary><b>能在终端、VS Code 或 Chat 标签页中使用吗？</b></summary>

不能。Facet 绘制在只有桌面版 Code 标签页才提供的插槽中，例如背景、输入框上方的横栏、面板和右键菜单。
</details>

<details>
<summary><b>App 的“设置 → 插件”里为什么找不到 Facet 的设置？</b></summary>

那个页面只对从插件市场安装的插件显示。用 ZIP 安装时，请使用 `/facet settings`。
</details>

<details>
<summary><b>辉光或桌宠不动。</b></summary>

确认系统的“减少动态效果”已关闭，且动态不是 `off`（`/facet motion standard`）。空闲几分钟的桌宠已经睡着了，点一下就能叫醒。
</details>

<details>
<summary><b>怎样更省电？</b></summary>

在设置面板中选择“静默节能”预设，或运行 `/facet motion subtle` 和 `/facet fps 30`。
</details>

<details>
<summary><b>Facet 的文字语言不对。</b></summary>

运行 `/facet lang zh-cn`（或 `zh-tw`、`ja`、`en`）指定语言，或在设置面板“外观”标签页的“语言”中选择。`/facet lang auto` 恢复跟随系统。
</details>

<details>
<summary><b>怎样卸载？</b></summary>

删除 `~/.claude/skills/facet` 文件夹并开启新会话。卸载后，Facet 保存的设置会留在 App 的 store 里，不再被使用。
</details>

<details>
<summary><b>全部命令</b></summary>

| 命令 | 作用 |
| --- | --- |
| `/facet` | 列出外观和命令 |
| `/facet <外观>` | `obsidian`、`warm`、`obsidian-dark`、`daylight-crystal`、`warm-charcoal`、`warm-alabaster` |
| `/facet usage` / `settings` / `about` | 打开用量面板、设置面板或致谢 |
| `/facet motion off\|subtle\|standard\|ultra` | 背景动态程度（`on` 即 `ultra`） |
| `/facet fps 30\|60` | 背景帧率上限 |
| `/facet glass <10-90>` | 面板在辉光上的不透明度（默认 40） |
| `/facet blur <0-64>` | 玻璃模糊 |
| `/facet aura <0-100>` | 辉光强度，0 为关闭 |
| `/facet rim default\|warm\|cobalt\|iris\|amber\|mono` | 输入框边框颜色 |
| `/facet accent follow\|cobalt\|iris\|amber\|mono` | 强调色 |
| `/facet corner sharp\|balanced\|soft` | 圆角 |
| `/facet bubble classic\|prism\|aura` | 消息气泡样式 |
| `/facet ripple off\|home\|on` | 点击在哪里激起波纹 |
| `/facet wallpaper <file.svg>\|off` | 自定义矢量壁纸 |
| `/facet wallpaper opacity\|blur\|dim\|scrim <n>` | 壁纸合成参数 |
| `/facet pets on\|off`、`/facet pets duo\|shard` | 桌宠，两只或只有 Claude蟹 |
| `/facet hud\|spinner\|fold\|toolrows\|menu on\|off` | 底栏与边框、转圈、折叠、工具行、右键菜单项 |
| `/facet sound on\|off`、`/facet sound tool on\|off` | 水晶提示音与工具轻响 |
| `/facet lang auto\|zh-cn\|zh-tw\|ja\|en` | Facet 的语言；`auto` 跟随系统 |

</details>

<details>
<summary><b>开发与仓库结构</b></summary>

```sh
claude plugin validate --strict .
claude plugin test .
claude --plugin-dir .
```

用 `--plugin-dir` 启动的会话会把与版本匹配的 SDK 声明写入 `.claude-plugin/types/`。

重新生成桌宠美术：`python -I tools/build_facet_pets.py hooks/clean-pixels.js`。预览精灵图集（需要 Pillow）：`python tools/preview_facet_pets.py <输出目录>`。

```text
.claude-plugin/     plugin.json、图标
hooks/              mod 本体：register.tsx 及各部分，旁边是 *.test.ts(x)
  palettes.js         四套配色（复用自 Prism）
  status-ring.js      水晶状态环（复用自 Prism）
  clean-pixels.js     Claude蟹 与 Gemini猫 像素画（原创）
  pets-stage.ts       桌宠舞台物理与小剧场
  pet-touch.tsx       桌宠绘制与手势
  backdrop-shader.ts  GPU 辉光、波纹、光晕、边框
  hud-row.tsx         底栏统计
  panes.tsx           用量与设置面板
  transcript.tsx      工具行与折叠
  i18n.js             四种语言
tools/              美术生成、精灵预览、壁纸矢量化、同步脚本
types/              mod 的状态契约
```

</details>

## 许可证、衍生规则与引用

Facet crystal 以 **GPL-3.0-only** 授权，见 [LICENSE](./LICENSE)。作为 Obsidian Prism 的衍生作品，它带有 Prism 的署名与不背书条款（GPL-3.0 第 7 条），详见 [NOTICE](./NOTICE) 与 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。每个改动过的文件都带有注明日期的 “Modified” 说明。

**例外：** `hooks/make-colors.js` 与 `hooks/make-colors.d.ts` 是 Claude Code mod 创作工具包中 Anthropic 的主题颜色辅助文件，按工具包的指示原样复制。它们版权归 Anthropic PBC 所有，不属于 GPL-3.0；Facet 的许可证不涵盖它们。

如果你 fork 或再分发 Facet crystal，必须：

- 保留 LICENSE、NOTICE 与 THIRD_PARTY_NOTICES.md；
- 保持署名可见；
- 用日期标注你的改动；
- 不把你的 fork 说成 Obsidian Prism，也不暗示得到其作者认可。

你可以在自己的 README 中写上：

```markdown
Based on [Facet crystal](https://github.com/Aperfish/facet-crystal), a Claude Code desktop
derivative of [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) by RMvdesi.
Licensed GPL-3.0-only. Not affiliated with or endorsed by RMvdesi, Anthropic or Google.
```
