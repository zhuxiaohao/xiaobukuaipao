# 拼音全集实验室 + 语文分学段短文阅读与写话提纲 Agent 开发文档

> **基线提交**：`b221cd2ec7cab630134690958dd9a3ddd869687b`  
> **核心目标**：补齐语文学科两大高优先级内容缺口——（1）将 `PinyinLab.vue` 从残缺的 11 声母 / 11 韵母补全为小学新课标完整拼音体系（23 声母 + 24 韵母 + 16 整体认读音节 + 三拼音节 + 易混音专项闯关）；（2）在 `ChineseModule.vue` 新增分学段「短文阅读理解（60 篇）」与「看图写话 / 作文五步提纲」模块，全面覆盖 1–6 年级语文读写核心能力。

---

## 模块 A：拼音全集实验室重构（`PinyinLab.vue` + `pinyinCatalog.js`）

### A.1 现状缺口（`frontend/src/components/PinyinLab.vue:231-285`）
- 当前 `INITIALS` 仅有 11 个（`b p m f d t n l g k h`），缺失 `j q x zh ch sh r z c s y w` 共 12 个声母。
- 当前 `FINALS` 仅有 11 个（`a o e i u ai ei ui ao ou iu`），缺失 `ü`、`ie üe er` 及全部前/后鼻韵母 `an en in un ün ang eng ing ong` 共 13 个韵母。
- 无 16 个整体认读音节（`zhi chi shi ri zi ci si yi wu yu ye yue yuan yin yun ying`），无三拼音节（`j/q/x + i + a/ao/an/ang`、`g/k/h/zh/ch/sh + u + a/o/ai/an/ang`），无平翘舌/前后鼻音/n-l 辨音专项闯关。

### A.2 新增数据模块：`frontend/src/data/pinyinCatalog.js`
将硬编码在 `PinyinLab.vue` 里的数组抽离为独立数据模块，导出：
1. **`PINYIN_INITIALS`（23 个声母，按教学分组）**：
   - 唇音：`b, p, m, f`
   - 舌尖音：`d, t, n, l`
   - 舌根音：`g, k, h`
   - 舌面音：`j, q, x`
   - 翘舌音：`zh, ch, sh, r`
   - 平舌音：`z, c, s`
   - 隔音/半元音：`y, w`
2. **`PINYIN_FINALS`（24 个韵母，按教学分组）**：
   - 单韵母（6）：`a, o, e, i, u, ü`
   - 复韵母（9）：`ai, ei, ui, ao, ou, iu, ie, üe, er`
   - 前鼻韵母（5）：`an, en, in, un, ün`
   - 后鼻韵母（4）：`ang, eng, ing, ong`
3. **`WHOLE_SYLLABLES`（16 个整体认读音节，每项含例字、组词与记忆口诀）**：
   - `zhi, chi, shi, ri, zi, ci, si, yi, wu, yu, ye, yue, yuan, yin, yun, ying`
4. **`MEDIAL_COMBOS`（三拼音节白名单，含介母 `i / u / ü`）**：
   - 例：`j-i-a → jia（家）`、`g-u-a → gua（瓜）`、`x-u-an → xuan（选）`、`z-u-o → zuo（坐）` 等 48+ 组高频合法三拼音节。
5. **`SYLLABLE_EXAMPLES`（240+ 个高频汉字例字与配词映射）**：
   - 覆盖 4 声调高频字，格式 `{ syllable: 'zhōng', char: '中', word: '中国', emoji: '🇨🇳' }`。
6. **拼读规则校验函数 `combinePinyin(initial, medial, final, tone)`**：
   - **标调歌规则**：有 `a` 找 `a`，没 `a` 找 `o e`，`i u` 并列标在后（`iu` 标 `u`，`ui` 标 `i`），轻声不标调。
   - **去两点规则**：`j / q / x / y` 与 `ü / üe / üan / ün` 相拼时自动去掉 `ü` 上两点（显示 `ju / qu / xu / yu`），并在界面弹出儿童友好提示条：“✨ 小口诀：小 ü 见到 j q x y，擦掉眼泪笑嘻嘻！”。
   - **非法组合拦截**：若声母与韵母在现代汉语中无法相拼（如 `b + ü`、`j + a` 无介母），返回 `{ valid: false, hint: '这两个好朋友不能直接拼在一起哦，试试加介母 i 或换一个韵母吧！' }`，避免拼出错误假拼音误导孩子。

### A.3 `PinyinLab.vue` 交互升级（3 大子模式）
在 `PinyinLab.vue` 顶部增加 3 枚模式胶囊（均带 `tablet-touch-btn`）：
1. **🧪 自由拼读台（升级原拼读区）**：
   - 支持开关“双拼 / 三拼（加入介母 `i / u / ü`）”。
   - 声母、韵母按分组色块展示，点击即播放单音朗读（调用 `speak()`，优先 `audioKey` 预录音频，降级 Web Speech）。
   - 右侧（平板横屏 `lg:grid-cols-12` 左右分栏）实时展示合成大字拼音、四声调切换、对应汉字+组词+Emoji、以及 `j/q/x/y + ü` 去两点小口诀提示。
