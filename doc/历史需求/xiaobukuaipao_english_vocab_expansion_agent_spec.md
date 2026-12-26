# 小步成长乐园（xiaobukuaipao）英语单词图卡词库扩充与架构升级 Agent 开发文档

## 1. 文档元信息与执行目标

| 项目 | 说明 |
| :--- | :--- |
| 目标仓库 | `zhuxiaohao/xiaobukuaipao`（小步成长乐园 V2.0.0） |
| 基线版本 | `commit 4455565ed74284e2dad3dca1fc89ae71dbe52a73` |
| 核心目标 | 将「常见英语单词图卡」从 **9 主题 108 词** 扩充至 **20 主题 600+ 义务教育新课标小学核心词**，打通教材词库自动聚合、分页与分包性能优化、自托管音频流水线校验与自动化测试 |
| 适用对象 | 自主编程 Agent（按 T1 → T6 顺序执行，每步附明确文件路径、数据结构、验收命令） |
| 核心约束 | 离线优先（零外链图片依赖）、向后兼容 `VOCAB_CATEGORIES` / `ENGLISH_VOCAB_BANK` 命名导出、不破坏现有 `profile` 存档结构与防刷逻辑 |

---

## 2. 现状代码审计与待解决问题

基于仓库基线文件核查，当前实现存在以下 6 处瓶颈：

1. **词库规模小且单文件硬编码**：`frontend/src/data/englishBank.js`（共 146 行）仅包含 9 个主题 × 12 词 = 108 词，无难度分级（`level`），且被直接静态导入主包。
2. **与教材词库割裂**：`backend/data/curriculum.json` 已收录 3 个学期共 151 个唯一教材英语词（`g1_s1` 57 词、`g1_s2` 45 词、`g2_s1` 49 词，含短语 `new year`），但 `EnglishVocabBank.vue` 完全未读取 `store.remoteTerms`、`DEFAULT_CURRICULUM` 或家长自定义词库 `store.profile.customCurriculum`。
3. **UI 无分页与动态文案**：`frontend/src/components/EnglishVocabBank.vue` 第 7–9 行写死 `108 词` 与 `9 大生活高频主题`；第 48–98 行直接全量 `v-for="w in filteredWords"` 渲染，扩充到 600+ 词后在「全部」标签下会一次性挂载 650+ 卡片 DOM 节点，导致中低端平板滚动卡顿。
4. **音频流水线音色不一致**：`scripts/export_wordbank.mjs:55` 对图卡词使用 `en-US-AriaNeural`，而 `backend/server/lib/term-format.mjs:20` 对教材英语词使用儿童向音色 `EN_VOICE = 'en-US-AnaNeural'`；同一词库朗读体验割裂。
5. **PWA 音频缓存上限偏紧**：`frontend/vite.config.js:97` 的 `xiaobu-audio-v1` 缓存上限为 `maxEntries: 2000`，词库扩至 600+ 词叠加全学段语文听写、生字、古诗与拼音后，长期运行容易触发频繁 LRU 淘汰。
6. **单测断言写死旧分类数 & 废弃导入脚本未对齐**：
   - `scripts/test_frontend_logic.mjs:316` 写死 `assert.equal(VOCAB_CATEGORIES.length, 10, '应包含全部 + 9 大主题分类')`，扩充主题后必挂，必须同步升级。
   - `scripts/import_ecdict.mjs` 使用的分类 ID（`color_num`、`weather`、`action`）与 `VOCAB_CATEGORIES` 不一致，且例句模板为中英混杂机翻（如 `我看见一只可爱的 cat。`），不可直接作为学生端核心词库数据源。

---

## 3. 任务拆解总览（T1 – T6）

| 编号 | 任务模块 | 核心产出文件 | 验收标准 | 执行状态 |
| :--- | :--- | :--- | :--- | :--- |
| T1 | 20 主题与 L1/L2/L3 分级词库规范 | `frontend/src/data/englishBank/categories.js` | 20 主题（保留原 9 个 ID）+ `all` + `textbook`，分级元数据完整 | ✅ 已完成 |
| T2 | 600+ 核心词模块化数据与懒加载分包 | `frontend/src/data/englishBank/*.js`、`englishBank.js`、`vite.config.js` | 唯一词条 >= 620，零缺失字段，`english-vocab-bank` 独立 chunk | ✅ 已完成 |
| T3 | 教材与自定义词库自动聚合层 | `frontend/src/utils/englishVocabMerger.js` | 合并静态库 + 教材库 + 家长自定义词，去重并标注所属学段 | ✅ 已完成 |
| T4 | `EnglishVocabBank.vue` 分级筛选、分页与小测升级 | `frontend/src/components/EnglishVocabBank.vue` | 3 维筛选、每页 24 卡渐进加载、无例句词优雅降级、小测兼容防刷 | ✅ 已完成 |
| T5 | 音频流水线统一、词库质检脚本与缓存扩容 | `scripts/export_wordbank.mjs`、`scripts/check_vocab_bank.mjs`、`vite.config.js`、`package.json` | 统一 `EN_VOICE`，质检脚本零报错，`maxEntries: 3000`，可增量生成 MP3 | ✅ 已完成 |
| T6 | 单元测试更新与全链路回归验证 | `scripts/test_frontend_logic.mjs` | `check:data`、`test`、`build` 全绿，多端视口无溢出 | ✅ 已完成 |

