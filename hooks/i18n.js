// SPDX-License-Identifier: GPL-3.0-only
// Facet crystal — a Claude Code desktop derivative of Obsidian Prism (https://github.com/RMvdesi/obsidian-prism)
// Modified 2026-12-06: new file. Facet's own text in Simplified Chinese, Traditional Chinese,
// Japanese and English: /facet lang, or follow the system's locale.

/** The language choices: auto follows the system's locale. Lowercase, as the settings table reads values. */
export const LANGS = ['auto', 'zh-cn', 'zh-tw', 'ja', 'en']
export const DEFAULT_LANG = 'auto'
/** Each language by its own name; auto is translated where it is drawn. */
export const LANG_NAMES = { auto: '自动', 'zh-cn': '简体中文', 'zh-tw': '繁體中文', ja: '日本語', en: 'English' }
/** Other ways to name a language in /facet lang or an imported config. */
export const LANG_ALIASES = {
  zh: 'zh-cn', cn: 'zh-cn', 'zh-hans': 'zh-cn', sc: 'zh-cn', chs: 'zh-cn',
  tw: 'zh-tw', hk: 'zh-tw', 'zh-hant': 'zh-tw', 'zh-hk': 'zh-tw', tc: 'zh-tw', cht: 'zh-tw',
  jp: 'ja', 'ja-jp': 'ja', english: 'en', 'en-us': 'en', 'en-gb': 'en',
  system: 'auto', follow: 'auto',
}

/** The Facet language for a BCP 47 locale: Chinese by script or region, Japanese, else English. */
export function langOfLocale(locale) {
  const l = String(locale ?? '').toLowerCase()

  if (l === '') return 'zh-cn'
  if (l.startsWith('zh')) return /hant|-tw|-hk|-mo/.test(l) ? 'zh-tw' : 'zh-cn'
  if (l.startsWith('ja')) return 'ja'
  return 'en'
}

/**
 * The system's locale as the runtime reports it, or '' where it cannot say. A locale set on
 * `globalThis.__FACET_LOCALE__` comes first: the tests pin theirs with it.
 */
export function systemLocale() {
  const pinned = globalThis.__FACET_LOCALE__
  if (typeof pinned === 'string') return pinned
  try {
    return typeof Intl === 'undefined' ? '' : Intl.DateTimeFormat().resolvedOptions().locale ?? ''
  } catch {
    return ''
  }
}

/** A choice (or an alias) to the language shown: auto and anything unknown follow the system. */
export function resolveLang(choice) {
  const c = typeof choice === 'string' ? choice.trim().toLowerCase() : ''
  const named = Object.prototype.hasOwnProperty.call(LANG_ALIASES, c) ? LANG_ALIASES[c] : c

  return named !== 'auto' && LANGS.includes(named) ? named : langOfLocale(systemLocale())
}

/** Resolved when first needed, so a pinned locale set after this module loads still counts. */
let current = null

/** Sets the language Facet's text is drawn in; resolves auto. Returns the language now shown. */
export function setLang(choice) {
  current = resolveLang(choice)
  return current
}

/** The language Facet's text is drawn in now (never auto). */
export function currentLang() {
  if (current === null) current = resolveLang(DEFAULT_LANG)
  return current
}

const DICT = {}
/** A Simplified Chinese source line and its other three. */
function zh(src, tw, ja, en) {
  DICT[src] = { 'zh-tw': tw, ja, en }
}
/** An English source line and its other three. */
function enSrc(src, cn, tw, ja) {
  DICT[src] = { 'zh-cn': cn, 'zh-tw': tw, ja }
}

/**
 * `src` in the current language, with `{name}` filled from `vars`. The source line is the text
 * when no translation is known, so a line left out still reads.
 */
export function tr(src, vars) {
  const row = DICT[src]
  const text = (row && row[currentLang()]) ?? src

  return vars === undefined ? text : text.replace(/\{(\w+)\}/g, (all, name) => (name in vars ? String(vars[name]) : all))
}

/** Joins a list the way the current language writes one. */
export function trList(items) {
  return items.join(tr('、'))
}

/** Every source line and its translations, as [source, { language: text }] (for the tests). */
export function translationEntries() {
  return Object.entries(DICT)
}

/** Whether every source line has all its languages (for the tests). */
export function missingTranslations() {
  const out = []

  for (const [src, row] of Object.entries(DICT)) {
    for (const lang of ['zh-cn', 'zh-tw', 'ja', 'en']) {
      if (lang in row && (typeof row[lang] !== 'string' || row[lang] === '')) out.push(`${lang}: ${src}`)
    }
  }
  return out
}

// ── Common words ───────────────────────────────────────────────────────────────
zh('、', '、', '、', ', ')
zh('{field}（{reason}）', '{field}（{reason}）', '{field}（{reason}）', '{field} ({reason})')
zh('自动', '自動', '自動', 'Auto')
enSrc('on', '开', '開', 'オン')
enSrc('off', '关', '關', 'オフ')

// ── Footer and pill (hud-row.tsx, hud.js) ───────────────────────────────────────
zh('{turns}轮 {steps}步', '{turns}輪 {steps}步', '{turns}ターン {steps}ステップ', '{turns} turns {steps} steps')
zh('首字 {s}s', '首字 {s}s', '初回 {s}s', 'TTFT {s}s')
zh('命中 {p}%', '命中 {p}%', 'ヒット {p}%', 'hit {p}%')
zh('{turns} 轮 {steps} 步', '{turns} 輪 {steps} 步', '{turns} ターン {steps} ステップ', '{turns} turns {steps} steps')
zh('缓存命中 {p}%', '快取命中 {p}%', 'キャッシュヒット {p}%', 'cache hit {p}%')
zh('周 {p}%', '週 {p}%', '週 {p}%', 'week {p}%')

