// =========================================================================
// 多宠物领养图鉴与成长数值引擎（纯函数，无副作用）
// - 兼容旧版默认小步龙（dino_stage_1~5.png）与老存档 { name, exp }
// - 扩展 4 大物种图鉴（dino / lion / owl / unicorn），各 5 阶独立进化 + 32 句专属台词
// - 扩展 8 种宠物食物、6 套小屋主题与 8 件可爱配饰
// =========================================================================

export const PET_STAGE_CONFIGS = [
  {
    stage: 1,
    emoji: '🐣',
    title: '破壳龙宝',
    periodLabel: '破壳萌芽期',
    minLevel: 1,
    maxLevel: 5,
    tagline: '初生萌动',
    description: '破壳而出，对世界充满好奇',
    quote: '龙宝出生啦！继续学习帮它长大',
    assetUrl: '/assets/pets/dino_stage_1.png',
  },
  {
    stage: 2,
    emoji: '🦕',
    title: '学步幼龙',
    periodLabel: '学步探索期',
    minLevel: 6,
    maxLevel: 15,
    tagline: '步步为营',
    description: '迈出第一步，开始学习新知识',
    quote: '迈出第一步，每天进步一点点！',
    assetUrl: '/assets/pets/dino_stage_2.png',
  },
  {
    stage: 3,
    emoji: '🔍',
    title: '探索少年龙',
    periodLabel: '活力少年期',
    minLevel: 16,
    maxLevel: 30,
    tagline: '智慧初显',
    description: '求知若渴，探索广阔天地',
    quote: '拿上放大镜，一起去解开难题吧！',
    assetUrl: '/assets/pets/dino_stage_3.png',
  },
  {
    stage: 4,
    emoji: '📚',
    title: '博学青年龙',
    periodLabel: '博学进阶期',
    minLevel: 31,
    maxLevel: 50,
    tagline: '博学笃行',
    description: '才思敏捷，成为学习小能手',
    quote: '戴上小眼镜，今天也要认真学习哦！',
    assetUrl: '/assets/pets/dino_stage_4.png',
  },
  {
    stage: 5,
    emoji: '🐉',
    title: '星光守护神龙',
    periodLabel: '终极守护期',
    minLevel: 51,
    maxLevel: 999,
    tagline: '终极形态',
    description: '智慧守护，见证知识奇迹',
    quote: '太厉害啦！我会一直守护你的成长！',
    assetUrl: '/assets/pets/dino_stage_5.png',
  },
]