---

## 4. T1｜20 大主题分类与三级难度体系设计

### 4.1 主题分类表（保留原 9 个 ID，新增 11 个高频课标主题）

新建 `frontend/src/data/englishBank/categories.js`，导出 `VOCAB_CATEGORIES` 与 `VOCAB_LEVELS`。**严禁修改原有 9 个主题的 `id`**，确保老用户 `profile.dailyExtra.engVocabCounts` 中的历史防刷计数兼容。

| 序号 | 分类 `id` | 中文标签 `label` | 图标 `emoji` | 类型 | 目标词数 | 核心词汇覆盖范围（对齐义务教育新课标小学核心词） |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 0 | `all` | 全部 | 🌟 | 汇总 | — | 全部主题聚合视图 |
| 1 | `food` | 水果食物 | 🍎 | 保留 | 40 | 原 12 词 + rice, soup, meat, chicken, beef, fish(菜), juice, tea, coffee, water(饮品不重复), pizza, hamburger, sandwich, salad, cheese, butter, cookie, candy, ice cream, peach, mango, lemon, cherry, tomato, potato, carrot, onion, bean |
| 2 | `animals` | 动物朋友 | 🐼 | 保留 | 40 | 原 12 词 + pig, cow, sheep, horse, chicken(家禽可用hen/rooster), goat, mouse, frog, snake, fox, wolf, deer, giraffe, zebra, kangaroo, whale, dolphin, shark, turtle, bee, butterfly, ant, spider, owl, eagle, penguin, parrot, squirrel |
| 3 | `colors` | 缤纷颜色 | 🎨 | 保留 | 16 | 原 12 词 + silver, golden, dark, light |
| 4 | `numbers` | 趣味数字 | 🔢 | 保留 | 32 | 原 12 词 + zero, thirteen~twenty, thirty, forty, fifty, sixty, seventy, eighty, ninety, hundred, thousand, first, second, third |
| 5 | `body` | 身体部位 | 👀 | 保留 | 28 | 原 12 词 + head, hair, neck, shoulder, back, chest, stomach, finger, thumb, knee, toe, skin, blood, bone, lip, cheek |
| 6 | `school` | 文具校园 | 🎒 | 保留 | 36 | 原 12 词 + desk, blackboard, notebook, textbook, dictionary, marker, sharpener, glue, paper, map, classroom, library, playground, gym, office, homework, class, lesson, subject, math, music, art, science, student |
| 7 | `family` | 温暖家庭 | 👨‍👩‍👧 | 保留 | 28 | 原 12 词 + dad, mom, uncle, aunt, cousin, son, daughter, parent, child, boy, girl, man, woman, neighbor, classmate, guest |
| 8 | `transport` | 交通工具 | 🚗 | 保留 | 22 | 原 12 词 + subway, van, jeep, motorcycle, scooter, ambulance, fire truck, ferry, spaceship, traffic |
| 9 | `nature` | 自然天气 | ☀️ | 保留 | 36 | 原 12 词 + sky, earth, river, lake, sea, ocean, island, forest, grass, leaf, stone, sand, hill, fire, ice, air, sunny, rainy, windy, cloudy, snowy, foggy, warm, cool |
| 10 | `clothes` | 衣物配饰 | 👕 | 新增 | 28 | shirt, T-shirt, coat, jacket, sweater, dress, skirt, pants, jeans, shorts, socks, shoes, boots, hat, cap, scarf, gloves, glasses, watch, belt, pocket, uniform, umbrella, raincoat, slippers, pajamas, button, zipper |
| 11 | `home` | 居家生活 | 🛋️ | 新增 | 36 | house, room, bedroom, kitchen, bathroom, living room, door, window, wall, floor, roof, bed, pillow, blanket, sofa, table, lamp, fan, fridge, oven, cup, bowl, plate, spoon, fork, chopsticks, knife, soap, towel, toothbrush, mirror, key, phone, computer, TV, basket |
| 12 | `verbs` | 日常动作 | 🏃 | 新增 | 60 | run, walk, jump, swim, fly, climb, sit, stand, sleep, wake, eat, drink, cook, wash, clean, open, close, push, pull, read, write, draw, paint, sing, dance, listen, speak, talk, say, tell, ask, answer, look, see, watch, hear, smell, taste, touch, feel, play, work, study, learn, teach, help, give, take, buy, sell, make, build, find, keep, wait, stop, go, come, bring, carry |
| 13 | `adjectives` | 形容描述 | ✨ | 新增 | 48 | big, small, tall, short, long, fat, thin, heavy, light, fast, slow, new, old, young, good, bad, nice, fine, hot, cold, dry, wet, clean, dirty, hard, soft, sweet, sour, bitter, salty, loud, quiet, bright, dark, high, low, wide, narrow, strong, weak, rich, poor, easy, difficult, early, late, right, wrong |
| 14 | `time` | 时间季节 | 📅 | 新增 | 36 | year, month, week, day, hour, minute, second, morning, noon, afternoon, evening, night, today, tomorrow, yesterday, spring, summer, autumn, winter, Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday, January, February, March, April, May, June, July, August, September, October, November, December（可合并或精选核心 36 词） |
| 15 | `jobs` | 职业人物 | 👩‍⚕️ | 新增 | 24 | doctor, nurse, driver, farmer, worker, policeman, firefighter, cook, baker, singer, dancer, painter, writer, pilot, scientist, engineer, astronaut, postman, cleaner, dentist, vet, coach, actor, soldier |
| 16 | `places` | 城市场所 | 🏙️ | 新增 | 28 | city, town, village, street, road, park, zoo, farm, hospital, bank, shop, store, supermarket, market, cinema, museum, station, airport, hotel, restaurant, bakery, bookstore, post office, bridge, garden, beach, factory, church |
| 17 | `sports` | 运动爱好 | ⚽ | 新增 | 24 | football, basketball, volleyball, tennis, ping-pong, badminton, baseball, swimming, running, skating, skiing, cycling, chess, piano, guitar, violin, drum, game, toy, kite, doll, puzzle, camera, picnic |
| 18 | `feelings` | 情绪感受 | 😊 | 新增 | 20 | happy, sad, angry, afraid, scared, tired, hungry, thirsty, full, sick, excited, surprised, proud, shy, brave, kind, polite, clever, lazy, busy |
| 19 | `prepositions` | 方位常用词 | 🧭 | 新增 | 24 | in, on, under, behind, beside, near, between, above, below, inside, outside, front, left, right, up, down, north, south, east, west, here, there, with, without |
| 20 | `festivals` | 节日与文化 | 🏮 | 新增 | 18 | festival, holiday, birthday, party, gift, card, lantern, firework, dragon, dumpling, mooncake, Christmas, Spring Festival, New Year, Children's Day, Teachers' Day, flag, China |