// ── Look labels (palettes.js, settings-schema.js) ───────────────────────────────
zh('跟随主题', '跟隨主題', 'テーマに従う', 'Follow look')
zh('钴蓝', '鈷藍', 'コバルト', 'Cobalt')
zh('鸢尾紫', '鳶尾紫', 'アイリス', 'Iris')
zh('琥珀', '琥珀', 'アンバー', 'Amber')
zh('素灰', '素灰', 'グレー', 'Mono')
zh('利落', '俐落', 'シャープ', 'Sharp')
zh('均衡', '均衡', 'バランス', 'Balanced')
zh('圆润', '圓潤', 'ソフト', 'Soft')
zh('默认', '預設', 'デフォルト', 'Default')
zh('暖光', '暖光', 'ウォーム', 'Warm')
zh('关闭', '關閉', 'オフ', 'Off')
zh('克制', '克制', '控えめ', 'Subtle')
zh('标准', '標準', '標準', 'Standard')
zh('完整', '完整', 'フル', 'Full')
zh('关', '關', 'オフ', 'Off')
zh('{n} 帧', '{n} 幀', '{n} fps', '{n} fps')

// ── Settings table (settings-schema.js) ─────────────────────────────────────────
zh('主题', '主題', 'テーマ', 'Look')
zh('自动版随系统明暗切换，带「固定」的只用一种。', '自動版隨系統明暗切換，標示「固定」的只用一種。',
  '自動版はシステムの明暗に合わせて切り替わり、「固定」は片方だけを使います。',
  'Automatic looks follow the system light or dark setting; pinned ones always use one.')
zh('强调色', '強調色', 'アクセントカラー', 'Accent')
zh('整套主题的强调色；跟随主题就用主题自己的。', '整套主題的強調色；跟隨主題就用主題自己的。',
  'テーマ全体のアクセントカラー。「テーマに従う」ならテーマ自身の色を使います。',
  "The accent color of the whole look; Follow look keeps the look's own.")
zh('圆角', '圓角', '角の丸み', 'Corners')
zh('消息气泡和工具行的圆角大小。', '訊息泡泡和工具列的圓角大小。', 'メッセージの吹き出しとツール行の角の丸み。',
  'How round message bubbles and tool rows are.')
zh('背景光晕强度', '背景光暈強度', '背景の光の強さ', 'Glow strength')
zh('0 关掉光晕，页面保持纯色。', '0 關掉光暈，頁面保持純色。', '0 で光を消し、ページは単色のままになります。',
  '0 turns the glow off and leaves the page plain.')
zh('动效档位', '動效檔位', 'モーション', 'Motion')
zh('关闭没有背景光晕；克制只留静止的光晕；标准让光晕流动，不带回复开始时的光涌和长任务结束的回波；完整全开。系统开了「减少动态效果」时会停下来。',
  '關閉沒有背景光暈；克制只留靜止的光暈；標準讓光暈流動，不帶回覆開始時的光湧和長任務結束的回波；完整全開。系統開啟「減少動態效果」時會停下來。',
  'オフは背景の光なし。控えめは静止した光だけ。標準は光が流れますが、返信開始時の高まりと長いタスク終了時の余韻はありません。フルはすべてオン。システムで動きを減らす設定がオンだと止まります。',
  'Off: no glow. Subtle: a still glow. Standard: a flowing glow, without the surge when a reply starts or the echo after a long task. Full: everything. It stops when the system reduces motion.')
zh('帧率上限', '幀率上限', 'フレームレート上限', 'Frame-rate cap')
zh('流动光晕每秒最多画几帧，60 更顺滑也更耗电；动效在标准或完整时才有用。',
  '流動光暈每秒最多畫幾幀，60 更順暢也更耗電；動效在標準或完整時才有用。',
  '流れる光を毎秒何フレームまで描くか。60 は滑らかですが電力を多く使います。モーションが標準かフルのときだけ効きます。',
  'How many frames a second the flowing glow draws at most; 60 is smoother and uses more power. Only matters at Standard or Full motion.')
zh('面板不透明度', '面板不透明度', 'パネルの不透明度', 'Panel opacity')
zh('侧边栏等磨砂面板盖在光晕上的不透明度，越低越透。', '側邊欄等磨砂面板蓋在光暈上的不透明度，越低越透。',
  'サイドバーなどのすりガラスのパネルが光の上でどれだけ不透明か。低いほど透けます。',
  'How opaque the sidebar and other frosted panels are over the glow; lower is clearer.')
zh('玻璃模糊', '玻璃模糊', 'ガラスのぼかし', 'Glass blur')
zh('磨砂面板后面光晕的模糊程度。', '磨砂面板後面光暈的模糊程度。', 'すりガラスの後ろの光のぼかし具合。',
  'How much the glow blurs behind frosted panels.')
zh('输入框光色', '輸入框光色', '入力欄の光の色', 'Rim color')
zh('输入框一圈光边的颜色。', '輸入框一圈光邊的顏色。', '入力欄を囲む光の色。', 'The color of the light around the message box.')
zh('桌宠角色', '桌寵角色', 'ペットの顔ぶれ', 'Companion set')
zh('选择双宠或仅显示 Claude蟹。', '選擇雙寵或只顯示 Claude蟹。', '2 匹か Claude蟹 だけかを選びます。', 'Both companions, or Claude蟹 alone.')
zh('桌宠', '桌寵', 'ペット', 'Companions')
zh('输入框上方的两只像素伙伴。', '輸入框上方的兩隻像素夥伴。', '入力欄の上にいる 2 匹のピクセルの仲間。', 'Two pixel companions above the message box.')
zh('水晶加载图标', '水晶載入圖示', 'クリスタルの読み込みアイコン', 'Crystal spinner')
zh('工作中显示旋转的棱镜水晶。', '工作中顯示旋轉的稜鏡水晶。', '作業中は回転するプリズムクリスタルを表示します。', 'A turning prism crystal while Claude works.')
zh('长内容折叠', '長內容摺疊', '長い内容の折りたたみ', 'Fold long content')
zh('48 行以上的代码块和长输出折起来。', '48 行以上的程式碼區塊和長輸出摺起來。', '48 行以上のコードブロックと長い出力を折りたたみます。',
  'Folds code blocks of 48 lines or more and long output.')