export const PET_SPECIES_CATALOG = [
  {
    id: 'dino',
    name: '小步龙',
    emoji: '🦕',
    unlockHint: '初始自带伙伴',
    personality: '阳光元气 · 均衡伴学',
    bonusTrack: 'all',
    bonusLabel: '全科均衡加成',
    gradient: 'from-amber-50 to-emerald-50 border-emerald-200',
    stages: PET_STAGE_CONFIGS,
    quotes: [
      '今天做题太棒啦！',
      '摸摸头，充满能量啦！',
      '我们一起冲刺 100 分吧！',
      '你是我最喜欢的学习伙伴！',
      '每天进步一点点就超厉害！',
      '小步走稳，大步向前冲！',
      '别怕错题，每道错题都是宝藏！',
      '要不要再喂我一颗数学小果？',
    ],
  },
  {
    id: 'lion',
    name: '阳光狮',
    emoji: '🦁',
    unlockHint: '累计 60⭐ 或 数学答对 15 题',
    personality: '勇敢自信 · 数学/编程 +15%',
    bonusTrack: 'math',
    bonusLabel: '数学/编程经验 +15%',
    gradient: 'from-amber-100 to-orange-50 border-amber-300',
    stages: [
      { stage: 1, emoji: '🥚', title: '绒毛小狮蛋', minLevel: 1, maxLevel: 5, tagline: '暖暖孵化', description: '金色蛋壳里传来小呼噜声', assetUrl: '/assets/pets/lion_stage_1.png' },
      { stage: 2, emoji: '🐱', title: '奶萌幼狮', minLevel: 6, maxLevel: 15, tagline: '初学算数', description: '甩着小尾巴爱玩加减法', assetUrl: '/assets/pets/lion_stage_2.png' },
      { stage: 3, emoji: '🦁', title: '阳光探险狮', minLevel: 16, maxLevel: 30, tagline: '勇往直前', description: '戴上草帽拿着指南针去探险', assetUrl: '/assets/pets/lion_stage_3.png' },
      { stage: 4, emoji: '🌟', title: '智慧星辰狮', minLevel: 31, maxLevel: 50, tagline: '星辉闪耀', description: '披上暖橙斗篷挑战逻辑推理', assetUrl: '/assets/pets/lion_stage_4.png' },
      { stage: 5, emoji: '👑', title: '荣耀黄金狮王', minLevel: 51, maxLevel: 999, tagline: '终极形态', description: '守护整片阳光草原的王者', assetUrl: '/assets/pets/lion_stage_5.png' },
    ],
    quotes: [
      '吼吼！今天又是元气满满的一天！',
      '再难的数学题也吓不到我们！',
      '算得这么快，给你一个大赞！',
      '阳光晒在鬃毛上暖洋洋的～',
      '勇于尝试的人最厉害！',
      '来一局口算冲刺热热身吧！',
      '每道鸡兔同笼都是小菜一碟！',
      '摸摸我的头，好运分你一半！',
    ],
  },
  {
    id: 'owl',
    name: '墨水猫头鹰',
    emoji: '🦉',
    unlockHint: '累计 100⭐ 或 语文/英语答对 20 题',
    personality: '博学安静 · 阅读/语言 +15%',
    bonusTrack: 'language',
    bonusLabel: '语文/英语阅读经验 +15%',
    gradient: 'from-sky-50 to-indigo-50 border-indigo-200',
    stages: [
      { stage: 1, emoji: '🥚', title: '羽毛暖蛋', minLevel: 1, maxLevel: 5, tagline: '书香孕育', description: '裹在软软的书香蛋壳里，悄悄听你读故事', assetUrl: '/assets/pets/owl_stage_1.png' },
      { stage: 2, emoji: '🐤', title: '瞌睡小雏鹰', minLevel: 6, maxLevel: 15, tagline: '爱听故事', description: '系上红领结拿着羽毛笔写故事', assetUrl: '/assets/pets/owl_stage_2.png' },
      { stage: 3, emoji: '🦉', title: '博学眼镜枭', minLevel: 16, maxLevel: 30, tagline: '爱读好书', description: '戴贝雷帽抱起一摞彩色课本', assetUrl: '/assets/pets/owl_stage_3.png' },
      { stage: 4, emoji: '📚', title: '星空吟诗枭', minLevel: 31, maxLevel: 50, tagline: '出口成章', description: '提着小星灯在月光下吟诵古诗', assetUrl: '/assets/pets/owl_stage_4.png' },
      { stage: 5, emoji: '🏛️', title: '图书馆大贤者', minLevel: 51, maxLevel: 999, tagline: '终极形态', description: '掌管万千书卷的智慧学者', assetUrl: '/assets/pets/owl_stage_5.png' },
    ],
    quotes: [
      '咕咕～今天想读哪一篇小故事？',
      '好词好句记在本子里最闪亮！',
      '每天听两句英语，耳朵变超灵！',
      '读书就像乘着风去环游世界。',
      '你的声音朗读古诗真好听！',
      '遇到生词点一点，马上变熟词！',
      '安静思考五分钟，灵感自己来～',
      '书架上的星星都在为你鼓掌！',
    ],
  },
  {
    id: 'unicorn',
    name: '彩虹独角兽',
    emoji: '🦄',
    unlockHint: '连续打卡 7 天 或 累计 180⭐',
    personality: '奇思妙想 · 探索/专注 +15%',
    bonusTrack: 'science',
    bonusLabel: '探索/专注经验 +15%',
    gradient: 'from-pink-50 to-violet-50 border-pink-200',
    stages: [
      { stage: 1, emoji: '💎', title: '水晶星蛋', minLevel: 1, maxLevel: 5, tagline: '七彩微光', description: '闪着七彩星光的蛋壳，正积攒好奇心能量', assetUrl: '/assets/pets/unicorn_stage_1.png' },
      { stage: 2, emoji: '🐴', title: '粉嫩小驹', minLevel: 6, maxLevel: 15, tagline: '爱问为啥', description: '戴上花环在阳光下欢快小跑', assetUrl: '/assets/pets/unicorn_stage_2.png' },
      { stage: 3, emoji: '🦄', title: '云朵独角兽', minLevel: 16, maxLevel: 30, tagline: '踏云飞奔', description: '踏着云朵探索星空与科学', assetUrl: '/assets/pets/unicorn_stage_3.png' },
      { stage: 4, emoji: '🌈', title: '极光飞马', minLevel: 31, maxLevel: 50, tagline: '闪耀天际', description: '带着好奇心飞过彩虹极光桥', assetUrl: '/assets/pets/unicorn_stage_4.png' },
      { stage: 5, emoji: '✨', title: '银河守护神兽', minLevel: 51, maxLevel: 999, tagline: '终极形态', description: '点亮知识银河的神奇伙伴', assetUrl: '/assets/pets/unicorn_stage_5.png' },
    ],
    quotes: [
      '哇！你又学会了一个酷酷的知识！',
      '好奇心是最棒的魔法棒～',
      '坚持打卡 7 天的人闪闪发光！',
      '专心做事时，时间像彩虹一样美！',
      '去知识探索馆看看今天的节气吧！',
      '轻轻摸摸我的角，给你灵感火花！',
      '宇宙很大，我们一起慢慢探索！',
      '今天也做最棒的小小探险家！',
    ],
  },
]