2. **🏅 整体认读音节墙（新增）**：
   - 16 张大触控卡片（`grid-cols-2 sm:grid-cols-4`），点击卡片直接朗读并翻转显示 4 声调常用字与组词。
3. **🎧 易混音听辨闯关（新增）**：
   - 4 个专项训练包：
     - **平翘舌大作战**：`z/c/s` vs `zh/ch/sh`（如 `zi/zhi`、`si/shi`、`cao/chao`）
     - **前后鼻音分辨**：`an/ang`、`en/eng`、`in/ing`（如 `fen/feng`、`jin/jing`）
     - **n / l 鼻边音**：`na/la`、`ni/li`、`nan/lan`
     - **声调四声听辨**：同音节 1/2/3/4 声听音选调
   - 每轮 8 题，答对播 `playCorrectSound()`、记入 `recordStat('chinese', true, 'pinyin_confuse')`；答错加入错题本并自动复播两遍对比发音。

---

## 模块 B：语文分学段短文阅读理解（60 篇）与看图/提纲写话

### B.1 入口接入（`frontend/src/components/ChineseModule.vue`）
在现有 6 步学习条 `LEARNING_STEPS`（`L60-65`）中扩展为 7 步（用 `ScrollPillBar` 包裹，保证手机与平板均不换行挤压）：
- 保留：`1 认` / `2 读`（古诗）/ `3 写`（笔顺）/ `4 拼`（拼音实验室）/ `5 练`（听写）/ `6 拓`（趣味语文）
- 新增：**`7 阅`（阅读与写话，sub: `'reading'`）**，内部提供两枚大切换 Tab：**「📖 短文阅读理解」** 与 **「✏️ 看图写话 / 作文提纲」**。

### B.2 短文阅读理解数据架构（按学段懒加载，共 60 篇）

```text
frontend/src/data/chinese-reading/
├── index.js        # 动态导入映射 + 按当前学期自动匹配默认学段
├── low.js          # 1-2 年级（20 篇：儿歌、小动物童话、生活观察短文，每篇 80-160 字，带可选拼音注音）
├── mid.js          # 3-4 年级（20 篇：寓言故事、写景散文、科普小品，每篇 200-350 字）
└── high.js         # 5-6 年级（20 篇：记叙文、说明文、人物传记与哲理短文，每篇 350-550 字）
```

**单篇短文 Schema**：
```js
{
  id: 'cn_read_low_01',
  band: 'low',                          // 'low' | 'mid' | 'high'
  genre: '童话故事',                     // 儿歌 | 童话故事 | 寓言 | 写景 | 说明文 | 记叙文
  title: '爱帮忙的小刺猬',
  icon: '🦔',
  paragraphs: [                         // 按自然段拆分，便于分句高亮朗读与标段落号
    '秋天到了，果园里的红苹果熟了。',
    '小刺猬在地上打了个滚，背上扎满了一个个又大又红的苹果。',
    '它把苹果分给了松鼠阿姨和小白兔，大家开心极了。'
  ],
  keywords: [                           // 重点好词解释（点击弹窗/气泡看释义）
    { word: '又大又红', explain: '形容苹果个头很大、颜色很鲜艳。' }
  ],
  questions: [                          // 每篇 2-3 题：涵盖提取信息、词句理解、主旨感悟
    {
      type: 'choice',                   // 'choice' | 'judge'
      skill: '信息提取',                 // 信息提取 | 词句理解 | 概括主旨 | 推断想象
      prompt: '小刺猬是怎么把苹果带回家的？',
      options: ['用篮子装的', '在地上打滚扎在背上', '请小鸟叼回去的'],
      answer: 1,
      explain: '第 2 自然段写到“小刺猬在地上打了个滚，背上扎满了一个个又大又红的苹果”。'
    }
  ]
}
```

### B.3 短文阅读交互组件：`frontend/src/components/chinese/ChineseReadingLab.vue`
1. **自动定位学段**：根据 `store.profile.termId`（如 `g3_s1` → `mid`）默认选中对应学段，支持手动切换 1–2 / 3–4 / 5–6 年级与体裁筛选。
2. **左文右题平板分栏（`lg:grid-cols-12 gap-5`）**：
   - 左栏（7 列）：带段落编号（①②③）的正文阅读卡、字号缩放按钮（中/大）、**🔊 分段朗读高亮**按钮（低年级默认可开启关键难字拼音提示）、重点好词点击释义气泡。
   - 右栏（5 列）：逐题作答卡片，提交后即时展示解析并高亮对应证据段落（`highlightParaIndex`），全部答对奖励星星（`+4⭐`）并记录至 `store.profile.chineseReadingDone`（需在 `profileUtils.js` 初始化默认空数组）。