> 合计目标词数：**624 词**（去重后唯一英文词条 **>= 600 词**）。

### 4.2 三级难度定义（`VOCAB_LEVELS`）

```js
export const VOCAB_LEVELS = [
  { id: 0, label: '全部难度', short: '全部' },
  { id: 1, label: 'L1 启蒙（1–2年级）', short: 'L1 启蒙' },
  { id: 2, label: 'L2 基础（3–4年级）', short: 'L2 基础' },
  { id: 3, label: 'L3 进阶（5–6年级）', short: 'L3 进阶' },
]
```

分配原则：
- **L1（约 180–200 词）**：原 108 词全部默认标为 `level: 1`（极少数长词如 `helicopter` 可标 `level: 2`），加上日常高频 3–5 字母词（`run`, `big`, `hat`, `bed`, `happy`, `in`, `on` 等）。
- **L2（约 220–240 词）**：小学 3–4 年级课标高频词（星期、四季、常见职业、衣物、房间、常用动词/形容词）。
- **L3（约 200–220 词）**：小学 5–6 年级课标高频词（12 月份、序数词、方位词、城市场所、节日文化、较长双音节/多音节词）。

### 4.3 单词对象统一 Schema 与质量红线

每条静态词卡对象必须严格符合以下结构：

```js
{
  cat: 'clothes',              // 必填：必须在 VOCAB_CATEGORIES（非 all）中存在
  level: 1,                    // 必填：1 | 2 | 3
  pos: 'n.',                   // 必填：n. | v. | adj. | adv. | num. | prep. | phr.
  word: 'sweater',             // 必填：英文词或常见短语，仅允许 [A-Za-z0-9 ' -]
  ipa: '/ˈswet.ər/',           // 必填：以 / 开头和结尾，标准音标
  cn: '毛衣',                   // 必填：简明中文释义（建议 <= 8 字）
  emoji: '🧶',                 // 必填：单个直观 Emoji，零外链图片
  ex: 'Put on your warm sweater.', // 必填：自然地道的小学难度英文例句（5–10 词）
  exCn: '穿上你的暖和毛衣。',     // 必填：自然流畅的中文翻译，严禁中英夹杂
}
```