export const PET_FOOD_DEFS = [
  { code: 'math_fruit', name: '数学小果', emoji: '🍎', exp: 20, mood: 15, cost: 0 },
  { code: 'chinese_leaf', name: '语文嫩叶', emoji: '🌿', exp: 20, mood: 15, cost: 0 },
  { code: 'english_candy', name: '英语糖果', emoji: '🍬', exp: 20, mood: 15, cost: 0 },
  { code: 'berry_jelly', name: '草莓果冻', emoji: '🍓', exp: 28, mood: 18, cost: 3 },
  { code: 'honey_cake', name: '蜂蜜小饼', emoji: '🍯', exp: 42, mood: 22, cost: 5 },
  { code: 'rainbow_meal', name: '彩虹营养餐', emoji: '🍱', exp: 65, mood: 30, cost: 8 },
  { code: 'space_bar', name: '宇航能量棒', emoji: '🚀', exp: 90, mood: 35, cost: 10 },
  { code: 'wisdom_fruit', name: '魔法智慧果', emoji: '🍑', exp: 140, mood: 45, cost: 15 },
]

export const PET_ROOM_THEMES = [
  { id: 'meadow', name: '草地乐园', emoji: '🌱', cost: 0, bgCls: 'bg-gradient-to-br from-emerald-50 via-white to-amber-50 border-emerald-200' },
  { id: 'starry', name: '星空树屋', emoji: '🌌', cost: 12, bgCls: 'bg-gradient-to-br from-indigo-100 via-slate-50 to-purple-100 border-indigo-300' },
  { id: 'ocean', name: '海底城堡', emoji: '🐚', cost: 15, bgCls: 'bg-gradient-to-br from-cyan-100 via-sky-50 to-teal-100 border-cyan-300' },
  { id: 'space', name: '太空舱', emoji: '🚀', cost: 20, bgCls: 'bg-gradient-to-br from-slate-100 via-indigo-50 to-sky-100 border-slate-300' },
  { id: 'study', name: '古风书斋', emoji: '🏮', cost: 18, bgCls: 'bg-gradient-to-br from-amber-100 via-orange-50 to-stone-100 border-amber-300' },
  { id: 'snow', name: '糖果雪屋', emoji: '❄️', cost: 16, bgCls: 'bg-gradient-to-br from-sky-50 via-white to-pink-50 border-sky-200' },
]