### B.4 看图写话 / 作文五步提纲组件：`frontend/src/components/chinese/ChineseWritingCoach.vue`
面向 1–2 年级「看图写话」与 3–6 年级「审题列提纲」，内置 **24 个高频小学主题模板**（`frontend/src/data/chineseWritingPrompts.js`，低中高各 8 个，如“春天放风筝”“一次难忘的实验”“我的拿手好戏”“二十年后的家乡”）：
1. **五要素引导卡片**（时间、地点、人物、起因/经过、结果/心情），每步提供 **3–5 个可点选的好词好句胶囊**（点一下直接插入下方输入框，降低孩子动笔畏难情绪）。
2. **实时字数统计 + 结构检查器**：自动检测是否包含时间/地点/动作/感受词与标点符号，给出温和鼓励反馈。
3. **保存我的小作文 + 打印草稿**：保存到 `store.profile.writingWorks`（最多保留最近 30 篇，支持查看、继续编辑与调用 `window.print()` 打印田字格/作文纸视图）。

---

## 验收与质量门禁

1. **拼音完整性校验脚本**（`frontend/scripts/check-pinyin-catalog.mjs`）：
   - 断言声母 23 个、韵母 24 个、整体认读音节 16 个、例字 `>= 240` 条。
   - 单测 `combinePinyin('j', '', 'ü', 1) === 'jū'`、`combinePinyin('l', '', 'ü', 3) === 'lǚ'`、`combinePinyin('d', '', 'iu', 1) === 'diū'`、`combinePinyin('g', '', 'ui', 4) === 'guì'`。
2. **阅读理解数据校验脚本**（`frontend/scripts/check-chinese-reading.mjs`）：
   - 断言 `low` / `mid` / `high` 各 `>= 20` 篇（总计 `>= 60` 篇），每篇 `questions.length >= 2` 且 `answer` 索引合法。
3. **构建与平板回归**：
   - `cd frontend && npm run build` 确认 `chinese-reading/*.js` 生成 3 个独立懒加载 chunk。
   - 在 `768×1024` 与 `1024×768` 下验证 `PinyinLab` 拼读台、`ChineseReadingLab` 左文右题分栏与 `ChineseWritingCoach` 无横向溢出且主按钮 `>= 44px`。

---

## 实施与验收状态回填（2026-12-25）

- **代码提交**：`e8401b5`（`e8401b55ee147fa47c1e6ea625543ba1e231458c`，已推送 `origin/main`）
- **线上部署**：已生效（镜像 `sha256:7802f2e91ef82d06b3742707a81cee08c4d1366e18f00e831acebf5cc7661e69`，回滚镜像 `sha256:9e5ac69be5a2138635ee5d702abd98d8ab67b682bdf7783c99c41cb7d9f43cc3`）

| 任务 / 验收项 | 状态 | 验证证据与说明 |
| :--- | :--- | :--- |
| 拼音全集 `pinyinCatalog.js` 与拼读规则校验 | 已完成 | `npm run check:pinyin` 全绿（声母 23 / 韵母 24 / 整体认读 16 / 三拼 78 / 例字 357 / 4×12 易混音；`jū`/`lǚ`/`diū`/`guì`/`nǚ`/`què`/`yún` 全通过）；独立分包 `data-pinyin-catalog` `46.78/12.61 kB` |
| `PinyinLab.vue` 三大模式重构 | 已完成 | 自由拼读台（双/三拼 + 去两点口诀）、整体认读 16 卡墙、4 专项易混音听辨闯关（联动 `pinyin_confuse` 计数与错题本） |
| 语文阅读 60 篇与写话 24 模板数据 | 已完成 | `npm run check:cn-reading` 全绿（`low`/`mid`/`high` 各 20 篇共 60 篇 + 写话提纲 24 个）；独立分包：`low` `23.56/8.46 kB`、`mid` `33.22/13.56 kB`、`high` `46.09/20.16 kB`、`writing` `37.33/15.32 kB` |
| 语文第 7 步 `阅`（`ChineseReadingLab` + `ChineseWritingCoach`） | 已完成 | 接入 `ChineseModule.vue`（按 `profile.gradeTerm` 自动匹配学段），支持分段高亮朗读、重点好词释义、证据段定位、五要素胶囊成文、保存最近 30 篇与 `window.print()` 打印 |
| 平板验证与全量构建 | 已完成 | `768×1024` & `1024×768` 实测 `pinyin-free/whole/drill`、`chinese-reading-list/detail`、`chinese-writing-coach` 均 `overflow=0.0px small=0`；`npm run build:all` 与 `npm run check:bundle` 全绿 |
| 待人工真机抽检 | 未在真机验证 | `window.print()` 打印排版与低年级朗读语速/停顿建议在真机/平板浏览器实测确认 |