**质量红线（Agent 编写词条时必须逐条自检）**：
1. 同一 `cat` 内禁止出现重复的 `word.toLowerCase()`。
2. 允许合理的一词多义跨主题出现（如原库中 `orange` 同时在 `food` 和 `colors`；`light` 在 `colors` 和 `adjectives`；`watch` 在 `clothes` 和 `verbs`），Vue `:key` 与音频去重逻辑已天然支持。
3. `word` 严禁包含 `/`, `\`, `?`, `*`, `:`, `"`, `<`, `>`, `|` 等文件系统非法字符（避免 `scripts/gen_audio.py` 生成 `<key>.mp3` 时在 Windows/Linux 下报错）。
4. 例句必须为完整、语法正确、适合小学生朗读的句子，严禁出现 `I see a cute xxx.`、`我们一起来学 xxx。` 等机械拼接模板。

---

## 5. T2｜模块化词库拆分与按需加载架构

### 5.1 目录结构改造

不要把 600+ 词全塞进单个 700+ 行的 `englishBank.js`，改为模块化目录并保留原入口兼容：

```text
frontend/src/data/
├── englishBank.js                  # 兼容出口：同步 re-export VOCAB_CATEGORIES / VOCAB_LEVELS / ENGLISH_VOCAB_BANK，并新增 loadEnglishVocabBank()
└── englishBank/
    ├── categories.js               # VOCAB_CATEGORIES（20 主题 + all）、VOCAB_LEVELS
    ├── packCoreLife.js             # food, animals, colors, numbers, body（约 156 词）
    ├── packSchoolHome.js           # school, family, clothes, home, transport（约 150 词）
    ├── packActionsDesc.js          # verbs, adjectives, feelings, sports（约 152 词）
    ├── packTimeWorld.js            # nature, time, jobs, places, prepositions, festivals（约 166 词）
    └── index.js                    # 汇总导出 ENGLISH_VOCAB_BANK（展开 4 个 pack）
```

### 5.2 兼容入口与动态加载封装

在 `frontend/src/data/englishBank.js` 中：

```js
export { VOCAB_CATEGORIES, VOCAB_LEVELS } from './englishBank/categories.js'
export { ENGLISH_VOCAB_BANK } from './englishBank/index.js'

let cachedBankPromise = null
export function loadEnglishVocabBank() {
  if (!cachedBankPromise) {
    cachedBankPromise = import('./englishBank/index.js').then((m) => m.ENGLISH_VOCAB_BANK)
  }
  return cachedBankPromise
}
```

- `scripts/export_wordbank.mjs` 与 `scripts/test_frontend_logic.mjs` 继续使用 `import { ENGLISH_VOCAB_BANK } from '../frontend/src/data/englishBank.js'`，零破坏。
- `EnglishVocabBank.vue` 改为只静态导入 `VOCAB_CATEGORIES, VOCAB_LEVELS`（来自 `./englishBank/categories.js`），并在 `onMounted` 中调用 `loadEnglishVocabBank()` 异步加载词库分片（带骨架屏/加载态），避免首屏主包膨胀。

### 5.3 Vite 独立分包配置（`frontend/vite.config.js`）

在 `frontend/vite.config.js` 的 `build.rollupOptions.output.manualChunks`（第 118–127 行）中新增一条规则：

```js
if (id.includes('data/englishBank/') && !id.includes('categories.js')) {
  return 'english-vocab-bank'
}
```

### 5.4 `scripts/import_ecdict.mjs` 协同处理

保留 `scripts/import_ecdict.mjs` 作为可选的外部词典参考脚本，但需同步修正其 `CAT_KEYWORDS` 与 `CAT_EMOJI` 使其 `cat` 全部落在新的 20 主题 ID 集合中（移除 `color_num`、`weather`、`action`，映射至 `colors` / `numbers` / `nature` / `verbs`），并在文件顶部注释标明「仅用于离线词表扩充参考，学生端默认词库以 `frontend/src/data/englishBank/` 精编数据为准」。

---

## 6. T3｜教材词库自动聚合层

### 6.1 新增纯函数模块 `frontend/src/utils/englishVocabMerger.js`

为便于在 Node 环境下直接单元测试，将聚合逻辑抽离为无 Vue 依赖的纯函数模块：