export const PET_ACCESSORIES = [
  { id: 'grad_cap', name: '学士帽', emoji: '🎓', cost: 10 },
  { id: 'flower', name: '小红花', emoji: '🌸', cost: 6 },
  { id: 'crown', name: '星星皇冠', emoji: '👑', cost: 20 },
  { id: 'glasses', name: '博学眼镜', emoji: '👓', cost: 8 },
  { id: 'headset', name: '酷炫耳机', emoji: '🎧', cost: 12 },
  { id: 'ribbon', name: '冠军丝带', emoji: '🎀', cost: 8 },
  { id: 'medal', name: '小队长勋章', emoji: '🏅', cost: 15 },
  { id: 'telescope', name: '探索镜', emoji: '🔭', cost: 14 },
]

export const PET_TOUCH_QUOTES = PET_SPECIES_CATALOG[0].quotes

export const PET_SPECIES_THEMES = {
  dino: {
    name: '薄荷森林',
    cardCls: 'border-emerald-200 bg-gradient-to-br from-white via-emerald-50/40 to-teal-50/50',
    pillActiveCls: 'bg-emerald-500 text-white border-emerald-500',
    pillIdleCls: 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50',
    barCls: 'bg-gradient-to-r from-emerald-400 to-teal-500',
    titleCls: 'text-emerald-900',
    badgeCls: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  lion: {
    name: '暖阳金辉',
    cardCls: 'border-amber-200 bg-gradient-to-br from-white via-amber-50/50 to-orange-50/50',
    pillActiveCls: 'bg-amber-500 text-white border-amber-500',
    pillIdleCls: 'bg-white text-amber-900 border-amber-200 hover:bg-amber-50',
    barCls: 'bg-gradient-to-r from-amber-400 to-orange-500',
    titleCls: 'text-amber-950',
    badgeCls: 'text-amber-800 bg-amber-50 border-amber-200',
  },
  owl: {
    name: '书卷奶茶',
    cardCls: 'border-stone-300 bg-gradient-to-br from-white via-amber-50/30 to-stone-100/60',
    pillActiveCls: 'bg-amber-800 text-amber-50 border-amber-800',
    pillIdleCls: 'bg-white text-stone-800 border-stone-300 hover:bg-stone-50',
    barCls: 'bg-gradient-to-r from-amber-600 to-stone-700',
    titleCls: 'text-stone-900',
    badgeCls: 'text-amber-900 bg-amber-50 border-stone-300',
  },
  unicorn: {
    name: '星云幻彩',
    cardCls: 'border-fuchsia-200 bg-gradient-to-br from-white via-fuchsia-50/40 to-violet-50/50',
    pillActiveCls: 'bg-gradient-to-r from-fuchsia-500 to-violet-500 text-white border-fuchsia-400',
    pillIdleCls: 'bg-white text-fuchsia-800 border-fuchsia-200 hover:bg-fuchsia-50',
    barCls: 'bg-gradient-to-r from-pink-400 via-fuchsia-400 to-violet-500',
    titleCls: 'text-fuchsia-950',
    badgeCls: 'text-fuchsia-800 bg-fuchsia-50 border-fuchsia-200',
  },
}

/** 标准化宠物 20 张立绘 URL：/assets/pets/<species>_stage_<1..5>.png */
export function getPetAssetUrl(speciesId = 'dino', stage = 1) {
  const sp = PET_SPECIES_CATALOG.some((s) => s.id === speciesId) ? speciesId : 'dino'
  const st = Math.max(1, Math.min(5, Math.floor(Number(stage) || 1)))
  return `/assets/pets/${sp}_stage_${st}.png`
}

export function getSpeciesTheme(speciesId = 'dino') {
  return PET_SPECIES_THEMES[speciesId] || PET_SPECIES_THEMES.dino
}

/** 计算指定物种的解锁进度说明（用于未解锁胶囊弹窗/气泡） */
export function getSpeciesUnlockProgress(speciesId, profile = {}, streak = 0) {
  const owned = new Set(normalizePetState(profile?.pet || {}).unlockedSpecies)
  if (speciesId === 'dino' || owned.has(speciesId)) {
    return { unlocked: true, text: '已领养', pct: 100 }
  }
  const totalStars = Math.max(Number(profile?.counters?.totalStars) || 0, Number(profile?.stars) || 0)
  const mathRight = Number(profile?.stats?.math?.right) || 0
  const langRight = (Number(profile?.stats?.chinese?.right) || 0) + (Number(profile?.stats?.english?.right) || 0)
  if (speciesId === 'lion') {
    const pct = Math.max(Math.min(100, Math.round((totalStars / 60) * 100)), Math.min(100, Math.round((mathRight / 15) * 100)))
    return { unlocked: false, text: `累计星星 ${totalStars}/60⭐ 或 数学答对 ${mathRight}/15 题`, pct }
  }
  if (speciesId === 'owl') {
    const pct = Math.max(Math.min(100, Math.round((totalStars / 100) * 100)), Math.min(100, Math.round((langRight / 20) * 100)))
    return { unlocked: false, text: `累计星星 ${totalStars}/100⭐ 或 语文/英语答对 ${langRight}/20 题`, pct }
  }
  if (speciesId === 'unicorn') {
    const pct = Math.max(Math.min(100, Math.round((streak / 7) * 100)), Math.min(100, Math.round((totalStars / 180) * 100)))
    return { unlocked: false, text: `连续打卡 ${streak}/7 天 或 累计星星 ${totalStars}/180⭐`, pct }
  }
  return { unlocked: false, text: '继续学习解锁', pct: 0 }
}

export function getSpeciesConfig(speciesId = 'dino') {
  return PET_SPECIES_CATALOG.find((s) => s.id === speciesId) || PET_SPECIES_CATALOG[0]
}

export function getRoomThemeConfig(themeId = 'meadow') {
  return PET_ROOM_THEMES.find((t) => t.id === themeId) || PET_ROOM_THEMES[0]
}

export function getAccessoryConfig(accId = '') {
  return PET_ACCESSORIES.find((a) => a.id === accId) || null
}

/** 升级所需经验公式（分段线性递增） */
export function getNextLevelExp(level = 1) {
  const lv = Math.max(1, Number(level) || 1)
  if (lv <= 5) return 50 + (lv - 1) * 20
  if (lv <= 30) return 150 + (lv - 6) * 15
  return 550 + (lv - 31) * 25
}

/** 由等级映射进化阶段 1~5 */
export function getStageByLevel(level = 1) {
  const lv = Math.max(1, Number(level) || 1)
  const found = PET_STAGE_CONFIGS.find((s) => lv >= s.minLevel && lv <= s.maxLevel)
  return found ? found.stage : 5
}

export function getStageConfig(stageId = 1, speciesId = 'dino') {
  const species = getSpeciesConfig(speciesId)
  return species.stages.find((s) => s.stage === stageId) || species.stages[0]
}

/** 由总经验推导当前 level、currentExp、stage 与已解锁阶段 */
export function derivePetFromTotalExp(totalExp = 0) {
  let rem = Math.max(0, Number(totalExp) || 0)
  let level = 1
  while (rem >= getNextLevelExp(level) && level < 999) {
    rem -= getNextLevelExp(level)
    level += 1
  }
  const stage = getStageByLevel(level)
  const unlockedStages = Array.from({ length: stage }, (_, i) => i + 1)
  return { level, currentExp: rem, totalExp: Math.max(0, Number(totalExp) || 0), stage, unlockedStages }
}

/** 惰性计算心情衰减：超过 24 小时未互动，每天 -10，最低保底 40 */
export function calculateMoodDecay(state, now = new Date()) {
  const rawMood = Number(state?.mood)
  const baseMood = Number.isFinite(rawMood) ? Math.min(100, Math.max(40, rawMood)) : 80
  const lastMs = state?.lastInteractAt ? new Date(state.lastInteractAt).getTime() : NaN
  if (!Number.isFinite(lastMs)) return baseMood
  const diffDays = Math.floor((now.getTime() - lastMs) / (1000 * 60 * 60 * 24))
  if (diffDays <= 0) return baseMood
  return Math.max(40, baseMood - diffDays * 10)
}

function emptyInventory(rawInv = {}) {
  const inv = {}
  for (const f of PET_FOOD_DEFS) inv[f.code] = Math.max(0, Number(rawInv?.[f.code]) || 0)
  return inv
}

/** 规范化宠物状态（无损兼容老版本 { name, exp, mood, lastFedDate }） */
export function normalizePetState(raw = {}, now = new Date()) {
  const activeSpecies = PET_SPECIES_CATALOG.some((s) => s.id === raw?.activeSpecies) ? raw.activeSpecies : 'dino'
  const prevTotal = Math.max(0, Number(raw?.totalExp ?? raw?.exp ?? 0))
  const rawSpeciesExp = raw?.speciesExp && typeof raw.speciesExp === 'object' ? raw.speciesExp : {}
  const speciesExp = {
    dino: Math.max(0, Number(rawSpeciesExp.dino ?? (activeSpecies === 'dino' ? prevTotal : 0)) || 0),
    lion: Math.max(0, Number(rawSpeciesExp.lion) || 0),
    owl: Math.max(0, Number(rawSpeciesExp.owl) || 0),
    unicorn: Math.max(0, Number(rawSpeciesExp.unicorn) || 0),
  }
  const activeTotal = activeSpecies === 'dino' ? Math.max(prevTotal, speciesExp.dino) : Math.max(0, Number(speciesExp[activeSpecies] ?? prevTotal) || 0)
  speciesExp[activeSpecies] = activeTotal
  const derived = derivePetFromTotalExp(activeTotal)
  const prevUnlocked = Array.isArray(raw?.unlockedStages) ? raw.unlockedStages : []
  const unlockedStages = Array.from(new Set([...derived.unlockedStages, ...prevUnlocked.filter((n) => n >= 1 && n <= 5)])).sort((a, b) => a - b)
  const unlockedSpecies = Array.from(
    new Set(['dino', ...(Array.isArray(raw?.unlockedSpecies) ? raw.unlockedSpecies.filter((id) => PET_SPECIES_CATALOG.some((s) => s.id === id)) : [])]),
  )
  const unlockedDecor = Array.from(
    new Set(['meadow', ...(Array.isArray(raw?.unlockedDecor) ? raw.unlockedDecor.filter((id) => PET_ROOM_THEMES.some((t) => t.id === id)) : [])]),
  )
  const unlockedAccessories = Array.from(
    new Set(Array.isArray(raw?.unlockedAccessories) ? raw.unlockedAccessories.filter((id) => PET_ACCESSORIES.some((a) => a.id === id)) : []),
  )
  const roomTheme = unlockedDecor.includes(raw?.roomTheme) ? raw.roomTheme : 'meadow'
  const rawAcc = raw?.accessories && typeof raw.accessories === 'object' ? raw.accessories : {}
  const accessories = {}
  for (const [k, v] of Object.entries(rawAcc)) {
    if (PET_SPECIES_CATALOG.some((s) => s.id === k) && unlockedAccessories.includes(v)) accessories[k] = v
  }
  const speciesCfg = getSpeciesConfig(activeSpecies)
  const baseState = {
    petCode: String(raw?.petCode || 'xiaobulong'),
    name: String(raw?.name || raw?.nickname || speciesCfg.name),
    activeSpecies,
    unlockedSpecies,
    speciesExp,
    roomTheme,
    unlockedDecor,
    unlockedAccessories,
    accessories,
    exp: derived.totalExp,
    totalExp: derived.totalExp,
    currentExp: derived.currentExp,
    level: derived.level,
    stage: derived.stage,
    mood: Math.min(100, Math.max(40, Number(raw?.mood ?? 80))),
    lastFedDate: String(raw?.lastFedDate || ''),
    lastPettedDate: String(raw?.lastPettedDate || ''),
    lastInteractAt: String(raw?.lastInteractAt || now.toISOString()),
    unlockedStages,
    inventory: emptyInventory(raw?.inventory),
  }
  baseState.mood = calculateMoodDecay(baseState, now)
  return baseState
}

/** 计算当前档案可新解锁的宠物物种 ID 列表 */
export function getNewlyUnlockedSpecies(pet, profile, streak = 0) {
  const safe = normalizePetState(pet || {})
  const owned = new Set(safe.unlockedSpecies)
  const totalStars = Math.max(Number(profile?.counters?.totalStars) || 0, Number(profile?.stars) || 0)
  const stats = profile?.stats || {}
  const mathRight = Number(stats.math?.right) || 0
  const langRight = (Number(stats.chinese?.right) || 0) + (Number(stats.english?.right) || 0)
  const newly = []
  if (!owned.has('lion') && (totalStars >= 60 || mathRight >= 15)) newly.push('lion')
  if (!owned.has('owl') && (totalStars >= 100 || langRight >= 20)) newly.push('owl')
  if (!owned.has('unicorn') && (streak >= 7 || totalStars >= 180)) newly.push('unicorn')
  return newly
}

/** 发放经验并处理跨级升级与阶段进化（纯函数，保留各物种独立经验） */
export function applyExpGain(state, rawExp, moodDelta = 0, now = new Date(), { subject = null } = {}) {
  const safeState = normalizePetState(state, now)
  const species = getSpeciesConfig(safeState.activeSpecies)
  const moodBonusApplied = safeState.mood >= 80
  let baseGain = Math.max(0, Number(rawExp) || 0)
  if (subject && species.bonusTrack && species.bonusTrack !== 'all') {
    const match =
      (species.bonusTrack === 'math' && (subject === 'math' || subject === 'coding')) ||
      (species.bonusTrack === 'language' && (subject === 'chinese' || subject === 'english' || subject === 'language')) ||
      (species.bonusTrack === 'science' && (subject === 'science' || subject === 'explore' || subject === 'focus'))
    if (match) baseGain = Math.round(baseGain * 1.15)
  }
  const expGained = moodBonusApplied ? Math.round(baseGain * 1.2) : baseGain

  let level = safeState.level
  let currentExp = safeState.currentExp + expGained
  const totalExp = safeState.totalExp + expGained
  const fromLevel = safeState.level
  const fromStage = safeState.stage

  while (currentExp >= getNextLevelExp(level) && level < 999) {
    currentExp -= getNextLevelExp(level)
    level += 1
  }

  const toStage = getStageByLevel(level)
  const rangeUnlocked = Array.from({ length: toStage }, (_, i) => i + 1)
  const unlockedStages = Array.from(new Set([...safeState.unlockedStages, ...rangeUnlocked])).sort((a, b) => a - b)

  const nextState = {
    ...safeState,
    speciesExp: { ...safeState.speciesExp, [safeState.activeSpecies]: totalExp },
    exp: totalExp,
    totalExp,
    currentExp,
    level,
    stage: toStage,
    mood: Math.min(100, Math.max(40, safeState.mood + (Number(moodDelta) || 0))),
    lastInteractAt: now.toISOString(),
    unlockedStages,
  }

  return {
    expGained,
    moodBonusApplied,
    didLevelUp: level > fromLevel,
    fromLevel,
    toLevel: level,
    didEvolve: toStage > fromStage,
    fromStage,
    toStage,
    nextState,
  }
}

/** 生成用于卡片展示的宠物派生视图信息 */
export function buildPetView(rawState, now = new Date()) {
  const st = normalizePetState(rawState, now)
  const species = getSpeciesConfig(st.activeSpecies)
  const cfg = getStageConfig(st.stage, st.activeSpecies)
  const theme = getRoomThemeConfig(st.roomTheme)
  const accessory = getAccessoryConfig(st.accessories?.[st.activeSpecies] || '')
  const needTotal = getNextLevelExp(st.level)
  const progress = Math.min(100, Math.round((st.currentExp / Math.max(1, needTotal)) * 100))
  const nextExp = Math.max(0, needTotal - st.currentExp)
  const totalFood = Object.values(st.inventory).reduce((s, n) => s + (Number(n) || 0), 0)
  return {
    ...st,
    ...cfg,
    speciesId: species.id,
    speciesName: species.name,
    speciesEmoji: species.emoji,
    speciesGradient: species.gradient,
    themeConfig: getSpeciesTheme(st.activeSpecies),
    personality: species.personality,
    bonusLabel: species.bonusLabel,
    quotes: species.quotes,
    roomThemeConfig: theme,
    accessoryConfig: accessory,
    desc: cfg.description,
    needTotal,
    progress,
    nextExp,
    isMax: st.level >= 999,
    moodBonus: st.mood >= 80,
    totalFood,
  }
}