zh('工具行增强', '工具列增強', 'ツール行の強化', 'Tool row extras')
zh('工具行的状态圆点和徽标。', '工具列的狀態圓點和徽標。', 'ツール行の状態ドットとバッジ。', 'Status dots and badges on tool rows.')
zh('右键菜单', '右鍵選單', '右クリックメニュー', 'Right-click menu')
zh('右键菜单里的「/btw 追问选中内容」和打开 Facet crystal 用量、设置的入口。',
  '右鍵選單裡的「/btw 追問選取內容」和開啟 Facet crystal 用量、設定的入口。',
  '右クリックメニューの「/btw 選択部分について質問」と、Facet crystal の使用量・設定を開く項目。',
  'The "/btw Ask about the selection" row, and the rows that open Facet crystal usage and settings.')
zh('底部统计栏', '底部統計列', 'フッター統計', 'Footer stats')
zh('速度、token、缓存命中率，和输入框的棱镜光边。', '速度、token、快取命中率，和輸入框的稜鏡光邊。',
  '速度・token・キャッシュヒット率と、入力欄のプリズムの縁取り。', 'Speed, tokens, cache hit rate, and the prism rim on the message box.')
zh('水晶提示音', '水晶提示音', 'クリスタルの通知音', 'Crystal chimes')
zh('回合结束、出错、等你回答时的轻声提示。', '回合結束、出錯、等你回答時的輕聲提示。',
  'ターン終了・エラー・回答待ちのときに小さく鳴ります。', 'Soft chimes when a turn ends, something fails, or Claude waits on you.')
zh('工具调用轻响', '工具呼叫輕響', 'ツール呼び出しの音', 'Tool tick')
zh('每次开始调用工具时轻轻一响，要先开提示音。', '每次開始呼叫工具時輕輕一響，要先開啟提示音。',
  'ツールを呼び出すたびに小さく鳴ります。先に通知音をオンにしてください。', 'A soft tick as each tool starts; needs the chimes on.')
zh('语言', '語言', '言語', 'Language')
zh('Facet 界面文字的语言；自动跟随系统。', 'Facet 介面文字的語言；自動會跟隨系統。', 'Facet の画面の文字の言語。自動はシステムに従います。',
  "The language of Facet's text; Auto follows the system.")
zh('全光学', '全光學', 'フル光学', 'Full optics')
zh('深度专注', '深度專注', '集中', 'Deep focus')
zh('静默节能', '靜默節能', '省エネ', 'Quiet saver')
zh('外观', '外觀', '外観', 'Appearance')
zh('工作区', '工作區', 'ワークスペース', 'Workspace')
zh('模块', '模組', 'モジュール', 'Modules')
zh('关于', '關於', '概要', 'About')
zh('未知字段', '未知欄位', '不明な項目', 'unknown field')
zh('须是 true 或 false', '須是 true 或 false', 'true か false にしてください', 'must be true or false')
zh('须是 {min} 到 {max} 的整数', '須是 {min} 到 {max} 的整數', '{min}〜{max} の整数にしてください', 'must be a whole number from {min} to {max}')
zh('须是 {list} 之一', '須是 {list} 之一', '{list} のいずれかにしてください', 'must be one of {list}')
zh('内容太大（上限 128 KB）', '內容太大（上限 128 KB）', '大きすぎます（上限 128 KB）', 'too large (128 KB at most)')
zh('不是有效的 JSON', '不是有效的 JSON', '有効な JSON ではありません', 'not valid JSON')
zh('需要一个 JSON 对象', '需要一個 JSON 物件', 'JSON オブジェクトが必要です', 'a JSON object is needed')
zh('导入失败：{error}', '匯入失敗：{error}', '読み込み失敗：{error}', 'Import failed: {error}')
zh('没有可用的设置', '沒有可用的設定', '使える設定がありません', 'No usable settings')
zh('已读入 {n} 项，{what}', '已讀入 {n} 項，{what}', '{n} 項目を読み込み、{what}', 'Read {n} settings, {what}')
zh('和当前一样', '和目前一樣', '現在と同じです', 'same as now')
zh('改了 {n} 项', '改了 {n} 項', '{n} 項目を変更しました', '{n} changed')
zh('；已跳过：{list}', '；已略過：{list}', '；スキップ：{list}', '; skipped: {list}')

// ── Panes (panes.tsx, panes-ids.js, panes-math.js, panes-visuals.js, panes-ttl.tsx) ─
zh('Facet crystal 用量', 'Facet crystal 用量', 'Facet crystal 使用量', 'Facet crystal usage')
zh('Facet crystal 设置', 'Facet crystal 設定', 'Facet crystal 設定', 'Facet crystal settings')
zh('打开 Facet crystal 用量', '開啟 Facet crystal 用量', 'Facet crystal の使用量を開く', 'Open Facet crystal usage')
zh('打开 Facet crystal 设置', '開啟 Facet crystal 設定', 'Facet crystal の設定を開く', 'Open Facet crystal settings')
zh('Facet 是 Obsidian Prism（作者 RMvdesi）的 Claude Code 桌面版移植，GPL-3.0-only 授权。',
  'Facet 是 Obsidian Prism（作者 RMvdesi）的 Claude Code 桌面版移植，以 GPL-3.0-only 授權。',
  'Facet は Obsidian Prism（作者 RMvdesi）を Claude Code デスクトップ版へ移植したもので、GPL-3.0-only でライセンスされています。',
  'Facet is a Claude Code desktop port of Obsidian Prism by RMvdesi, licensed GPL-3.0-only.')