```js
/**
 * 将静态图卡词库与全学期教材词库（remoteTerms / DEFAULT_CURRICULUM / customCurriculum）聚合去重
 *
 * @param {Array} staticBank - ENGLISH_VOCAB_BANK
 * @param {Object} options
 * @param {Object} options.remoteTerms - store.remoteTerms
 * @param {Object} options.defaultCurriculum - DEFAULT_CURRICULUM
 * @param {Object} options.customCurriculum - store.profile?.customCurriculum
 * @param {string} options.currentTermId - 当前学段 ID（如 'g1_s1'）
 * @returns {{ words: Array, stats: { staticCount: number, textbookTotal: number, textbookExtraCount: number, currentTermCount: number } }}
 */
export function mergeVocabWithCurriculum(staticBank = [], options = {})
```

### 6.2 聚合与去重规则（严格按顺序执行）

1. **收集全学段教材英语词**：
   - 遍历 `TERM_ORDER`（或 `Object.keys({ ...defaultCurriculum, ...remoteTerms })`）。
   - 对每个 `termId`，优先取 `remoteTerms?.[termId]`，回退 `defaultCurriculum?.[termId]`，再合并 `customCurriculum?.[termId]?.english`（家长自定义补充词）。
   - 从 `term.englishUnits`（展开 `u.words`）及扁平 `term.english` 中提取 `{ word, cn, emoji }`，按 `normWord = String(word || '').trim().toLowerCase()` 建立映射 `textbookMap: Map<normWord, { word, cn, emoji, terms: Set<string>, unitNames: Set<string> }>`。
2. **标注静态图卡词**：
   - 遍历 `staticBank`，为每条词生成浅拷贝并附加：
     - `source: 'bank'`
     - `terms: [...(textbookMap.get(normWord)?.terms || [])]`
     - `inTextbook: terms.length > 0`
     - `inCurrentTerm: terms.includes(currentTermId)`
     - `audioKey: normalizeEnglishAudioKey(w.word)`
3. **补入仅存在于教材/家长自定义中的新词**：
   - 对 `textbookMap` 中未出现在 `staticBank` 的 `normWord`（例如 `hello`, `hi`, `goodbye`, `bye`, `new year` 等），生成补充图卡条目：
     ```js
     {
       cat: 'textbook',
       level: inferLevelFromTerms(entry.terms), // g1/g2 -> 1, g3/g4 -> 2, g5/g6 -> 3
       pos: '',
       word: entry.word.trim(),
       ipa: '',
       cn: entry.cn || '',
       emoji: entry.emoji || '📘',
       ex: '',
       exCn: '',
       source: 'textbook',
       terms: [...entry.terms],
       inTextbook: true,
       inCurrentTerm: entry.terms.includes(currentTermId),
       audioKey: normalizeEnglishAudioKey(entry.word),
     }
     ```
4. **音频键规范化函数 `normalizeEnglishAudioKey(word)`**：
   - 保持与 `backend/server/lib/term-format.mjs:101` 和 `frontend/src/utils/audio.js:231` 完全一致：
     `en_${String(word || '').trim().toLowerCase()}`
   - 前端 `audio.js:136` 已对 `audioKey` 做 `encodeURIComponent(audioKey)`，因此包含空格的短语（如 `new year` → `en_new%20year.mp3`）与 `scripts/gen_audio.py` 生成的 `en_new year.mp3` 可无缝匹配。

---

## 7. T4｜`EnglishVocabBank.vue` 交互升级与分页性能优化

修改 `frontend/src/components/EnglishVocabBank.vue`，完成以下 6 项升级：

### 7.1 动态标题与统计文案
- 替换第 7–10 行硬编码文案：
  - 主标题：`📚 常见英语单词图卡（{{ mergedStats.total }} 词）`
  - 副标题：`{{ categoryCount }} 大新课标核心主题 · 教材同步 · 难度分级 · 点击卡片听发音`
- 同时更新 `frontend/src/components/EnglishModule.vue:48` 的注释文案（去掉 `108 词`）。

### 7.2 三层轻量筛选栏（移动端不拥挤）
1. **来源切换（分段胶囊）**：
   - `all`（全部词库）
   - `current_term`（当前学期教材，显示数量徽章；当当前学段无英语单元时自动禁用或隐藏）
   - `textbook`（全部教材词）
2. **难度分级胶囊**：
   - 渲染 `VOCAB_LEVELS`（`全部` / `L1 启蒙` / `L2 基础` / `L3 进阶`）。
