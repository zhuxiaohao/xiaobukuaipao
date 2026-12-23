// =========================================================================
// 小步龙（XiaoBuLong）成长进化数值引擎（纯函数，无副作用）
// - 5 阶段进化图鉴（Lv.1~5 / 6~15 / 16~30 / 31~50 / 51+）
// - 分段线性递增经验公式 + 一次性跨多级循环
// - 心情惰性衰减（超过 24h 每天 -10，最低保底 40，绝不生病/掉级）
// - 心情 >= 80 触发经验 ×1.2 加成
// - 食物背包定义与兼容旧档案 pet.exp 的无损迁移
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

export const PET_FOOD_DEFS = [
  { code: 'math_fruit', name: '数学小果', emoji: '🍎', exp: 20, mood: 15 },
  { code: 'chinese_leaf', name: '语文嫩叶', emoji: '🌿', exp: 20, mood: 15 },
  { code: 'english_candy', name: '英语糖果', emoji: '🍬', exp: 20, mood: 15 },
]

export const PET_TOUCH_QUOTES = [
  '今天做题太棒啦！',
  '摸摸头，充满能量啦！',
  '我们一起冲刺 100 分吧！',
  '你是我最喜欢的学习伙伴！',
  '每天进步一点点就超厉害！',
]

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

export function getStageConfig(stageId = 1) {
  return PET_STAGE_CONFIGS.find((s) => s.stage === stageId) || PET_STAGE_CONFIGS[0]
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
  const baseMood = Math.min(100, Math.max(40, Number(state?.mood ?? 80)))
  const lastMs = state?.lastInteractAt ? new Date(state.lastInteractAt).getTime() : NaN
  if (!Number.isFinite(lastMs)) return baseMood
  const diffDays = Math.floor((now.getTime() - lastMs) / (1000 * 60 * 60 * 24))
  if (diffDays <= 0) return baseMood
  return Math.max(40, baseMood - diffDays * 10)
}

/** 生成默认/规范化后的宠物状态（无损兼容老版本 { name, exp, mood, lastFedDate }） */
export function normalizePetState(raw = {}, now = new Date()) {
  const totalExp = Math.max(0, Number(raw?.totalExp ?? raw?.exp ?? 0))
  const derived = derivePetFromTotalExp(totalExp)
  const prevUnlocked = Array.isArray(raw?.unlockedStages) ? raw.unlockedStages : []
  const unlockedStages = Array.from(new Set([...derived.unlockedStages, ...prevUnlocked.filter((n) => n >= 1 && n <= 5)])).sort(
    (a, b) => a - b,
  )
  const invRaw = raw?.inventory && typeof raw.inventory === 'object' ? raw.inventory : {}
  const baseState = {
    petCode: String(raw?.petCode || 'xiaobulong'),
    name: String(raw?.name || raw?.nickname || '小步龙'),
    exp: derived.totalExp, // 保持兼容旧字段
    totalExp: derived.totalExp,
    currentExp: derived.currentExp,
    level: derived.level,
    stage: derived.stage,
    mood: Math.min(100, Math.max(40, Number(raw?.mood ?? 80))),
    lastFedDate: String(raw?.lastFedDate || ''),
    lastPettedDate: String(raw?.lastPettedDate || ''),
    lastInteractAt: String(raw?.lastInteractAt || now.toISOString()),
    unlockedStages,
    inventory: {
      math_fruit: Math.max(0, Number(invRaw.math_fruit) || 0),
      chinese_leaf: Math.max(0, Number(invRaw.chinese_leaf) || 0),
      english_candy: Math.max(0, Number(invRaw.english_candy) || 0),
    },
  }
  baseState.mood = calculateMoodDecay(baseState, now)
  return baseState
}

/** 发放经验并处理跨级升级与阶段进化（纯函数） */
export function applyExpGain(state, rawExp, moodDelta = 0, now = new Date()) {
  const safeState = normalizePetState(state, now)
  const moodBonusApplied = safeState.mood >= 80
  const baseGain = Math.max(0, Number(rawExp) || 0)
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
  const cfg = getStageConfig(st.stage)
  const needTotal = getNextLevelExp(st.level)
  const progress = Math.min(100, Math.round((st.currentExp / Math.max(1, needTotal)) * 100))
  const nextExp = Math.max(0, needTotal - st.currentExp)
  const totalFood = st.inventory.math_fruit + st.inventory.chinese_leaf + st.inventory.english_candy
  return {
    ...st,
    ...cfg,
    desc: cfg.description,
    needTotal,
    progress,
    nextExp,
    isMax: st.level >= 999,
    moodBonus: st.mood >= 80,
    totalFood,
  }
}