zh('来源：github.com/RMvdesi/obsidian-prism · Copyright (C) 2026 RMvdesi', '來源：github.com/RMvdesi/obsidian-prism · Copyright (C) 2026 RMvdesi',
  'ソース：github.com/RMvdesi/obsidian-prism · Copyright (C) 2026 RMvdesi', 'Source: github.com/RMvdesi/obsidian-prism · Copyright (C) 2026 RMvdesi')
zh('与 RMvdesi、Anthropic、Google 均无隶属或背书关系。', '與 RMvdesi、Anthropic、Google 均無隸屬或背書關係。',
  'RMvdesi、Anthropic、Google とは提携・承認関係にありません。', 'Not affiliated with or endorsed by RMvdesi, Anthropic or Google.')
zh('上下文', '上下文', 'コンテキスト', 'Context')
zh('上下文 {p}%', '上下文 {p}%', 'コンテキスト {p}%', 'Context {p}%')
zh('上下文 —', '上下文 —', 'コンテキスト —', 'Context —')
zh('色块', '色塊', '色見本', 'swatch')
zh('输入', '輸入', '入力', 'Input')
zh('缓存写入', '快取寫入', 'キャッシュ書き込み', 'Cache write')
zh('缓存读取', '快取讀取', 'キャッシュ読み取り', 'Cache read')
zh('输出', '輸出', '出力', 'Output')
zh('输入 {i} · 缓存写 {w} · 缓存读 {r} · 输出 {o}', '輸入 {i} · 快取寫 {w} · 快取讀 {r} · 輸出 {o}',
  '入力 {i} · キャッシュ書込 {w} · キャッシュ読取 {r} · 出力 {o}', 'input {i} · cache write {w} · cache read {r} · output {o}')
zh('{name} · 输入 {i} · 缓存读 {r} · 缓存写 {w} · 输出 {o}', '{name} · 輸入 {i} · 快取讀 {r} · 快取寫 {w} · 輸出 {o}',
  '{name} · 入力 {i} · キャッシュ読取 {r} · キャッシュ書込 {w} · 出力 {o}', '{name} · input {i} · cache read {r} · cache write {w} · output {o}')
zh(' · 约 ${usd}', ' · 約 ${usd}', ' · 約 ${usd}', ' · about ${usd}')
zh('用量', '用量', '使用量', 'Usage')
zh('⚙ 设置', '⚙ 設定', '⚙ 設定', '⚙ Settings')
zh('窗口占用', '視窗占用', 'ウィンドウ使用', 'window used')
zh('缓存命中', '快取命中', 'キャッシュヒット', 'Cache hits')
zh('读 {n}', '讀 {n}', '読取 {n}', 'read {n}')
zh('速度', '速度', '速度', 'Speed')
zh('tok/s · 首字 {t}', 'tok/s · 首字 {t}', 'tok/s · 初回 {t}', 'tok/s · TTFT {t}')
zh('额度', '額度', '利用枠', 'Quota')
zh('没有读数', '沒有讀數', '読み取りなし', 'no reading')
zh('{label} · 已用', '{label} · 已用', '{label} · 使用済み', '{label} · used')
zh('上下文窗口', '上下文視窗', 'コンテキストウィンドウ', 'Context window')
zh('{used} / {window}（{p}%）', '{used} / {window}（{p}%）', '{used} / {window}（{p}%）', '{used} / {window} ({p}%)')
zh('上下文分类构成', '上下文分類構成', 'コンテキストの内訳', 'Context breakdown')
zh('{name} {tokens}（{p}%）', '{name} {tokens}（{p}%）', '{name} {tokens}（{p}%）', '{name} {tokens} ({p}%)')
zh('已压缩上下文', '已壓縮上下文', 'コンテキストを圧縮しました', 'Context compacted')
zh('压缩被跳过', '壓縮被略過', '圧縮はスキップされました', 'Compaction skipped')
zh('现在不能压缩（回合还在进行？）', '現在不能壓縮（回合還在進行？）', '今は圧縮できません（ターンが進行中？）', "Can't compact now (is a turn still running?)")
zh('立即压缩', '立即壓縮', '今すぐ圧縮', 'Compact now')
zh('token 与速度', 'token 與速度', 'token と速度', 'Tokens and speed')
zh('主对话', '主對話', 'メイン会話', 'Main conversation')
zh('主对话 token 构成', '主對話 token 構成', 'メイン会話の token 内訳', 'Main conversation tokens')
zh('子代理', '子代理', 'サブエージェント', 'Subagents')
zh('子代理 token 构成', '子代理 token 構成', 'サブエージェントの token 内訳', 'Subagent tokens')
zh('缓存命中率 {p}%', '快取命中率 {p}%', 'キャッシュヒット率 {p}%', 'Cache hit rate {p}%')
zh('缓存命中率 —', '快取命中率 —', 'キャッシュヒット率 —', 'Cache hit rate —')
zh('tok/s 走势', 'tok/s 走勢', 'tok/s の推移', 'tok/s trend')
zh('首字 {ttft} · 最新 {last} · 近 5 步 {avg5} · 全程 {all} tok/s', '首字 {ttft} · 最新 {last} · 近 5 步 {avg5} · 全程 {all} tok/s',
  '初回 {ttft} · 最新 {last} · 直近 5 ステップ {avg5} · 全体 {all} tok/s', 'TTFT {ttft} · latest {last} · last 5 steps {avg5} · overall {all} tok/s')