3. **20 大主题横向滚动胶囊**：
   - 保留 `overflow-x-auto no-scrollbar`，每个主题胶囊右侧可显示当前条件下的词数（例如 `🍎 水果食物 40`）；当来源为 `textbook` 或 `all` 且存在纯教材词时，在末尾追加 `📘 教材专属`（`id: 'textbook'`）胶囊。
4. **搜索框增强**：
   - 支持同时匹配英文 `w.word`、中文 `w.cn`、例句 `w.ex` 与词性 `w.pos`。

### 7.3 分页 / 渐进加载（核心性能优化）
- 新增 `PAGE_SIZE = 24` 与 `visibleCount = ref(PAGE_SIZE)`。
- 新增 `watch([activeSource, activeLevel, activeCat, keyword], () => { visibleCount.value = PAGE_SIZE; expandedKey.value = '' })`，切换任意筛选条件时重置展示数量并收起例句。
- 模板中 `v-for="w in displayedWords"`（`displayedWords = computed(() => filteredWords.value.slice(0, visibleCount.value))`）。
- 网格底部增加加载控件：
  - 当 `displayedWords.length < filteredWords.value.length` 时，显示大触控按钮：
    `展开更多单词（已显示 {{ displayedWords.length }} / {{ filteredWords.length }}，再加载 24 个）`
  - 旁边提供轻量次按钮 `查看全部`（仅当剩余词数 `<= 120` 时显示，防止在 650 词时误触全量展开）。

### 7.4 卡片信息与优雅降级
- 在卡片右上角增加极简小徽标：
  - 难度标签：`L1` / `L2` / `L3`（柔和色块：emerald / sky / violet）。
  - 若 `w.inCurrentTerm` 为真，显示 `教材` 小标签。
- **音标与例句降级**（适配教材聚合词）：
  - `v-if="w.ipa"` 才渲染音标行（否则保留最小占位高度保持卡片对齐）。
  - 当 `w.ex` 为空时，底部「例句」按钮隐藏，让「🔊 发音」按钮占满整行（`col-span-2`），避免点开空白例句框。
- 卡片 `:key` 升级为 `` `${w.source}-${w.cat}-${w.word}` ``，彻底避免静态词与教材专属词 key 冲突。

### 7.5 听音小测适配大词库
- `startQuiz()` 仍基于 `filteredWords.value` 抽题（不足 4 词时回退全库），但题数可保持 5 题（或在筛选池 `>= 20` 时提供「5 题快测 / 10 题挑战」可选，默认 5 题不增加操作成本）。
- **防刷计数键兼容**：
  - `quizScopeKey = computed(() => activeSource.value === 'current_term' ? 'current_term' : activeCat.value)`。
  - 原 9 个主题仍复用 `extra.engVocabCounts[activeCat.value]`，新增 11 个主题自动写入各自 `cat` 键，每日每主题仍限领 2 次奖励，与 `store/app.js` 零冲突。
- **干扰项质量优化**：
  - 优先从与目标词**同主题或同难度**的词池中抽取 3 个干扰项（不足时再从全局词池补齐），避免把颜色、动物、动词混在一起导致题目过简单；同时确保 4 个选项的中文 `cn` 互不相同（防止同义词同时出现在选项里）。

### 7.6 异步加载骨架态
- 在 `loadEnglishVocabBank()` 完成前，网格区域渲染 8 张 `animate-pulse` 占位骨架卡，加载完成后无缝切换，不阻塞 `EnglishModule.vue` 其他子 Tab。

---

## 8. T5｜音频流水线对齐、质检脚本与 PWA 缓存扩容

### 8.1 统一音频导出音色（`scripts/export_wordbank.mjs`）

修改 `scripts/export_wordbank.mjs`：
1. 第 12 行同步导入 `EN_VOICE`：
   ```js
   import { expectedAudioEntries, TERM_ORDER, EN_VOICE } from '../backend/server/lib/term-format.mjs'
   ```
2. 第 51–56 行改为：
   ```js
   for (const w of ENGLISH_VOCAB_BANK) {
     const word = String(w.word || '').trim()
     if (!word) continue
     const key = `en_${word.toLowerCase()}`
     if (seenKeys.has(key)) continue
     seenKeys.add(key)
     extraEngEntries.push({ key, text: word, voice: EN_VOICE })
   }
   ```
3. **音频生成范围约定**：
   - **单词本身**：全部纳入 `scripts/wordbank.json`，走自托管 MP3（`en_<word>.mp3`），保证离线高清发音。
   - **例句朗读**：继续保持 `EnglishVocabBank.vue:197` 的 `speak(w.ex, 'en-US', 0.85)`（Web Speech TTS），不额外生成 600+ 条长句 MP3，避免音频仓库体积与 PWA 缓存暴涨。

