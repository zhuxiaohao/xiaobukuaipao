// =========================================================================
// 小学常见英语高频单词图卡分类与三级难度定义（T1）
// 严禁修改前 9 个历史主题 id，确保 profile.dailyExtra.engVocabCounts 兼容
// =========================================================================

export const LEGACY_CATEGORY_IDS = [
  'food',
  'animals',
  'colors',
  'numbers',
  'body',
  'school',
  'family',
  'transport',
  'nature',
]

export const VOCAB_CATEGORIES = [
  { id: 'all', label: '全部', emoji: '🌟' },
  { id: 'food', label: '水果食物', emoji: '🍎' },
  { id: 'animals', label: '动物朋友', emoji: '🐼' },
  { id: 'colors', label: '缤纷颜色', emoji: '🎨' },
  { id: 'numbers', label: '趣味数字', emoji: '🔢' },
  { id: 'body', label: '身体部位', emoji: '👀' },
  { id: 'school', label: '文具校园', emoji: '🎒' },
  { id: 'family', label: '温暖家庭', emoji: '👨‍👩‍👧' },
  { id: 'transport', label: '交通工具', emoji: '🚗' },
  { id: 'nature', label: '自然天气', emoji: '☀️' },
  { id: 'clothes', label: '衣物配饰', emoji: '👕' },
  { id: 'home', label: '居家生活', emoji: '🛋️' },
  { id: 'verbs', label: '日常动作', emoji: '🏃' },
  { id: 'adjectives', label: '形容描述', emoji: '✨' },
  { id: 'time', label: '时间季节', emoji: '📅' },
  { id: 'jobs', label: '职业人物', emoji: '👩‍⚕️' },
  { id: 'places', label: '城市场所', emoji: '🏙️' },
  { id: 'sports', label: '运动爱好', emoji: '⚽' },
  { id: 'feelings', label: '情绪感受', emoji: '😊' },
  { id: 'prepositions', label: '方位常用词', emoji: '🧭' },
  { id: 'festivals', label: '节日与文化', emoji: '🏮' },
]

export const TEXTBOOK_CATEGORY = { id: 'textbook', label: '教材专属', emoji: '📘' }

export const VOCAB_LEVELS = [
  { id: 0, label: '全部难度', short: '全部' },
  { id: 1, label: 'L1 启蒙（1–2年级）', short: 'L1 启蒙' },
  { id: 2, label: 'L2 基础（3–4年级）', short: 'L2 基础' },
  { id: 3, label: 'L3 进阶（5–6年级）', short: 'L3 进阶' },
]