zh('估算费用 ${usd}（本地按标价估算，不是账单）', '估算費用 ${usd}（本機依標價估算，不是帳單）',
  '推定費用 ${usd}（ローカルで定価から推定、請求額ではありません）', 'Estimated cost ${usd} (a local list-price estimate, not a bill)')
zh('提示缓存', '提示快取', 'プロンプトキャッシュ', 'Prompt cache')
zh('有效期 {ttl}', '有效期 {ttl}', '有効期限 {ttl}', 'TTL {ttl}')
zh('1 小时', '1 小時', '1 時間', '1 hour')
zh('5 分钟', '5 分鐘', '5 分', '5 minutes')
zh('冷了以后重新写入约 {n} token', '冷掉後重新寫入約 {n} token', '切れた後の再書き込みは約 {n} token', 'Re-caching once it goes cold writes about {n} tokens')
zh('上次未命中：{m}', '上次未命中：{m}', '前回のミス：{m}', 'Last miss: {m}')
zh('当前账户没有额度窗口读数', '目前帳戶沒有額度視窗讀數', 'このアカウントには利用枠の読み取りがありません', 'No quota windows for this account')
zh('本会话还没有子代理', '本工作階段還沒有子代理', 'このセッションにはまだサブエージェントがいません', 'No subagents in this session yet')
zh('流动光晕 · 60 帧 · 桌宠', '流動光暈 · 60 幀 · 桌寵', '流れる光 · 60 fps · ペット', 'Flowing glow · 60 fps · companions')
zh('静态 · 淡光晕 · 无桌宠', '靜態 · 淡光暈 · 無桌寵', '静止 · 淡い光 · ペットなし', 'Still · faint glow · no companions')
zh('无动效 · 无光晕 · 30 帧', '無動效 · 無光暈 · 30 幀', 'モーションなし · 光なし · 30 fps', 'No motion · no glow · 30 fps')
zh('色彩', '色彩', '色', 'Color')
zh('光晕与形状', '光暈與形狀', '光と形', 'Glow and shape')
zh('动效', '動效', 'モーション', 'Motion')
zh('磨砂玻璃', '磨砂玻璃', 'すりガラス', 'Frosted glass')
zh('对话', '對話', '会話', 'Conversation')
zh('入口', '入口', '入口', 'Entry points')
zh('底部统计', '底部統計', 'フッター統計', 'Footer stats')
zh('提示音', '提示音', '通知音', 'Chimes')
zh('其他', '其他', 'その他', 'Other')
zh('● 开', '● 開', '● オン', '● On')
zh('○ 关', '○ 關', '○ オフ', '○ Off')
zh('随系统明暗', '隨系統明暗', 'システムの明暗に従う', 'Follows the system')
zh('固定暗色', '固定暗色', 'ダーク固定', 'Always dark')
zh('固定亮色', '固定亮色', 'ライト固定', 'Always light')
zh('{kind} · 使用中', '{kind} · 使用中', '{kind} · 使用中', '{kind} · in use')
zh('{desc}（提示音现在是关的）', '{desc}（提示音現在是關的）', '{desc}（通知音は現在オフです）', '{desc} (the chimes are off now)')
zh('动效{level}', '動效{level}', 'モーション {level}', 'Motion {level}')
zh('光晕 {p}%', '光暈 {p}%', '光 {p}%', 'Glow {p}%')
zh('◔ 用量', '◔ 用量', '◔ 使用量', '◔ Usage')
zh('场景预设', '場景預設', 'シーンプリセット', 'Scene presets')
zh('备份与导入', '備份與匯入', 'バックアップと読み込み', 'Back up and import')
zh('复制成 JSON 备份或分享；粘贴 Facet 或 Prism 导出的配置导入，认不出的字段会跳过。',
  '複製成 JSON 備份或分享；貼上 Facet 或 Prism 匯出的設定即可匯入，無法辨識的欄位會略過。',
  'JSON としてコピーしてバックアップや共有に。Facet や Prism から書き出した設定を貼り付けると読み込み、認識できない項目はスキップします。',
  'Copy as JSON to back up or share; paste a config exported from Facet or Prism to import it. Fields it does not recognize are skipped.')
zh('已复制 Facet 配置', '已複製 Facet 設定', 'Facet の設定をコピーしました', 'Facet config copied')
zh('复制失败：{reason}', '複製失敗：{reason}', 'コピーに失敗：{reason}', 'Copy failed: {reason}')
zh('复制配置', '複製設定', '設定をコピー', 'Copy config')
zh('导入配置', '匯入設定', '設定を読み込む', 'Import config')
zh('粘贴配置 JSON，回车导入', '貼上設定 JSON，按 Enter 匯入', '設定 JSON を貼り付けて Enter で読み込み', 'Paste config JSON, press Enter to import')
zh('导入', '匯入', '読み込む', 'Import')
zh('{n} 分', '{n} 分', '{n} 分', '{n} min')
zh('{h} 小时 {m} 分', '{h} 小時 {m} 分', '{h} 時間 {m} 分', '{h} h {m} min')
zh('{d} 天 {h} 小时', '{d} 天 {h} 小時', '{d} 日 {h} 時間', '{d} d {h} h')
zh('已达上限', '已達上限', '上限に到達', 'Limit reached')
zh('重置时间未知', '重設時間未知', 'リセット時刻不明', 'reset time unknown')
zh('窗口已重置', '視窗已重設', 'ウィンドウはリセット済み', 'The window has reset')
zh('用量太少，暂无法估算', '用量太少，暫時無法估算', '使用量が少なく、まだ見積もれません', 'Too little use to estimate yet')
zh('按此速度重置前不会触顶（{reset}后重置）', '照此速度，重設前不會觸頂（{reset}後重設）',
  'このペースならリセット前に上限に達しません（{reset}後にリセット）', "At this pace you won't reach the limit before it resets (resets in {reset})")