### 8.2 PWA 音频缓存上限扩容（`frontend/vite.config.js`）

将 `frontend/vite.config.js:97` 的 `xiaobu-audio-v1` 缓存条目上限从 `2000` 调整至 `3000`：
```js
expiration: { maxEntries: 3000, maxAgeSeconds: 60 * 60 * 24 * 60 },
```

### 8.3 新增词库与音频完整性校验脚本 `scripts/check_vocab_bank.mjs`

新建 `scripts/check_vocab_bank.mjs`（零外部依赖，可在 CI / 本地直接运行），执行以下强制校验：

1. **分类完整性**：`VOCAB_CATEGORIES` 至少包含 `all` + 20 个主题（总计 `>= 21`），保留全部 9 个历史 `id`。
2. **词量达标**：`ENGLISH_VOCAB_BANK.length >= 600`，去重唯一词条 `>= 600`，每个非 `all` 主题至少 15 词。
3. **字段与格式校验**：
   - 必填字段 `cat`, `level`, `pos`, `word`, `ipa`, `cn`, `emoji`, `ex`, `exCn` 全部非空。
   - `level` 必须为 `1 | 2 | 3`，且三个等级均有合理分布（每级至少 120 词）。
   - `ipa` 必须以 `/` 开头和结尾。
   - `word` 仅匹配 `/^[A-Za-z0-9'\- ]+$/`，禁止路径分隔符与非法文件名字符。
   - `exCn` 禁止包含英文字母（防止 `import_ecdict.mjs` 式的 Chinglish 残留）。
4. **同主题去重**：同一 `cat` 下不得存在两个 `word.toLowerCase()` 相同的词条。
5. **音频覆盖率检查（非阻塞警告 / `--strict-audio` 严格模式）**：
   - 若 `backend/audio/manifest.json` 存在，比对 `ENGLISH_VOCAB_BANK` 所有 `en_<word.toLowerCase()>` 是否均已生成 MP3，输出已覆盖数、缺失数及前 20 个缺失 key。

在 `package.json` 的 `scripts` 中接入：
- 新增 `"check:vocab": "node scripts/check_vocab_bank.mjs"`
- 更新 `"check:data": "node scripts/check_data.mjs && node scripts/check_vocab_bank.mjs"`

### 8.4 音频批量增量生成与验证流程

词库扩充完成后，执行以下命令完成离线 MP3 增量补齐（已存在的旧 MP3 会自动跳过）：

```bash
# 1. 校验词库数据质量
npm run check:vocab

# 2. 重新导出音频词表（scripts/wordbank.json）
npm run gen:wordbank

# 3. 增量生成新增单词的高清 MP3 到 backend/audio/ 并刷新 manifest.json
python scripts/gen_audio.py --concurrency 4

# 4. 严格模式验证全部图卡单词 MP3 均已落盘
node scripts/check_vocab_bank.mjs --strict-audio
```

---

## 9. T6｜自动化测试更新与全链路验收清单

### 9.1 更新 `scripts/test_frontend_logic.mjs`

定位到 `scripts/test_frontend_logic.mjs:314-323`，替换为覆盖新架构的测试套件：

1. **词库结构与质量断言**：
   - `assert.ok(VOCAB_CATEGORIES.length >= 21, '应包含全部 + 20 大新课标主题分类')`
   - 校验原 9 个主题 ID（`food`, `animals`, `colors`, `numbers`, `body`, `school`, `family`, `transport`, `nature`）全部存在。
   - `assert.ok(ENGLISH_VOCAB_BANK.length >= 600, '词库至少 600 词')`
   - 校验每条记录 `cat`, `level (1|2|3)`, `pos`, `word`, `ipa`, `cn`, `emoji`, `ex`, `exCn` 均合法且同主题无重词。
2. **新增 `mergeVocabWithCurriculum` 单元测试**：
   - 验证静态词命中教材词时正确标记 `inTextbook: true`、`inCurrentTerm: true` 且保留静态库的 `ipa` 与 `ex`。
   - 验证教材独有词（如 `hello`、`new year`）被正确聚合为 `cat: 'textbook'`、`source: 'textbook'`，且 `audioKey` 为 `en_new year`。
   - 验证家长 `customCurriculum` 新增词可进入聚合结果且不产生重复词条。

### 9.2 最终验收清单（Agent 交付前逐项核对）

| 验收项 | 执行命令 / 检查方式 | 通过标准 |
| :--- | :--- | :--- |
| 词库质检 | `npm run check:vocab` | 退出码 0，唯一词条 >= 600，20 主题全覆盖，零格式错误 |
| 全量数据校验 | `npm run check:data` | 退出码 0 |
| 音频词表导出 | `npm run gen:wordbank` | 输出总词条数正确包含 600+ 图卡词，音色统一为 `en-US-AnaNeural` |
| 单元测试 | `npm run test` | 全部用例通过（含新版英语图卡与聚合层单测） |
| 生产构建与分包 | `npm run build` | 构建成功，`frontend/dist/assets/` 下出现独立的 `english-vocab-bank-*.js` 分包，主入口 bundle 无明显膨胀 |
| 页面交互核查 | 启动 `npm run dev` 打开英语 → 单词图卡 | 首屏仅渲染 24 张卡；切换来源/难度/20 主题/搜索即时响应且重置分页；教材独有词不显示空白例句；听音小测 4 选项无重复中文；手机（375px）/平板（768px）/桌面（1280px）无横向溢出 |

---

## 10. 执行结果回填（2026-12-25）

| 项目 | 实际结果 |
| :--- | :--- |
| 基线提交 | `1c73e5f`（已合入全端 7 视口响应式适配后继续执行本规范） |
| 词库规模与分级 | **20 主题 / 总计 635 条 / 唯一英文词条 627 条**（`L1=255`、`L2=234`、`L3=146`）；保留全部 9 个历史主题 ID |
| 教材与自定义聚合 | 运行态聚合 `635` 静态词 + `51` 教材独有词 = **686 词**（`frontend/src/utils/englishVocabMerger.js`） |
| 新增与改造文件 | 新增 `frontend/src/data/englishBank/{categories,packCoreLife,packSchoolHome,packActionsDesc,packTimeWorld,index}.js`、`frontend/src/utils/englishVocabMerger.js`、`scripts/check_vocab_bank.mjs`；改造 `frontend/src/data/englishBank.js`、`frontend/src/components/EnglishVocabBank.vue`、`frontend/src/components/EnglishModule.vue`、`frontend/vite.config.js`、`scripts/export_wordbank.mjs`、`scripts/import_ecdict.mjs`、`scripts/test_frontend_logic.mjs`、`scripts/wordbank.json`、`package.json` |
| 数据与词库质检 | `npm run check:data` 与 `npm run check:vocab` 均退出码 `0`（`g1_s1` 81 关、`g1_s2` 71 关、`g2_s1` 66 关、`chineseFunBank` 370 题、`englishDialogBank` 12 场景/144 句、英语图卡 20 主题/635 条/627 唯一词条全部通过） |
| 音频导出与生成 | `npm run gen:wordbank` 导出 **1825** 条词条（含图卡扩展词 514 条），所有 `en_*` 条目（686 条）音色统一为 `en-US-AnaNeural`；`python scripts/gen_audio.py --concurrency 4` 新生成 **511** 个 MP3、跳过 1314 个、失败 **0** 个（耗时 `114.8s`） |
| 严格音频校验 | `node scripts/check_vocab_bank.mjs --strict-audio` 通过：**627/627（100%）** 覆盖 |
| 自动化测试 | `npm run test` 全绿（`test_unit.mjs` 通过 + **35/35** 节点测试通过，含新版图卡库与 `mergeVocabWithCurriculum` 单测） |
| 生产构建与分包 | `npm run build` 成功（`1.73s`）：独立分包 `english-vocab-bank-C2XFPOp5.js`（`100.07 kB` / gzip `31.73 kB`），主入口 `index-CklZZHXQ.js`（`197.99 kB` / gzip `65.19 kB`），无 `englishBank/` 动静混引告警；PWA `sw.js` 预缓存 `78` 条目（`2201.69 KiB`）；音频缓存上限已扩容至 `maxEntries: 3000` |
| Playwright 交互验证 | 通过本地生产构建服务实测：标题显示 `686 词`、首屏仅渲染 `24` 张卡、展开更多后 `48` 张、教材专属 `例句` 按钮数为 `0`、切回重置为 `24` 张、搜索 `sweater` 命中 `1` 张、听音小测 `4` 选项中文唯一（同主题/同难度）、`375px` / `768px` / `1280px` 均零横向溢出、运行时错误 `0` |
| 说明与边界 | 1) 为避免 `englishBank/index.js` 被静态入口牵引，`EnglishVocabBank.vue` 直接动态 `import('../data/englishBank/index.js')`，同时 `englishBank.js` 保留 `loadEnglishVocabBank()` 与同步导出以兼容脚本/单测；2) 除上述 627 个图卡唯一词条已 100% 落盘 MP3 外，未在本次任务中重写旧有 1314 个非本次新增 MP3；3) 本地 `doc/待开发需求文档/` 为无关未跟踪目录，未纳入本次提交 |