zh('按此速度约 {full} 后触顶（{reset}后重置）', '照此速度約 {full} 後觸頂（{reset}後重設）',
  'このペースだと約 {full} 後に上限（{reset}後にリセット）', 'At this pace you reach the limit in about {full} (resets in {reset})')
zh('缓存：暂无', '快取：暫無', 'キャッシュ：なし', 'Cache: none')
zh('缓存已过期', '快取已過期', 'キャッシュ期限切れ', 'Cache expired')
zh('缓存剩余 {t}', '快取剩餘 {t}', 'キャッシュ残り {t}', 'Cache {t} left')
zh('剩余 {t}', '剩餘 {t}', '残り {t}', '{t} left')
zh('已过期', '已過期', '期限切れ', 'expired')
zh('5 小时窗口', '5 小時視窗', '5 時間枠', '5-hour window')
zh('每周窗口', '每週視窗', '週間枠', 'Weekly window')
zh('花费上限（网关估算）', '花費上限（閘道估算）', '支出上限（ゲートウェイ推定）', 'Spend limit (gateway estimate)')
zh('已重置', '已重設', 'リセット済み', 'reset')
zh('{span}后重置', '{span}後重設', '{span}後にリセット', 'resets in {span}')
zh('已超出 {p}%（{reset}）', '已超出 {p}%（{reset}）', '{p}% 超過（{reset}）', '{p}% over ({reset})')
zh('已达上限（{reset}）', '已達上限（{reset}）', '上限に到達（{reset}）', 'Limit reached ({reset})')
zh('网关按 token 估算，不是账单（{reset}）', '閘道依 token 估算，不是帳單（{reset}）',
  'ゲートウェイによる token の推定で、請求額ではありません（{reset}）', 'A gateway token estimate, not a bill ({reset})')
zh('系统提示变了', '系統提示變了', 'システムプロンプトが変わった', 'system prompt changed')
zh('工具列表变了', '工具清單變了', 'ツール一覧が変わった', 'tool list changed')
zh('换了模型', '換了模型', 'モデルを変えた', 'model changed')
zh('切换了快速模式', '切換了快速模式', '高速モードを切り替えた', 'fast mode toggled')
zh('缓存范围或有效期变了', '快取範圍或有效期變了', 'キャッシュの範囲か有効期限が変わった', 'cache scope or TTL changed')
zh('beta 选项变了', 'beta 選項變了', 'beta オプションが変わった', 'beta options changed')
zh('思考强度变了', '思考強度變了', '思考の強さが変わった', 'effort changed')
zh('思考模式变了', '思考模式變了', '思考モードが変わった', 'thinking mode changed')
zh('思考显示变了', '思考顯示變了', '思考の表示が変わった', 'thinking display changed')
zh('自动模式变了', '自動模式變了', '自動モードが変わった', 'auto mode changed')
zh('超额设置变了', '超額設定變了', '超過設定が変わった', 'overage setting changed')
zh('请求附加参数变了', '請求附加參數變了', 'リクエストの追加パラメーターが変わった', 'extra request parameters changed')
zh('延迟加载变了', '延遲載入變了', '遅延読み込みが変わった', 'deferred loading changed')
zh('对话被改写（压缩或清理）', '對話被改寫（壓縮或清理）', '会話が書き換えられた（圧縮または整理）', 'conversation rewritten (compacted or cleared)')
zh('5 分钟有效期已过', '5 分鐘有效期已過', '5 分の有効期限切れ', '5-minute TTL expired')
zh('1 小时有效期已过', '1 小時有效期已過', '1 時間の有効期限切れ', '1-hour TTL expired')
zh('可能是服务端原因', '可能是伺服器端原因', 'サーバー側の要因かもしれません', 'likely server-side')
zh('原因不明', '原因不明', '原因不明', 'unknown cause')

// ── Right-click rows and transcript (register.tsx, transcript*.{tsx,js}) ─────────
zh('/btw 关于这段：\n{quote}\n\n', '/btw 關於這段：\n{quote}\n\n', '/btw この部分について：\n{quote}\n\n', '/btw About this:\n{quote}\n\n')
zh('/btw 追问选中内容', '/btw 追問選取內容', '/btw 選択部分について質問', '/btw Ask about the selection')
zh('不打断当前任务，侧问一句', '不打斷目前任務，旁問一句', '今の作業を止めずに横から質問', "A side question that doesn't stop the current task")
zh('展开 ({n}行)', '展開 ({n}行)', '展開 ({n} 行)', 'Expand ({n} lines)')
zh('折叠 ({n}行)', '摺疊 ({n}行)', '折りたたむ ({n} 行)', 'Fold ({n} lines)')
zh('⋯ 另有 {n} 行', '⋯ 另有 {n} 行', '⋯ ほか {n} 行', '⋯ {n} more lines')
zh('已复制代码', '已複製程式碼', 'コードをコピーしました', 'Code copied')
zh('复制失败', '複製失敗', 'コピーに失敗', 'Copy failed')
zh('复制代码', '複製程式碼', 'コードをコピー', 'Copy code')
zh('▾ 折叠 ({n}行)', '▾ 摺疊 ({n}行)', '▾ 折りたたむ ({n} 行)', '▾ Fold ({n} lines)')
zh('▸ 展开 ({n}行)', '▸ 展開 ({n}行)', '▸ 展開 ({n} 行)', '▸ Expand ({n} lines)')
zh('▾ 折叠', '▾ 摺疊', '▾ 折りたたむ', '▾ Fold')
zh('▸ 展开全部（共 {n} 行）', '▸ 展開全部（共 {n} 行）', '▸ すべて展開（全 {n} 行）', '▸ Expand all ({n} lines)')
zh('引用到输入框', '引用到輸入框', '入力欄に引用', 'Quote in the message box')
zh('把选中内容作为引用追加到输入框', '把選取內容作為引用加到輸入框', '選択部分を引用として入力欄に追加します', 'Adds the selection to the message box as a quote')
zh('/btw 解释这段代码：\n```\n{code}\n```\n\n', '/btw 解釋這段程式碼：\n```\n{code}\n```\n\n', '/btw このコードを説明して：\n```\n{code}\n```\n\n',
  '/btw Explain this code:\n```\n{code}\n```\n\n')
zh('/btw 解释这段代码', '/btw 解釋這段程式碼', '/btw このコードを説明', '/btw Explain this code')

// ── /facet replies (register.tsx) ──────────────────────────────────────────────
enSrc('Facet looks:', 'Facet 主题：', 'Facet 主題：', 'Facet のテーマ：')
enSrc('Facet: opened usage pane.', 'Facet：已打开用量面板。', 'Facet：已開啟用量面板。', 'Facet：使用量パネルを開きました。')
enSrc('Facet: opened settings pane.', 'Facet：已打开设置面板。', 'Facet：已開啟設定面板。', 'Facet：設定パネルを開きました。')
enSrc('Facet crystal — Claude Code port of Obsidian Prism by RMvdesi (github.com/RMvdesi/obsidian-prism), GPL-3.0-only. Not affiliated with or endorsed by RMvdesi, Anthropic or Google.',
  'Facet crystal — Obsidian Prism（作者 RMvdesi，github.com/RMvdesi/obsidian-prism）的 Claude Code 移植，GPL-3.0-only 授权。与 RMvdesi、Anthropic、Google 均无隶属或背书关系。',
  'Facet crystal — Obsidian Prism（作者 RMvdesi，github.com/RMvdesi/obsidian-prism）的 Claude Code 移植，以 GPL-3.0-only 授權。與 RMvdesi、Anthropic、Google 均無隸屬或背書關係。',
  'Facet crystal — Obsidian Prism（作者 RMvdesi、github.com/RMvdesi/obsidian-prism）の Claude Code 移植版、GPL-3.0-only。RMvdesi、Anthropic、Google とは提携・承認関係にありません。')
enSrc('Usage: {syntax}', '用法：{syntax}', '用法：{syntax}', '使い方：{syntax}')
enSrc('Facet: {status}', 'Facet：{status}', 'Facet：{status}', 'Facet：{status}')
enSrc('Facet: {status} · {what} {value}', 'Facet：{status} · {what} {value}', 'Facet：{status} · {what} {value}', 'Facet：{status} · {what} {value}')
enSrc('Facet: {what} {value}', 'Facet：{what} {value}', 'Facet：{what} {value}', 'Facet：{what} {value}')
enSrc('Facet: backdrop at up to {fps} fps', 'Facet：背景最高 {fps} 帧', 'Facet：背景最高 {fps} 幀', 'Facet：背景は最大 {fps} fps')
enSrc('Facet: language set to {name}', 'Facet：语言已设为 {name}', 'Facet：語言已設為 {name}', 'Facet：言語を {name} にしました')
enSrc('right-click entries', '右键菜单项', '右鍵選單項目', '右クリックの項目')
enSrc('pets', '桌宠', '桌寵', 'ペット')
enSrc('hud', '底部统计', '底部統計', 'フッター統計')
enSrc('spinner', '水晶加载图标', '水晶載入圖示', 'クリスタルアイコン')
enSrc('fold', '长内容折叠', '長內容摺疊', '折りたたみ')
enSrc('toolrows', '工具行增强', '工具列增強', 'ツール行の強化')
enSrc('tool cue', '工具轻响', '工具輕響', 'ツール音')
enSrc('accent', '强调色', '強調色', 'アクセント')
enSrc('ripple', '涟漪', '漣漪', '波紋')
enSrc('bubble', '气泡', '泡泡', '吹き出し')
enSrc('corner', '圆角', '圓角', '角の丸み')
enSrc('rim', '光边', '光邊', '縁取り')
enSrc('aura', '光晕', '光暈', '光')
enSrc('wallpaper', '壁纸', '桌布', '壁紙')
enSrc(' · motion {level} · glass {glass}% · blur {blur}', ' · 动效 {level} · 面板 {glass}% · 模糊 {blur}', ' · 動效 {level} · 面板 {glass}% · 模糊 {blur}',
  ' · モーション {level} · パネル {glass}% · ぼかし {blur}')
enSrc(' (still)', '（静止）', '（靜止）', '（静止）')
enSrc(' · chimes', ' · 提示音', ' · 提示音', ' · 通知音')
enSrc(' · over {plugin}: {scene}', ' · 叠在 {plugin} 的 {scene} 上', ' · 疊在 {plugin} 的 {scene} 上', ' · {plugin} の {scene} の上')
enSrc('/facet motion off|subtle|standard|ultra (on is ultra)', '/facet motion off|subtle|standard|ultra（on 即 ultra）',
  '/facet motion off|subtle|standard|ultra（on 即 ultra）', '/facet motion off|subtle|standard|ultra（on は ultra）')
enSrc('/facet sound tool on|off — a very soft tick as a tool starts, with the chimes on.', '/facet sound tool on|off，开始调用工具时轻轻一响，需先开提示音。',
  '/facet sound tool on|off，開始呼叫工具時輕輕一響，需先開啟提示音。', '/facet sound tool on|off — ツール開始時に小さく鳴ります（通知音がオンのとき）。')
enSrc("/facet accent <{list}> — the accent colour of the whole look (follow keeps the look's own).", '/facet accent <{list}>，整套主题的强调色（follow 沿用主题自己的）。',
  '/facet accent <{list}>，整套主題的強調色（follow 沿用主題自己的）。', '/facet accent <{list}> — テーマ全体のアクセントカラー（follow はテーマ自身の色）。')
enSrc("/facet ripple <{list}> — where a press ripples the backdrop: nowhere, on an empty conversation (Prism's default), or everywhere.",
  '/facet ripple <{list}>，点击时背景在哪里泛起涟漪：不泛起、只在空对话（Prism 的默认）、到处都泛起。',
  '/facet ripple <{list}>，點擊時背景在哪裡泛起漣漪：不泛起、只在空對話（Prism 的預設）、到處都泛起。',
  '/facet ripple <{list}> — クリックで背景に波紋が立つ場所：なし、空の会話だけ（Prism の既定）、どこでも。')
enSrc('/facet bubble <{list}> — your message bubbles: classic smoked glass, a prism edge, or an accent aura.',
  '/facet bubble <{list}>，你的消息气泡：经典烟熏玻璃、棱镜边或强调色光晕。', '/facet bubble <{list}>，你的訊息泡泡：經典煙燻玻璃、稜鏡邊或強調色光暈。',
  '/facet bubble <{list}> — 自分のメッセージの吹き出し：クラシックなスモークガラス、プリズムの縁、アクセントの光。')
enSrc('/facet corner <{list}> — how round your message bubbles and the tool rows are.', '/facet corner <{list}>，消息气泡和工具行的圆角大小。',
  '/facet corner <{list}>，訊息泡泡和工具列的圓角大小。', '/facet corner <{list}> — メッセージの吹き出しとツール行の角の丸み。')
enSrc("/facet sound on|off — quiet crystal chimes; the app plays them once its speaker is on.", '/facet sound on|off，轻柔的水晶提示音；应用的声音打开后才会播放。',
  '/facet sound on|off，輕柔的水晶提示音；應用程式的聲音開啟後才會播放。', '/facet sound on|off — 静かなクリスタルの通知音。アプリの音声がオンのときに鳴ります。')
enSrc('/facet glass <{min}-{max}> — how opaque the sidebar and panels are over the glow (default {default}; lower shows more glow).',
  '/facet glass <{min}-{max}>，侧边栏和面板盖在光晕上的不透明度（默认 {default}，越低越透）。',
  '/facet glass <{min}-{max}>，側邊欄和面板蓋在光暈上的不透明度（預設 {default}，越低越透）。',
  '/facet glass <{min}-{max}> — サイドバーとパネルの不透明度（既定 {default}、低いほど光が透けます）。')
enSrc('/facet blur <{min}-{max}> — how far the glow blurs behind the sidebar and panels, in points (default {default}).',
  '/facet blur <{min}-{max}>，侧边栏和面板后面光晕的模糊程度（默认 {default}）。',
  '/facet blur <{min}-{max}>，側邊欄和面板後面光暈的模糊程度（預設 {default}）。',
  '/facet blur <{min}-{max}> — サイドバーとパネルの後ろの光のぼかし（既定 {default}）。')
enSrc('/facet rim <{list}> — the colour of the light round the message box.', '/facet rim <{list}>，输入框一圈光边的颜色。',
  '/facet rim <{list}>，輸入框一圈光邊的顏色。', '/facet rim <{list}> — 入力欄を囲む光の色。')
enSrc('/facet aura <0-100> — how strong the backdrop glow is (default {default}; 0 leaves the page plain).',
  '/facet aura <0-100>，背景光晕的强度（默认 {default}，0 关掉光晕）。', '/facet aura <0-100>，背景光暈的強度（預設 {default}，0 關掉光暈）。',
  '/facet aura <0-100> — 背景の光の強さ（既定 {default}、0 で光なし）。')
enSrc('Unknown look "{name}". Try: {list}', '没有叫「{name}」的主题。可选：{list}', '沒有叫「{name}」的主題。可選：{list}', '「{name}」というテーマはありません。候補：{list}')
enSrc('A wallpaper is a vector SVG made from your picture: python -I "{tool}" "<picture>" "<out.svg>", then /facet wallpaper "<out.svg>".',
  '壁纸要用图片转成的矢量 SVG：python -I "{tool}" "<图片>" "<out.svg>"，再执行 /facet wallpaper "<out.svg>"。',
  '桌布要用圖片轉成的向量 SVG：python -I "{tool}" "<圖片>" "<out.svg>"，再執行 /facet wallpaper "<out.svg>"。',
  '壁紙は画像から作ったベクター SVG です：python -I "{tool}" "<画像>" "<out.svg>" のあと /facet wallpaper "<out.svg>"。')
enSrc('Facet takes a vector SVG, not a picture. {how}', 'Facet 只接受矢量 SVG，不接受图片。{how}', 'Facet 只接受向量 SVG，不接受圖片。{how}',
  'Facet が使えるのはベクター SVG だけで、画像は使えません。{how}')
enSrc('Facet could not read {path}: {error}', 'Facet 读不了 {path}：{error}', 'Facet 讀不到 {path}：{error}', 'Facet は {path} を読めませんでした：{error}')
enSrc("Facet can't use {path} as a wallpaper: it must be the vectorizer's SVG, under {limit} characters. {how}",
  'Facet 不能把 {path} 当壁纸：必须是转换工具生成的 SVG，且少于 {limit} 个字符。{how}',
  'Facet 不能把 {path} 當桌布：必須是轉換工具產生的 SVG，且少於 {limit} 個字元。{how}',
  'Facet は {path} を壁紙に使えません：変換ツールが作った {limit} 文字未満の SVG が必要です。{how}')
