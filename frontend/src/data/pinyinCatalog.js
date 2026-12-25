// =========================================================================
// 小学汉语拼音教学词库与拼读引擎
// 23 声母 + 24 韵母 + 16 整体认读音节 + 三拼音节白名单 + 高频例字索引 + 易混音训练
// =========================================================================

// ---- 1. 23 个声母（按教学发音部位分组） ----
export const PINYIN_INITIAL_GROUPS = [
  { id: 'labial', label: '唇音', tip: '双唇或唇齿相碰送气发声', items: ['b', 'p', 'm', 'f'] },
  { id: 'alveolar', label: '舌尖音', tip: '舌尖轻抵上齿龈发声', items: ['d', 't', 'n', 'l'] },
  { id: 'velar', label: '舌根音', tip: '舌根抬起抵住或靠近软腭', items: ['g', 'k', 'h'] },
  { id: 'palatal', label: '舌面音', tip: '舌面前部贴近硬腭前部（只与 i、ü 相拼）', items: ['j', 'q', 'x'] },
  { id: 'retroflex', label: '翘舌音', tip: '舌尖向上翘起抵住硬腭前部', items: ['zh', 'ch', 'sh', 'r'] },
  { id: 'dental', label: '平舌音', tip: '舌尖平伸轻抵上齿背', items: ['z', 'c', 's'] },
  { id: 'semivowel', label: '隔音/半元音', tip: 'y、w 作声母起隔音与领音作用', items: ['y', 'w'] },
]

export const PINYIN_INITIALS = PINYIN_INITIAL_GROUPS.flatMap((group) => group.items)

// ---- 2. 24 个韵母（按结构分组） ----
export const PINYIN_FINAL_GROUPS = [
  { id: 'single', label: '单韵母', tip: '只有一个元音，口形保持不变', items: ['a', 'o', 'e', 'i', 'u', 'ü'] },
  { id: 'compound', label: '复韵母', tip: '两个元音连读滑动，加上特殊韵母 er', items: ['ai', 'ei', 'ui', 'ao', 'ou', 'iu', 'ie', 'üe', 'er'] },
  { id: 'front_nasal', label: '前鼻韵母', tip: '以鼻音 -n 收尾，舌尖抵住上齿龈', items: ['an', 'en', 'in', 'un', 'ün'] },
  { id: 'back_nasal', label: '后鼻韵母', tip: '以鼻音 -ng 收尾，舌根后缩抬起', items: ['ang', 'eng', 'ing', 'ong'] },
]

export const PINYIN_FINALS = PINYIN_FINAL_GROUPS.flatMap((group) => group.items)

export const PINYIN_MEDIALS = ['i', 'u', 'ü']

// ---- 3. 16 个整体认读音节 ----
export const WHOLE_SYLLABLES = [
  {
    syllable: 'zhi',
    tip: '翘舌音 zh 后面加 i，不拼读，一口读出“织”的音。',
    tones: [
      { tone: 1, marked: 'zhī', char: '织', word: '织布', emoji: '🎀' },
      { tone: 2, marked: 'zhí', char: '直', word: '笔直', emoji: '📏' },
      { tone: 3, marked: 'zhǐ', char: '纸', word: '白纸', emoji: '📄' },
      { tone: 4, marked: 'zhì', char: '志', word: '志向', emoji: '⭐' },
    ],
  },
  {
    syllable: 'chi',
    tip: '翘舌音 ch 加上 i，直接整体认读“吃”。',
    tones: [
      { tone: 1, marked: 'chī', char: '吃', word: '吃饭', emoji: '🍚' },
      { tone: 2, marked: 'chí', char: '池', word: '池水', emoji: '💧' },
      { tone: 3, marked: 'chǐ', char: '尺', word: '尺子', emoji: '📐' },
      { tone: 4, marked: 'chì', char: '翅', word: '翅膀', emoji: '🕊️' },
    ],
  },
  {
    syllable: 'shi',
    tip: '翘舌音 sh 加上 i，直接整体认读“诗”。',
    tones: [
      { tone: 1, marked: 'shī', char: '诗', word: '古诗', emoji: '📜' },
      { tone: 2, marked: 'shí', char: '十', word: '十个', emoji: '🔟' },
      { tone: 3, marked: 'shǐ', char: '史', word: '历史', emoji: '📚' },
      { tone: 4, marked: 'shì', char: '事', word: '故事', emoji: '📖' },
    ],
  },
  {
    syllable: 'ri',
    tip: '翘舌音 r 加上 i，直接读出“日”，常见于第四声。',
    tones: [
      { tone: 4, marked: 'rì', char: '日', word: '日出', emoji: '🌅' },
      { tone: 4, marked: 'rì', char: '日', word: '日历', emoji: '📅' },
      { tone: 4, marked: 'rì', char: '日', word: '日记', emoji: '📔' },
    ],
  },
  {
    syllable: 'zi',
    tip: '平舌音 z 加上 i，舌尖平伸，直接认读“资”。',
    tones: [
      { tone: 1, marked: 'zī', char: '资', word: '资料', emoji: '📂' },
      { tone: 3, marked: 'zǐ', char: '紫', word: '紫色', emoji: '💜' },
      { tone: 4, marked: 'zì', char: '字', word: '写字', emoji: '✍️' },
    ],
  },
  {
    syllable: 'ci',
    tip: '平舌音 c 加上 i，送气平舌，整体认读。',
    tones: [
      { tone: 1, marked: 'cī', char: '差', word: '参差', emoji: '🌿' },
      { tone: 2, marked: 'cí', char: '词', word: '词语', emoji: '💬' },
      { tone: 3, marked: 'cǐ', char: '此', word: '此时', emoji: '👉' },
      { tone: 4, marked: 'cì', char: '次', word: '一次', emoji: '1️⃣' },
    ],
  },
  {
    syllable: 'si',
    tip: '平舌音 s 加上 i，舌尖轻抵下齿背，整体认读。',
    tones: [
      { tone: 1, marked: 'sī', char: '思', word: '思考', emoji: '💭' },
      { tone: 1, marked: 'sī', char: '丝', word: '丝带', emoji: '🎀' },
      { tone: 4, marked: 'sì', char: '四', word: '四季', emoji: '🌸' },
    ],
  },
  {
    syllable: 'yi',
    tip: '大 y 领着小 i 走，一口读出“衣”的音。',
    tones: [
      { tone: 1, marked: 'yī', char: '衣', word: '衣服', emoji: '👕' },
      { tone: 2, marked: 'yí', char: '姨', word: '阿姨', emoji: '👩' },
      { tone: 3, marked: 'yǐ', char: '已', word: '已经', emoji: '✅' },
      { tone: 4, marked: 'yì', char: '意', word: '主意', emoji: '💡' },
    ],
  },
  {
    syllable: 'wu',
    tip: '大 w 领着小 u 走，直接整体认读“屋”。',
    tones: [
      { tone: 1, marked: 'wū', char: '屋', word: '房屋', emoji: '🏠' },
      { tone: 2, marked: 'wú', char: '无', word: '晴朗无云', emoji: '☀️' },
      { tone: 3, marked: 'wǔ', char: '舞', word: '跳舞', emoji: '💃' },
      { tone: 4, marked: 'wù', char: '物', word: '动物', emoji: '🐾' },
    ],
  },
  {
    syllable: 'yu',
    tip: '小 ü 见到大 y，擦掉眼泪笑嘻嘻，读音还是 ü。',
    tones: [
      { tone: 1, marked: 'yū', char: '淤', word: '淤泥', emoji: '🌊' },
      { tone: 2, marked: 'yú', char: '鱼', word: '小鱼', emoji: '🐟' },
      { tone: 3, marked: 'yǔ', char: '雨', word: '下雨', emoji: '🌧️' },
      { tone: 4, marked: 'yù', char: '玉', word: '玉米', emoji: '🌽' },
    ],
  },
  {
    syllable: 'ye',
    tip: '小 ie 独立成音节时，把 i 换成大 y，变成 ye。',
    tones: [
      { tone: 1, marked: 'yē', char: '椰', word: '椰树', emoji: '🌴' },
      { tone: 2, marked: 'yé', char: '爷', word: '爷爷', emoji: '👴' },
      { tone: 3, marked: 'yě', char: '野', word: '田野', emoji: '🌾' },
      { tone: 4, marked: 'yè', char: '叶', word: '树叶', emoji: '🍃' },
    ],
  },
  {
    syllable: 'yue',
    tip: '大 y 带上 üe，ü 去掉两点写成 yue。',
    tones: [
      { tone: 1, marked: 'yuē', char: '约', word: '约定', emoji: '🤝' },
      { tone: 4, marked: 'yuè', char: '月', word: '月亮', emoji: '🌙' },
      { tone: 4, marked: 'yuè', char: '乐', word: '音乐', emoji: '🎵' },
    ],
  },
  {
    syllable: 'yuan',
    tip: 'üan 前面加上大 y，ü 去掉两点写成 yuan。',
    tones: [
      { tone: 1, marked: 'yuān', char: '渊', word: '深渊', emoji: '🌊' },
      { tone: 2, marked: 'yuán', char: '圆', word: '圆月', emoji: '🌕' },
      { tone: 3, marked: 'yuǎn', char: '远', word: '远方', emoji: '🔭' },
      { tone: 4, marked: 'yuàn', char: '院', word: '院子', emoji: '🏡' },
    ],
  },
  {
    syllable: 'yin',
    tip: '前鼻韵母 in 前面加上大 y，整体认读“音”。',
    tones: [
      { tone: 1, marked: 'yīn', char: '音', word: '声音', emoji: '🔊' },
      { tone: 2, marked: 'yín', char: '银', word: '银河', emoji: '🌌' },
      { tone: 3, marked: 'yǐn', char: '饮', word: '饮水', emoji: '💧' },
      { tone: 4, marked: 'yìn', char: '印', word: '脚印', emoji: '🐾' },
    ],
  },
  {
    syllable: 'yun',
    tip: '前鼻韵母 ün 见到大 y，擦掉两点写成 yun。',
    tones: [
      { tone: 1, marked: 'yūn', char: '晕', word: '光晕', emoji: '💫' },
      { tone: 2, marked: 'yún', char: '云', word: '白云', emoji: '☁️' },
      { tone: 3, marked: 'yǔn', char: '允', word: '允许', emoji: '👍' },
      { tone: 4, marked: 'yùn', char: '运', word: '运动', emoji: '⚽' },
    ],
  },
  {
    syllable: 'ying',
    tip: '后鼻韵母 ing 前面加上大 y，整体认读“英”。',
    tones: [
      { tone: 1, marked: 'yīng', char: '樱', word: '樱花', emoji: '🌸' },
      { tone: 2, marked: 'yíng', char: '迎', word: '欢迎', emoji: '👋' },
      { tone: 3, marked: 'yǐng', char: '影', word: '影子', emoji: '👤' },
      { tone: 4, marked: 'yìng', char: '硬', word: '坚硬', emoji: '💎' },
    ],
  },
]

// ---- 4. 三拼音节合法白名单（60+ 组，覆盖 i / u / ü 介母） ----
export const MEDIAL_COMBOS = [
  // i 介母
  { initial: 'b', medial: 'i', final: 'ao', syllable: 'biao', char: '表', word: '手表', emoji: '⌚' },
  { initial: 'b', medial: 'i', final: 'an', syllable: 'bian', char: '边', word: '海边', emoji: '🌊' },
  { initial: 'p', medial: 'i', final: 'ao', syllable: 'piao', char: '票', word: '车票', emoji: '🎫' },
  { initial: 'p', medial: 'i', final: 'an', syllable: 'pian', char: '片', word: '照片', emoji: '📷' },
  { initial: 'm', medial: 'i', final: 'ao', syllable: 'miao', char: '苗', word: '禾苗', emoji: '🌱' },
  { initial: 'm', medial: 'i', final: 'an', syllable: 'mian', char: '面', word: '面包', emoji: '🍞' },
  { initial: 'd', medial: 'i', final: 'ao', syllable: 'diao', char: '钓', word: '钓鱼', emoji: '🎣' },
  { initial: 'd', medial: 'i', final: 'an', syllable: 'dian', char: '电', word: '闪电', emoji: '⚡' },
  { initial: 't', medial: 'i', final: 'ao', syllable: 'tiao', char: '跳', word: '跳高', emoji: '🏃' },
  { initial: 't', medial: 'i', final: 'an', syllable: 'tian', char: '天', word: '蓝天', emoji: '🌤️' },
  { initial: 'n', medial: 'i', final: 'ao', syllable: 'niao', char: '鸟', word: '小鸟', emoji: '🐦' },
  { initial: 'n', medial: 'i', final: 'an', syllable: 'nian', char: '年', word: '新年', emoji: '🎉' },
  { initial: 'n', medial: 'i', final: 'ang', syllable: 'niang', char: '娘', word: '姑娘', emoji: '👧' },
  { initial: 'l', medial: 'i', final: 'a', syllable: 'lia', char: '俩', word: '咱俩', emoji: '👯' },
  { initial: 'l', medial: 'i', final: 'ao', syllable: 'liao', char: '聊', word: '聊天', emoji: '💬' },
  { initial: 'l', medial: 'i', final: 'an', syllable: 'lian', char: '莲', word: '莲花', emoji: '🌺' },
  { initial: 'l', medial: 'i', final: 'ang', syllable: 'liang', char: '亮', word: '月亮', emoji: '🌙' },
  { initial: 'j', medial: 'i', final: 'a', syllable: 'jia', char: '家', word: '回家', emoji: '🏠' },
  { initial: 'j', medial: 'i', final: 'ao', syllable: 'jiao', char: '脚', word: '脚步', emoji: '👣' },
  { initial: 'j', medial: 'i', final: 'an', syllable: 'jian', char: '剑', word: '宝剑', emoji: '⚔️' },
  { initial: 'j', medial: 'i', final: 'ang', syllable: 'jiang', char: '江', word: '江河', emoji: '🌊' },
  { initial: 'j', medial: 'i', final: 'ong', syllable: 'jiong', char: '炯', word: '炯炯有神', emoji: '👀' },
  { initial: 'q', medial: 'i', final: 'a', syllable: 'qia', char: '卡', word: '发卡', emoji: '🎀' },
  { initial: 'q', medial: 'i', final: 'ao', syllable: 'qiao', char: '巧', word: '巧克力', emoji: '🍫' },
  { initial: 'q', medial: 'i', final: 'an', syllable: 'qian', char: '铅', word: '铅笔', emoji: '✏️' },
  { initial: 'q', medial: 'i', final: 'ang', syllable: 'qiang', char: '墙', word: '城墙', emoji: '🏰' },
  { initial: 'q', medial: 'i', final: 'ong', syllable: 'qiong', char: '穷', word: '无穷', emoji: '♾️' },
  { initial: 'x', medial: 'i', final: 'a', syllable: 'xia', char: '夏', word: '夏天', emoji: '☀️' },
  { initial: 'x', medial: 'i', final: 'ao', syllable: 'xiao', char: '笑', word: '微笑', emoji: '😊' },
  { initial: 'x', medial: 'i', final: 'an', syllable: 'xian', char: '仙', word: '水仙花', emoji: '🌼' },
  { initial: 'x', medial: 'i', final: 'ang', syllable: 'xiang', char: '象', word: '大象', emoji: '🐘' },
  { initial: 'x', medial: 'i', final: 'ong', syllable: 'xiong', char: '熊', word: '熊猫', emoji: '🐼' },
  // u 介母
  { initial: 'd', medial: 'u', final: 'o', syllable: 'duo', char: '朵', word: '花朵', emoji: '🌸' },
  { initial: 'd', medial: 'u', final: 'an', syllable: 'duan', char: '短', word: '长短', emoji: '📏' },
  { initial: 't', medial: 'u', final: 'o', syllable: 'tuo', char: '驼', word: '骆驼', emoji: '🐪' },
  { initial: 't', medial: 'u', final: 'an', syllable: 'tuan', char: '团', word: '团圆', emoji: '🌕' },
  { initial: 'n', medial: 'u', final: 'o', syllable: 'nuo', char: '诺', word: '承诺', emoji: '🤝' },
  { initial: 'n', medial: 'u', final: 'an', syllable: 'nuan', char: '暖', word: '温暖', emoji: '☀️' },
  { initial: 'l', medial: 'u', final: 'o', syllable: 'luo', char: '落', word: '落叶', emoji: '🍂' },
  { initial: 'l', medial: 'u', final: 'an', syllable: 'luan', char: '卵', word: '产卵', emoji: '🐣' },
  { initial: 'g', medial: 'u', final: 'a', syllable: 'gua', char: '瓜', word: '西瓜', emoji: '🍉' },
  { initial: 'g', medial: 'u', final: 'o', syllable: 'guo', char: '果', word: '水果', emoji: '🍎' },
  { initial: 'g', medial: 'u', final: 'ai', syllable: 'guai', char: '乖', word: '乖巧', emoji: '🐱' },
  { initial: 'g', medial: 'u', final: 'an', syllable: 'guan', char: '关', word: '关心', emoji: '❤️' },
  { initial: 'g', medial: 'u', final: 'ang', syllable: 'guang', char: '光', word: '阳光', emoji: '🌟' },
  { initial: 'k', medial: 'u', final: 'a', syllable: 'kua', char: '夸', word: '夸奖', emoji: '👍' },
  { initial: 'k', medial: 'u', final: 'o', syllable: 'kuo', char: '阔', word: '辽阔', emoji: '🏞️' },
  { initial: 'k', medial: 'u', final: 'ai', syllable: 'kuai', char: '快', word: '快乐', emoji: '😄' },
  { initial: 'k', medial: 'u', final: 'an', syllable: 'kuan', char: '宽', word: '宽广', emoji: '🛣️' },
  { initial: 'k', medial: 'u', final: 'ang', syllable: 'kuang', char: '框', word: '画框', emoji: '🖼️' },
  { initial: 'h', medial: 'u', final: 'a', syllable: 'hua', char: '花', word: '鲜花', emoji: '🌷' },
  { initial: 'h', medial: 'u', final: 'o', syllable: 'huo', char: '火', word: '火苗', emoji: '🔥' },
  { initial: 'h', medial: 'u', final: 'ai', syllable: 'huai', char: '怀', word: '怀抱', emoji: '💞' },
  { initial: 'h', medial: 'u', final: 'an', syllable: 'huan', char: '欢', word: '欢呼', emoji: '🎉' },
  { initial: 'h', medial: 'u', final: 'ang', syllable: 'huang', char: '黄', word: '黄色', emoji: '💛' },
  { initial: 'zh', medial: 'u', final: 'a', syllable: 'zhua', char: '抓', word: '抓紧', emoji: '✊' },
  { initial: 'zh', medial: 'u', final: 'o', syllable: 'zhuo', char: '桌', word: '桌子', emoji: '📘' },
  { initial: 'zh', medial: 'u', final: 'an', syllable: 'zhuan', char: '转', word: '旋转', emoji: '🌀' },
  { initial: 'zh', medial: 'u', final: 'ang', syllable: 'zhuang', char: '装', word: '服装', emoji: '👗' },
  { initial: 'ch', medial: 'u', final: 'o', syllable: 'chuo', char: '戳', word: '邮戳', emoji: '✉️' },
  { initial: 'ch', medial: 'u', final: 'an', syllable: 'chuan', char: '船', word: '轮船', emoji: '🚢' },
  { initial: 'ch', medial: 'u', final: 'ang', syllable: 'chuang', char: '窗', word: '窗户', emoji: '🏡' },
  { initial: 'sh', medial: 'u', final: 'a', syllable: 'shua', char: '刷', word: '刷牙', emoji: '✨' },
  { initial: 'sh', medial: 'u', final: 'o', syllable: 'shuo', char: '说', word: '说话', emoji: '💬' },
  { initial: 'sh', medial: 'u', final: 'ai', syllable: 'shuai', char: '摔', word: '摔倒', emoji: '💦' },
  { initial: 'sh', medial: 'u', final: 'an', syllable: 'shuan', char: '拴', word: '拴住', emoji: '🔗' },
  { initial: 'sh', medial: 'u', final: 'ang', syllable: 'shuang', char: '双', word: '一双', emoji: '👟' },
  { initial: 'r', medial: 'u', final: 'o', syllable: 'ruo', char: '弱', word: '微弱', emoji: '🕯️' },
  { initial: 'r', medial: 'u', final: 'an', syllable: 'ruan', char: '软', word: '柔软', emoji: '☁️' },
  { initial: 'z', medial: 'u', final: 'o', syllable: 'zuo', char: '做', word: '做作业', emoji: '📝' },
  { initial: 'z', medial: 'u', final: 'an', syllable: 'zuan', char: '钻', word: '钻石', emoji: '💎' },
  { initial: 'c', medial: 'u', final: 'o', syllable: 'cuo', char: '错', word: '改错', emoji: '✏️' },
  { initial: 'c', medial: 'u', final: 'an', syllable: 'cuan', char: '蹿', word: '蹿跳', emoji: '🐇' },
  { initial: 's', medial: 'u', final: 'o', syllable: 'suo', char: '锁', word: '门锁', emoji: '🔒' },
  { initial: 's', medial: 'u', final: 'an', syllable: 'suan', char: '酸', word: '酸甜', emoji: '🍋' },
  // ü 介母（j / q / x 后 ü 去两点）
  { initial: 'j', medial: 'ü', final: 'an', syllable: 'juan', char: '捐', word: '捐书', emoji: '📚' },
  { initial: 'q', medial: 'ü', final: 'an', syllable: 'quan', char: '圈', word: '圆圈', emoji: '⭕' },
  { initial: 'x', medial: 'ü', final: 'an', syllable: 'xuan', char: '选', word: '选择', emoji: '✅' },
]

// ---- 5. 高频汉字例字与配词索引（>= 240 个，覆盖四声调与高频音节） ----
export const SYLLABLE_EXAMPLES = [
  // 零声母与单韵母/复韵母/鼻韵母
  { syllable: 'ā', char: '啊', word: '啊哈', emoji: '😮' },
  { syllable: 'á', char: '啊', word: '啊？真的', emoji: '❓' },
  { syllable: 'ǎ', char: '啊', word: '啊，太好了', emoji: '😄' },
  { syllable: 'à', char: '啊', word: '啊！真美', emoji: '🌟' },
  { syllable: 'ō', char: '喔', word: '喔，原来', emoji: '💡' },
  { syllable: 'é', char: '鹅', word: '白鹅', emoji: '🦢' },
  { syllable: 'è', char: '饿', word: '饥饿', emoji: '🍚' },
  { syllable: 'ēr', char: '儿', word: '儿童节', emoji: '🎈' },
  { syllable: 'ér', char: '儿', word: '儿童', emoji: '👶' },
  { syllable: 'ěr', char: '耳', word: '耳朵', emoji: '👂' },
  { syllable: 'èr', char: '二', word: '二月', emoji: '2️⃣' },
  { syllable: 'āi', char: '哎', word: '哎呀', emoji: '😮' },
  { syllable: 'ái', char: '挨', word: '挨着', emoji: '🤝' },
  { syllable: 'ǎi', char: '矮', word: '高矮', emoji: '📏' },
  { syllable: 'ài', char: '爱', word: '爱心', emoji: '❤️' },
  { syllable: 'āo', char: '凹', word: '凹凸', emoji: '⛰️' },
  { syllable: 'áo', char: '熬', word: '熬夜', emoji: '🌙' },
  { syllable: 'ǎo', char: '袄', word: '棉袄', emoji: '❄️' },
  { syllable: 'ào', char: '奥', word: '奥秘', emoji: '🔭' },
  { syllable: 'ōu', char: '欧', word: '欧洲', emoji: '🌍' },
  { syllable: 'ǒu', char: '藕', word: '莲藕', emoji: '🌱' },
  { syllable: 'ān', char: '安', word: '安全', emoji: '🛡️' },
  { syllable: 'ǎn', char: '俺', word: '俺们', emoji: '🙋' },
  { syllable: 'àn', char: '岸', word: '河岸', emoji: '🌊' },
  { syllable: 'ēn', char: '恩', word: '感恩', emoji: '🙏' },
  { syllable: 'áng', char: '昂', word: '昂首', emoji: '🐎' },
  // b
  { syllable: 'bā', char: '八', word: '八月', emoji: '8️⃣' },
  { syllable: 'bá', char: '拔', word: '拔河', emoji: '🏆' },
  { syllable: 'bǎ', char: '把', word: '一把伞', emoji: '☂️' },
  { syllable: 'bà', char: '爸', word: '爸爸', emoji: '👨' },
  { syllable: 'bō', char: '波', word: '波浪', emoji: '🌊' },
  { syllable: 'bó', char: '伯', word: '伯伯', emoji: '👴' },
  { syllable: 'bǒ', char: '跛', word: '跛脚', emoji: '🐾' },
  { syllable: 'bò', char: '薄', word: '薄荷', emoji: '🌿' },
  { syllable: 'bī', char: '逼', word: '逼近', emoji: '🏃' },
  { syllable: 'bí', char: '鼻', word: '鼻子', emoji: '👃' },
  { syllable: 'bǐ', char: '笔', word: '铅笔', emoji: '✏️' },
  { syllable: 'bì', char: '闭', word: '闭眼', emoji: '😌' },
  { syllable: 'bū', char: '哺', word: '哺乳', emoji: '🍼' },
  { syllable: 'bǔ', char: '补', word: '补习', emoji: '📖' },
  { syllable: 'bù', char: '布', word: '花布', emoji: '🎀' },
  { syllable: 'bāi', char: '掰', word: '掰开', emoji: '👐' },
  { syllable: 'bái', char: '白', word: '白云', emoji: '☁️' },
  { syllable: 'bǎi', char: '百', word: '一百', emoji: '💯' },
  { syllable: 'bài', char: '拜', word: '拜年', emoji: '🎉' },
  { syllable: 'bēi', char: '杯', word: '水杯', emoji: '🍵' },
  { syllable: 'běi', char: '北', word: '北方', emoji: '❄️' },
  { syllable: 'bèi', char: '背', word: '背包', emoji: '🎒' },
  { syllable: 'bāo', char: '包', word: '书包', emoji: '🎒' },
  { syllable: 'báo', char: '雹', word: '冰雹', emoji: '🌨️' },
  { syllable: 'bǎo', char: '宝', word: '宝贝', emoji: '💎' },
  { syllable: 'bào', char: '报', word: '报纸', emoji: '📰' },
  { syllable: 'bān', char: '班', word: '班级', emoji: '🏫' },
  { syllable: 'bǎn', char: '板', word: '黑板', emoji: '📋' },
  { syllable: 'bàn', char: '半', word: '一半', emoji: '🌗' },
  { syllable: 'bāng', char: '帮', word: '帮忙', emoji: '🤝' },
  { syllable: 'bǎng', char: '榜', word: '榜样', emoji: '🌟' },
  { syllable: 'bàng', char: '棒', word: '真棒', emoji: '👍' },
  { syllable: 'bīng', char: '冰', word: '冰雪', emoji: '❄️' },
  { syllable: 'bǐng', char: '饼', word: '月饼', emoji: '🌕' },
  { syllable: 'bìng', char: '病', word: '生病', emoji: '💊' },
  // p
  { syllable: 'pā', char: '趴', word: '趴下', emoji: '🐶' },
  { syllable: 'pá', char: '爬', word: '爬山', emoji: '⛰️' },
  { syllable: 'pà', char: '怕', word: '害怕', emoji: '😨' },
  { syllable: 'pō', char: '坡', word: '山坡', emoji: '🏞️' },
  { syllable: 'pó', char: '婆', word: '外婆', emoji: '👵' },
  { syllable: 'pò', char: '破', word: '打破', emoji: '💥' },
  { syllable: 'pī', char: '披', word: '披风', emoji: '🌟' },
  { syllable: 'pí', char: '皮', word: '果皮', emoji: '🍊' },
  { syllable: 'pǐ', char: '匹', word: '一匹马', emoji: '🐴' },
  { syllable: 'pū', char: '扑', word: '扑通', emoji: '💦' },
  { syllable: 'pú', char: '葡', word: '葡萄', emoji: '🍇' },
  { syllable: 'pǔ', char: '普', word: '普通话', emoji: '🗣️' },
  { syllable: 'pù', char: '瀑', word: '瀑布', emoji: '🌊' },
  { syllable: 'pāo', char: '抛', word: '抛球', emoji: '⚽' },
  { syllable: 'páo', char: '刨', word: '刨土', emoji: '🌱' },
  { syllable: 'pǎo', char: '跑', word: '跑步', emoji: '🏃' },
  { syllable: 'pào', char: '泡', word: '泡泡', emoji: '💧' },
  { syllable: 'pēng', char: '烹', word: '烹饪', emoji: '🍳' },
  { syllable: 'péng', char: '朋', word: '朋友', emoji: '🤝' },
  { syllable: 'pěng', char: '捧', word: '捧着', emoji: '👐' },
  { syllable: 'pèng', char: '碰', word: '碰面', emoji: '👋' },
  // m
  { syllable: 'mā', char: '妈', word: '妈妈', emoji: '👩' },
  { syllable: 'má', char: '麻', word: '芝麻', emoji: '🌱' },
  { syllable: 'mǎ', char: '马', word: '小马', emoji: '🐴' },
  { syllable: 'mà', char: '骂', word: '责骂', emoji: '💢' },
  { syllable: 'mō', char: '摸', word: '抚摸', emoji: '🐾' },
  { syllable: 'mó', char: '蘑', word: '蘑菇', emoji: '🍄' },
  { syllable: 'mǒ', char: '抹', word: '涂抹', emoji: '🎨' },
  { syllable: 'mò', char: '墨', word: '墨水', emoji: '🖋️' },
  { syllable: 'mī', char: '眯', word: '眯眼', emoji: '😊' },
  { syllable: 'mí', char: '迷', word: '迷路', emoji: '🗺️' },
  { syllable: 'mǐ', char: '米', word: '大米', emoji: '🍚' },
  { syllable: 'mì', char: '蜜', word: '蜜蜂', emoji: '🐝' },
  { syllable: 'mǔ', char: '母', word: '母亲', emoji: '👩' },
  { syllable: 'mù', char: '木', word: '树木', emoji: '🌳' },
  { syllable: 'māo', char: '猫', word: '小猫', emoji: '🐱' },
  { syllable: 'máo', char: '毛', word: '羽毛', emoji: '🐦' },
  { syllable: 'mǎo', char: '卯', word: '卯时', emoji: '🌅' },
  { syllable: 'mào', char: '帽', word: '帽子', emoji: '👒' },
  { syllable: 'mén', char: '门', word: '大门', emoji: '🚪' },
  { syllable: 'mèi', char: '妹', word: '妹妹', emoji: '👧' },
  { syllable: 'měi', char: '美', word: '美丽', emoji: '🌸' },
  { syllable: 'míng', char: '明', word: '明天', emoji: '☀️' },
  // f
  { syllable: 'fā', char: '发', word: '发现', emoji: '🔍' },
  { syllable: 'fá', char: '伐', word: '竹伐', emoji: '🎋' },
  { syllable: 'fǎ', char: '法', word: '办法', emoji: '💡' },
  { syllable: 'fà', char: '发', word: '头发', emoji: '👧' },
  { syllable: 'fó', char: '佛', word: '大佛', emoji: '🏛️' },
  { syllable: 'fū', char: '夫', word: '农夫', emoji: '🌾' },
  { syllable: 'fú', char: '福', word: '幸福', emoji: '🎊' },
  { syllable: 'fǔ', char: '斧', word: '斧头', emoji: '🔨' },
  { syllable: 'fù', char: '父', word: '父母', emoji: '👪' },
  { syllable: 'fēi', char: '飞', word: '飞翔', emoji: '✈️' },
  { syllable: 'féi', char: '肥', word: '肥皂', emoji: '💧' },
  { syllable: 'fěi', char: '翡', word: '翡翠', emoji: '💎' },
  { syllable: 'fèi', char: '肺', word: '肺活量', emoji: '💨' },
  { syllable: 'fēng', char: '风', word: '春风', emoji: '🌬️' },
  { syllable: 'féng', char: '缝', word: '缝补', emoji: '👕' },
  { syllable: 'fěng', char: '讽', word: '讽刺', emoji: '💬' },
  { syllable: 'fèng', char: '凤', word: '凤凰', emoji: '🐦' },
  // d
  { syllable: 'dā', char: '搭', word: '搭积木', emoji: '🏰' },
  { syllable: 'dá', char: '答', word: '回答', emoji: '✋' },
  { syllable: 'dǎ', char: '打', word: '打球', emoji: '🏀' },
  { syllable: 'dà', char: '大', word: '大树', emoji: '🌳' },
  { syllable: 'dé', char: '德', word: '品德', emoji: '⭐' },
  { syllable: 'dī', char: '低', word: '低头', emoji: '🙇' },
  { syllable: 'dí', char: '笛', word: '笛子', emoji: '🎵' },
  { syllable: 'dǐ', char: '底', word: '海底', emoji: '🐠' },
  { syllable: 'dì', char: '地', word: '地球', emoji: '🌍' },
  { syllable: 'dū', char: '都', word: '首都', emoji: '🏛️' },
  { syllable: 'dú', char: '读', word: '读书', emoji: '📖' },
  { syllable: 'dǔ', char: '堵', word: '堵车', emoji: '🚗' },
  { syllable: 'dù', char: '肚', word: '肚子', emoji: '🐻' },
  { syllable: 'diū', char: '丢', word: '丢手绢', emoji: '🎀' },
  { syllable: 'duō', char: '多', word: '多少', emoji: '✨' },
  { syllable: 'duǒ', char: '朵', word: '花朵', emoji: '🌸' },
  { syllable: 'dōng', char: '东', word: '东西', emoji: '➡️' },
  { syllable: 'dǒng', char: '懂', word: '懂得', emoji: '💡' },
  { syllable: 'dòng', char: '动', word: '动物', emoji: '🐼' },
  // t
  { syllable: 'tā', char: '他', word: '他们', emoji: '👦' },
  { syllable: 'tǎ', char: '塔', word: '宝塔', emoji: '🗼' },
  { syllable: 'tà', char: '踏', word: '踏青', emoji: '🌿' },
  { syllable: 'tī', char: '梯', word: '楼梯', emoji: '🏢' },
  { syllable: 'tí', char: '提', word: '提问', emoji: '🙋' },
  { syllable: 'tǐ', char: '体', word: '体育', emoji: '⚽' },
  { syllable: 'tì', char: '替', word: '代替', emoji: '🔄' },
  { syllable: 'tū', char: '突', word: '突然', emoji: '⚡' },
  { syllable: 'tú', char: '图', word: '图画', emoji: '🖼️' },
  { syllable: 'tǔ', char: '土', word: '泥土', emoji: '🌱' },
  { syllable: 'tù', char: '兔', word: '兔子', emoji: '🐰' },
  { syllable: 'tiān', char: '天', word: '天空', emoji: '🌤️' },
  { syllable: 'tián', char: '田', word: '田野', emoji: '🌾' },
  { syllable: 'tiǎn', char: '舔', word: '舔一舔', emoji: '🍦' },
  { syllable: 'tiào', char: '跳', word: '跳绳', emoji: '🏃' },
  { syllable: 'tóng', char: '童', word: '童年', emoji: '🎈' },
  // n
  { syllable: 'ná', char: '拿', word: '拿手', emoji: '✋' },
  { syllable: 'nǎ', char: '哪', word: '哪里', emoji: '❓' },
  { syllable: 'nà', char: '那', word: '那里', emoji: '👉' },
  { syllable: 'nán', char: '南', word: '南方', emoji: '🌴' },
  { syllable: 'nǎo', char: '脑', word: '电脑', emoji: '💻' },
  { syllable: 'ní', char: '泥', word: '泥巴', emoji: '🌱' },
  { syllable: 'nǐ', char: '你', word: '你好', emoji: '👋' },
  { syllable: 'niǎo', char: '鸟', word: '小鸟', emoji: '🐦' },
  { syllable: 'niú', char: '牛', word: '水牛', emoji: '🐮' },
  { syllable: 'nǚ', char: '女', word: '女孩', emoji: '👧' },
  { syllable: 'nüè', char: '虐', word: '肆虐', emoji: '🌪️' },
  { syllable: 'nuǎn', char: '暖', word: '温暖', emoji: '☀️' },
  { syllable: 'nóng', char: '农', word: '农民', emoji: '🌾' },
  // l
  { syllable: 'lā', char: '拉', word: '拉手', emoji: '🤝' },
  { syllable: 'lǎ', char: '喇', word: '喇叭', emoji: '📣' },
  { syllable: 'là', char: '辣', word: '辣椒', emoji: '🌶️' },
  { syllable: 'lè', char: '乐', word: '快乐', emoji: '😄' },
  { syllable: 'lí', char: '梨', word: '梨子', emoji: '🍐' },
  { syllable: 'lǐ', char: '李', word: '行李', emoji: '💼' },
  { syllable: 'lì', char: '力', word: '力气', emoji: '💪' },
  { syllable: 'lū', char: '撸', word: '撸猫', emoji: '🐱' },
  { syllable: 'lú', char: '炉', word: '火炉', emoji: '🔥' },
  { syllable: 'lǔ', char: '鲁', word: '鲁迅', emoji: '📚' },
  { syllable: 'lù', char: '路', word: '马路', emoji: '🛣️' },
  { syllable: 'lǘ', char: '驴', word: '小毛驴', emoji: '🐴' },
  { syllable: 'lǚ', char: '旅', word: '旅游', emoji: '🎒' },
  { syllable: 'lǜ', char: '绿', word: '绿色', emoji: '🌿' },
  { syllable: 'lüè', char: '略', word: '省略', emoji: '✂️' },
  { syllable: 'lái', char: '来', word: '回来', emoji: '🏃' },
  { syllable: 'lǎo', char: '老', word: '老师', emoji: '🏫' },
  { syllable: 'liǎng', char: '两', word: '两个', emoji: '2️⃣' },
  { syllable: 'lóng', char: '龙', word: '恐龙', emoji: '🐉' },
  // g
  { syllable: 'gā', char: '嘎', word: '嘎嘎叫', emoji: '🐥' },
  { syllable: 'gē', char: '歌', word: '唱歌', emoji: '🎤' },
  { syllable: 'gé', char: '格', word: '格子', emoji: '📋' },
  { syllable: 'gě', char: '葛', word: '诸葛亮', emoji: '📜' },
  { syllable: 'gè', char: '个', word: '个子', emoji: '👦' },
  { syllable: 'gū', char: '姑', word: '姑娘', emoji: '👧' },
  { syllable: 'gǔ', char: '鼓', word: '打鼓', emoji: '🥁' },
  { syllable: 'gù', char: '故', word: '故事', emoji: '📖' },
  { syllable: 'guā', char: '瓜', word: '西瓜', emoji: '🍉' },
  { syllable: 'guà', char: '挂', word: '挂画', emoji: '🖼️' },
  { syllable: 'guó', char: '国', word: '国家', emoji: '🇨🇳' },
  { syllable: 'guǒ', char: '果', word: '苹果', emoji: '🍎' },
  { syllable: 'guì', char: '桂', word: '桂花', emoji: '🌼' },
  { syllable: 'gāo', char: '高', word: '高山', emoji: '⛰️' },
  { syllable: 'gǒu', char: '狗', word: '小狗', emoji: '🐶' },
  { syllable: 'guāng', char: '光', word: '阳光', emoji: '☀️' },
  // k
  { syllable: 'kā', char: '咖', word: '咖啡', emoji: '☕' },
  { syllable: 'kǎ', char: '卡', word: '卡片', emoji: '💳' },
  { syllable: 'kē', char: '棵', word: '一棵树', emoji: '🌲' },
  { syllable: 'ké', char: '壳', word: '贝壳', emoji: '🐚' },
  { syllable: 'kě', char: '渴', word: '口渴', emoji: '💧' },
  { syllable: 'kè', char: '课', word: '上课', emoji: '🏫' },
  { syllable: 'kū', char: '哭', word: '哭泣', emoji: '😢' },
  { syllable: 'kǔ', char: '苦', word: '辛苦', emoji: '💪' },
  { syllable: 'kù', char: '裤', word: '裤子', emoji: '👖' },
  { syllable: 'kuài', char: '快', word: '快乐', emoji: '🎉' },
  { syllable: 'kuān', char: '宽', word: '宽阔', emoji: '🌊' },
  { syllable: 'kàn', char: '看', word: '看书', emoji: '📖' },
  // h
  { syllable: 'hā', char: '哈', word: '哈哈笑', emoji: '😄' },
  { syllable: 'hē', char: '喝', word: '喝水', emoji: '🍵' },
  { syllable: 'hé', char: '河', word: '小河', emoji: '🌊' },
  { syllable: 'hè', char: '贺', word: '祝贺', emoji: '🎊' },
  { syllable: 'hū', char: '呼', word: '欢呼', emoji: '🎉' },
  { syllable: 'hú', char: '湖', word: '湖水', emoji: '🏞️' },
  { syllable: 'hǔ', char: '虎', word: '老虎', emoji: '🐯' },
  { syllable: 'hù', char: '护', word: '保护', emoji: '🛡️' },
  { syllable: 'huā', char: '花', word: '花朵', emoji: '🌸' },
  { syllable: 'huá', char: '滑', word: '滑梯', emoji: '🎢' },
  { syllable: 'huà', char: '画', word: '画画', emoji: '🎨' },
  { syllable: 'huǒ', char: '火', word: '火车', emoji: '🚂' },
  { syllable: 'hǎi', char: '海', word: '大海', emoji: '🌊' },
  { syllable: 'hóng', char: '红', word: '红旗', emoji: '🚩' },
  // j
  { syllable: 'jī', char: '鸡', word: '小鸡', emoji: '🐥' },
  { syllable: 'jí', char: '急', word: '着急', emoji: '😰' },
  { syllable: 'jǐ', char: '几', word: '几个', emoji: '🔢' },
  { syllable: 'jì', char: '记', word: '记住', emoji: '📝' },
  { syllable: 'jū', char: '居', word: '邻居', emoji: '🏡' },
  { syllable: 'jú', char: '菊', word: '菊花', emoji: '🌼' },
  { syllable: 'jǔ', char: '举', word: '举手', emoji: '🙋' },
  { syllable: 'jù', char: '句', word: '句子', emoji: '💬' },
  { syllable: 'jiā', char: '家', word: '大家', emoji: '🏠' },
  { syllable: 'jiǎ', char: '甲', word: '指甲', emoji: '💅' },
  { syllable: 'jià', char: '假', word: '放假', emoji: '🎈' },
  { syllable: 'jiǔ', char: '九', word: '九月', emoji: '9️⃣' },
  { syllable: 'jīn', char: '金', word: '金鱼', emoji: '🐠' },
  { syllable: 'jīng', char: '京', word: '北京', emoji: '🇨🇳' },
  { syllable: 'jué', char: '觉', word: '觉得', emoji: '💭' },
  { syllable: 'jūn', char: '军', word: '军人', emoji: '⭐' },
  // q
  { syllable: 'qī', char: '七', word: '七天', emoji: '7️⃣' },
  { syllable: 'qí', char: '棋', word: '下棋', emoji: '🎲' },
  { syllable: 'qǐ', char: '起', word: '起床', emoji: '⏰' },
  { syllable: 'qì', char: '气', word: '气球', emoji: '🎈' },
  { syllable: 'qū', char: '区', word: '社区', emoji: '🏘️' },
  { syllable: 'qú', char: '渠', word: '水渠', emoji: '💧' },
  { syllable: 'qǔ', char: '取', word: '取水', emoji: '💧' },
  { syllable: 'qù', char: '去', word: '去上学', emoji: '🏫' },
  { syllable: 'qiū', char: '秋', word: '秋天', emoji: '🍁' },
  { syllable: 'qiú', char: '球', word: '足球', emoji: '⚽' },
  { syllable: 'qián', char: '前', word: '前面', emoji: '⬆️' },
  { syllable: 'qīng', char: '青', word: '青草', emoji: '🌿' },
  { syllable: 'qíng', char: '晴', word: '晴天', emoji: '☀️' },
  { syllable: 'què', char: '雀', word: '孔雀', emoji: '🐦' },
  { syllable: 'qún', char: '裙', word: '裙子', emoji: '👗' },
  // x
  { syllable: 'xī', char: '西', word: '西瓜', emoji: '🍉' },
  { syllable: 'xí', char: '习', word: '学习', emoji: '📚' },
  { syllable: 'xǐ', char: '洗', word: '洗手', emoji: '💧' },
  { syllable: 'xì', char: '戏', word: '游戏', emoji: '🎮' },
  { syllable: 'xū', char: '须', word: '胡须', emoji: '👨' },
  { syllable: 'xú', char: '徐', word: '徐徐', emoji: '🌬️' },
  { syllable: 'xǔ', char: '许', word: '许多', emoji: '✨' },
  { syllable: 'xù', char: '续', word: '继续', emoji: '▶️' },
  { syllable: 'xià', char: '下', word: '下雨', emoji: '🌧️' },
  { syllable: 'xiǎo', char: '小', word: '小鸟', emoji: '🐤' },
  { syllable: 'xiào', char: '校', word: '学校', emoji: '🏫' },
  { syllable: 'xiě', char: '写', word: '写字', emoji: '✍️' },
  { syllable: 'xuě', char: '雪', word: '雪花', emoji: '❄️' },
  { syllable: 'xīn', char: '心', word: '开心', emoji: '❤️' },
  { syllable: 'xīng', char: '星', word: '星星', emoji: '⭐' },
  { syllable: 'xióng', char: '熊', word: '熊猫', emoji: '🐼' },
  // zh / ch / sh / r
  { syllable: 'zhā', char: '扎', word: '扎辫子', emoji: '👧' },
  { syllable: 'zhá', char: '炸', word: '油炸', emoji: '🍗' },
  { syllable: 'zhǎ', char: '眨', word: '眨眼', emoji: '👀' },
  { syllable: 'zhà', char: '炸', word: '爆炸', emoji: '💥' },
  { syllable: 'zhū', char: '猪', word: '小猪', emoji: '🐷' },
  { syllable: 'zhú', char: '竹', word: '竹子', emoji: '🎋' },
  { syllable: 'zhǔ', char: '主', word: '主人', emoji: '🏠' },
  { syllable: 'zhù', char: '住', word: '居住', emoji: '🏡' },
  { syllable: 'zhōng', char: '中', word: '中国', emoji: '🇨🇳' },
  { syllable: 'zhǒng', char: '种', word: '种子', emoji: '🌱' },
  { syllable: 'zhòng', char: '重', word: '重要', emoji: '⭐' },
  { syllable: 'chá', char: '茶', word: '喝茶', emoji: '🍵' },
  { syllable: 'chē', char: '车', word: '汽车', emoji: '🚗' },
  { syllable: 'chū', char: '出', word: '日出', emoji: '🌅' },
  { syllable: 'chú', char: '厨', word: '厨房', emoji: '🍳' },
  { syllable: 'chǔ', char: '楚', word: '清楚', emoji: '🔍' },
  { syllable: 'chù', char: '处', word: '到处', emoji: '🗺️' },
  { syllable: 'chūn', char: '春', word: '春天', emoji: '🌸' },
  { syllable: 'chuán', char: '船', word: '小船', emoji: '⛵' },
  { syllable: 'chuāng', char: '窗', word: '窗户', emoji: '🏡' },
  { syllable: 'shā', char: '沙', word: '沙滩', emoji: '🏖️' },
  { syllable: 'shān', char: '山', word: '高山', emoji: '⛰️' },
  { syllable: 'shǎn', char: '闪', word: '闪电', emoji: '⚡' },
  { syllable: 'shàn', char: '扇', word: '扇子', emoji: '🌬️' },
  { syllable: 'shū', char: '书', word: '书本', emoji: '📚' },
  { syllable: 'shú', char: '熟', word: '成熟', emoji: '🍎' },
  { syllable: 'shǔ', char: '数', word: '数数', emoji: '🔢' },
  { syllable: 'shù', char: '树', word: '大树', emoji: '🌳' },
  { syllable: 'shuǐ', char: '水', word: '水果', emoji: '🍉' },
  { syllable: 'shuì', char: '睡', word: '睡觉', emoji: '😴' },
  { syllable: 'rè', char: '热', word: '炎热', emoji: '🔥' },
  { syllable: 'rén', char: '人', word: '人们', emoji: '👪' },
  { syllable: 'rèn', char: '认', word: '认真', emoji: '📝' },
  { syllable: 'rì', char: '日', word: '太阳日出', emoji: '☀️' },
  { syllable: 'ròu', char: '肉', word: '烤肉', emoji: '🍖' },
  // z / c / s
  { syllable: 'zǎo', char: '早', word: '早上', emoji: '🌅' },
  { syllable: 'zào', char: '造', word: '造句', emoji: '✏️' },
  { syllable: 'zǒu', char: '走', word: '走路', emoji: '🚶' },
  { syllable: 'zú', char: '足', word: '足球', emoji: '⚽' },
  { syllable: 'zǔ', char: '祖', word: '祖国', emoji: '🇨🇳' },
  { syllable: 'zuǒ', char: '左', word: '左边', emoji: '⬅️' },
  { syllable: 'zuò', char: '坐', word: '坐下', emoji: '🏫' },
  { syllable: 'cā', char: '擦', word: '擦黑板', emoji: '✨' },
  { syllable: 'cǎi', char: '彩', word: '彩虹', emoji: '🌈' },
  { syllable: 'cài', char: '菜', word: '青菜', emoji: '🌿' },
  { syllable: 'cǎo', char: '草', word: '小草', emoji: '🌱' },
  { syllable: 'cōng', char: '聪', word: '聪明', emoji: '💡' },
  { syllable: 'sǎn', char: '伞', word: '雨伞', emoji: '☂️' },
  { syllable: 'sēn', char: '森', word: '森林', emoji: '🌲' },
  { syllable: 'sòng', char: '送', word: '送礼', emoji: '🎁' },
  { syllable: 'sù', char: '诉', word: '告诉', emoji: '💬' },
  // y / w + 整体认读补充
  { syllable: 'yá', char: '牙', word: '刷牙', emoji: '😁' },
  { syllable: 'yā', char: '鸭', word: '小鸭', emoji: '🐥' },
  { syllable: 'yáng', char: '羊', word: '小羊', emoji: '🐑' },
  { syllable: 'yǎn', char: '眼', word: '眼睛', emoji: '👀' },
  { syllable: 'yī', char: '一', word: '一二三', emoji: '1️⃣' },
  { syllable: 'yú', char: '鱼', word: '小鱼', emoji: '🐟' },
  { syllable: 'yǔ', char: '雨', word: '雨天', emoji: '🌧️' },
  { syllable: 'yún', char: '云', word: '白云', emoji: '☁️' },
  { syllable: 'yuè', char: '月', word: '月亮', emoji: '🌙' },
  { syllable: 'wā', char: '蛙', word: '青蛙', emoji: '🐸' },
  { syllable: 'wá', char: '娃', word: '娃娃', emoji: '👶' },
  { syllable: 'wǎ', char: '瓦', word: '砖瓦', emoji: '🏠' },
  { syllable: 'wà', char: '袜', word: '袜子', emoji: '👟' },
  { syllable: 'wǒ', char: '我', word: '我们', emoji: '🙋' },
  { syllable: 'wū', char: '乌', word: '乌云', emoji: '☁️' },
  { syllable: 'wǔ', char: '五', word: '五星', emoji: '⭐' },
  { syllable: 'wù', char: '雾', word: '大雾', emoji: '🌫️' },
  { syllable: 'wài', char: '外', word: '外面', emoji: '🌳' },
  { syllable: 'wán', char: '玩', word: '玩耍', emoji: '🎈' },
  { syllable: 'wǎn', char: '晚', word: '晚上', emoji: '🌙' },
  { syllable: 'wàn', char: '万', word: '一万', emoji: '✨' },
  { syllable: 'wáng', char: '王', word: '国王', emoji: '👑' },
  { syllable: 'wǎng', char: '网', word: '上网', emoji: '💻' },
  { syllable: 'wàng', char: '望', word: '希望', emoji: '🌟' },
  { syllable: 'zhī', char: '知', word: '知识', emoji: '📖' },
  { syllable: 'chī', char: '吃', word: '吃饭', emoji: '🍚' },
  { syllable: 'shī', char: '师', word: '老师', emoji: '👩‍🏫' },
  { syllable: 'yīn', char: '音', word: '音乐', emoji: '🎵' },
  { syllable: 'yīng', char: '鹰', word: '老鹰', emoji: '🐦' },
]

// 按带调音节建立 O(1) 查询索引
export const SYLLABLE_EXAMPLE_INDEX = Object.fromEntries(
  SYLLABLE_EXAMPLES.map((item) => [item.syllable, item])
)

// ---- 6. 易混音专项训练包（4 类，每类 12 组） ----
export const CONFUSE_DRILLS = {
  flat_retroflex: {
    id: 'flat_retroflex',
    title: '平翘舌分辨',
    subtitle: 'z / c / s vs zh / ch / sh',
    tip: '平舌音（z c s）舌尖平伸；翘舌音（zh ch sh）舌尖翘起。',
    items: [
      { id: 'fr_01', char: '早', word: '早上', promptAudio: '早上', syllable: 'zǎo', contrastChar: '找', contrastWord: '寻找', contrastSyllable: 'zhǎo', options: ['zǎo', 'zhǎo'], answer: 'zǎo' },
      { id: 'fr_02', char: '纸', word: '白纸', promptAudio: '白纸', syllable: 'zhǐ', contrastChar: '子', contrastWord: '孩子', contrastSyllable: 'zǐ', options: ['zǐ', 'zhǐ'], answer: 'zhǐ' },
      { id: 'fr_03', char: '字', word: '写字', promptAudio: '写字', syllable: 'zì', contrastChar: '治', contrastWord: '治理', contrastSyllable: 'zhì', options: ['zì', 'zhì'], answer: 'zì' },
      { id: 'fr_04', char: '竹', word: '竹子', promptAudio: '竹子', syllable: 'zhú', contrastChar: '足', contrastWord: '足球', contrastSyllable: 'zú', options: ['zú', 'zhú'], answer: 'zhú' },
      { id: 'fr_05', char: '草', word: '小草', promptAudio: '小草', syllable: 'cǎo', contrastChar: '吵', contrastWord: '吵闹', contrastSyllable: 'chǎo', options: ['cǎo', 'chǎo'], answer: 'cǎo' },
      { id: 'fr_06', char: '吃', word: '吃饭', promptAudio: '吃饭', syllable: 'chī', contrastChar: '次', contrastWord: '一次', contrastSyllable: 'cì', options: ['cī', 'chī'], answer: 'chī' },
      { id: 'fr_07', char: '粗', word: '粗细', promptAudio: '粗细', syllable: 'cū', contrastChar: '出', contrastWord: '日出', contrastSyllable: 'chū', options: ['cū', 'chū'], answer: 'cū' },
      { id: 'fr_08', char: '春', word: '春天', promptAudio: '春天', syllable: 'chūn', contrastChar: '村', contrastWord: '村庄', contrastSyllable: 'cūn', options: ['cūn', 'chūn'], answer: 'chūn' },
      { id: 'fr_09', char: '四', word: '四季', promptAudio: '四季', syllable: 'sì', contrastChar: '十', contrastWord: '十个', contrastSyllable: 'shí', options: ['sì', 'shì'], answer: 'sì' },
      { id: 'fr_10', char: '山', word: '高山', promptAudio: '高山', syllable: 'shān', contrastChar: '三', contrastWord: '三个', contrastSyllable: 'sān', options: ['sān', 'shān'], answer: 'shān' },
      { id: 'fr_11', char: '伞', word: '雨伞', promptAudio: '雨伞', syllable: 'sǎn', contrastChar: '闪', contrastWord: '闪电', contrastSyllable: 'shǎn', options: ['sǎn', 'shǎn'], answer: 'sǎn' },
      { id: 'fr_12', char: '树', word: '大树', promptAudio: '大树', syllable: 'shù', contrastChar: '素', contrastWord: '素描', contrastSyllable: 'sù', options: ['sù', 'shù'], answer: 'shù' },
    ],
  },
  nasal: {
    id: 'nasal',
    title: '前后鼻音分辨',
    subtitle: 'an / ang · en / eng · in / ing',
    tip: '前鼻音 -n 舌尖抵上齿龈；后鼻音 -ng 舌根后缩抬起。',
    items: [
      { id: 'na_01', char: '班', word: '班级', promptAudio: '班级', syllable: 'bān', contrastChar: '帮', contrastWord: '帮忙', contrastSyllable: 'bāng', options: ['bān', 'bāng'], answer: 'bān' },
      { id: 'na_02', char: '房', word: '房屋', promptAudio: '房屋', syllable: 'fáng', contrastChar: '烦', contrastWord: '烦恼', contrastSyllable: 'fán', options: ['fán', 'fáng'], answer: 'fáng' },
      { id: 'na_03', char: '蓝', word: '蓝天', promptAudio: '蓝天', syllable: 'lán', contrastChar: '狼', contrastWord: '大灰狼', contrastSyllable: 'láng', options: ['lán', 'láng'], answer: 'lán' },
      { id: 'na_04', char: '羊', word: '山羊', promptAudio: '山羊', syllable: 'yáng', contrastChar: '言', contrastWord: '语言', contrastSyllable: 'yán', options: ['yán', 'yáng'], answer: 'yáng' },
      { id: 'na_05', char: '门', word: '大门', promptAudio: '大门', syllable: 'mén', contrastChar: '萌', contrastWord: '萌芽', contrastSyllable: 'méng', options: ['mén', 'méng'], answer: 'mén' },
      { id: 'na_06', char: '风', word: '春风', promptAudio: '春风', syllable: 'fēng', contrastChar: '分', contrastWord: '分数', contrastSyllable: 'fēn', options: ['fēn', 'fēng'], answer: 'fēng' },
      { id: 'na_07', char: '真', word: '认真', promptAudio: '认真', syllable: 'zhēn', contrastChar: '正', contrastWord: '立正', contrastSyllable: 'zhèng', options: ['zhēn', 'zhēng'], answer: 'zhēn' },
      { id: 'na_08', char: '灯', word: '电灯', promptAudio: '电灯', syllable: 'dēng', contrastChar: '等', contrastWord: '等待', contrastSyllable: 'děng', options: ['dēn', 'dēng'], answer: 'dēng' },
      { id: 'na_09', char: '心', word: '开心', promptAudio: '开心', syllable: 'xīn', contrastChar: '星', contrastWord: '星星', contrastSyllable: 'xīng', options: ['xīn', 'xīng'], answer: 'xīn' },
      { id: 'na_10', char: '明', word: '明天', promptAudio: '明天', syllable: 'míng', contrastChar: '民', contrastWord: '人民', contrastSyllable: 'mín', options: ['mín', 'míng'], answer: 'míng' },
      { id: 'na_11', char: '金', word: '金色', promptAudio: '金色', syllable: 'jīn', contrastChar: '京', contrastWord: '北京', contrastSyllable: 'jīng', options: ['jīn', 'jīng'], answer: 'jīn' },
      { id: 'na_12', char: '听', word: '听写', promptAudio: '听写', syllable: 'tīng', contrastChar: '亲', contrastWord: '亲切', contrastSyllable: 'qīn', options: ['tīn', 'tīng'], answer: 'tīng' },
    ],
  },
  n_l: {
    id: 'n_l',
    title: '鼻边音 n / l 分辨',
    subtitle: 'n 鼻音 vs l 边音',
    tip: '发 n 时气流从鼻腔出；发 l 时舌尖抵齿龈，气流从舌头两边出。',
    items: [
      { id: 'nl_01', char: '南', word: '南方', promptAudio: '南方', syllable: 'nán', contrastChar: '蓝', contrastWord: '蓝色', contrastSyllable: 'lán', options: ['nán', 'lán'], answer: 'nán' },
      { id: 'nl_02', char: '蓝', word: '蓝天', promptAudio: '蓝天', syllable: 'lán', contrastChar: '南', contrastWord: '江南', contrastSyllable: 'nán', options: ['nán', 'lán'], answer: 'lán' },
      { id: 'nl_03', char: '牛', word: '小牛', promptAudio: '小牛', syllable: 'niú', contrastChar: '流', contrastWord: '流水', contrastSyllable: 'liú', options: ['niú', 'liú'], answer: 'niú' },
      { id: 'nl_04', char: '流', word: '流水', promptAudio: '流水', syllable: 'liú', contrastChar: '牛', contrastWord: '奶牛', contrastSyllable: 'niú', options: ['niú', 'liú'], answer: 'liú' },
      { id: 'nl_05', char: '女', word: '女孩', promptAudio: '女孩', syllable: 'nǚ', contrastChar: '旅', contrastWord: '旅游', contrastSyllable: 'lǚ', options: ['nǚ', 'lǚ'], answer: 'nǚ' },
      { id: 'nl_06', char: '绿', word: '绿色', promptAudio: '绿色', syllable: 'lǜ', contrastChar: '女', contrastWord: '女生', contrastSyllable: 'nǚ', options: ['nǜ', 'lǜ'], answer: 'lǜ' },
      { id: 'nl_07', char: '年', word: '新年', promptAudio: '新年', syllable: 'nián', contrastChar: '连', contrastWord: '连线', contrastSyllable: 'lián', options: ['nián', 'lián'], answer: 'nián' },
      { id: 'nl_08', char: '莲', word: '莲花', promptAudio: '莲花', syllable: 'lián', contrastChar: '年', contrastWord: '去年', contrastSyllable: 'nián', options: ['nián', 'lián'], answer: 'lián' },
      { id: 'nl_09', char: '泥', word: '泥土', promptAudio: '泥土', syllable: 'ní', contrastChar: '梨', contrastWord: '鸭梨', contrastSyllable: 'lí', options: ['ní', 'lí'], answer: 'ní' },
      { id: 'nl_10', char: '梨', word: '梨树', promptAudio: '梨树', syllable: 'lí', contrastChar: '泥', contrastWord: '泥巴', contrastSyllable: 'ní', options: ['ní', 'lí'], answer: 'lí' },
      { id: 'nl_11', char: '农', word: '农民', promptAudio: '农民', syllable: 'nóng', contrastChar: '龙', contrastWord: '舞龙', contrastSyllable: 'lóng', options: ['nóng', 'lóng'], answer: 'nóng' },
      { id: 'nl_12', char: '路', word: '马路', promptAudio: '马路', syllable: 'lù', contrastChar: '怒', contrastWord: '发怒', contrastSyllable: 'nù', options: ['nù', 'lù'], answer: 'lù' },
    ],
  },
  tones: {
    id: 'tones',
    title: '四声调听辨',
    subtitle: '一声平 · 二声扬 · 三声拐弯 · 四声降',
    tip: '牢记声调歌诀：一声高高平又平，二声就像上山坡，三声下坡又上坡，四声就像下山坡。',
    items: [
      { id: 'tn_01', char: '妈', word: '妈妈', promptAudio: '妈妈', syllable: 'mā', contrastChar: '马', contrastWord: '小马', contrastSyllable: 'mǎ', options: ['mā', 'má', 'mǎ', 'mà'], answer: 'mā' },
      { id: 'tn_02', char: '马', word: '小马', promptAudio: '小马', syllable: 'mǎ', contrastChar: '麻', contrastWord: '芝麻', contrastSyllable: 'má', options: ['mā', 'má', 'mǎ', 'mà'], answer: 'mǎ' },
      { id: 'tn_03', char: '花', word: '鲜花', promptAudio: '鲜花', syllable: 'huā', contrastChar: '画', contrastWord: '画画', contrastSyllable: 'huà', options: ['huā', 'huá', 'huǎ', 'huà'], answer: 'huā' },
      { id: 'tn_04', char: '画', word: '图画', promptAudio: '图画', syllable: 'huà', contrastChar: '滑', contrastWord: '滑梯', contrastSyllable: 'huá', options: ['huā', 'huá', 'huǎ', 'huà'], answer: 'huà' },
      { id: 'tn_05', char: '鱼', word: '小鱼', promptAudio: '小鱼', syllable: 'yú', contrastChar: '雨', contrastWord: '下雨', contrastSyllable: 'yǔ', options: ['yū', 'yú', 'yǔ', 'yù'], answer: 'yú' },
      { id: 'tn_06', char: '雨', word: '大雨', promptAudio: '大雨', syllable: 'yǔ', contrastChar: '玉', contrastWord: '玉米', contrastSyllable: 'yù', options: ['yū', 'yú', 'yǔ', 'yù'], answer: 'yǔ' },
      { id: 'tn_07', char: '书', word: '书本', promptAudio: '书本', syllable: 'shū', contrastChar: '树', contrastWord: '大树', contrastSyllable: 'shù', options: ['shū', 'shú', 'shǔ', 'shù'], answer: 'shū' },
      { id: 'tn_08', char: '树', word: '树叶', promptAudio: '树叶', syllable: 'shù', contrastChar: '数', contrastWord: '数数', contrastSyllable: 'shǔ', options: ['shū', 'shú', 'shǔ', 'shù'], answer: 'shù' },
      { id: 'tn_09', char: '八', word: '八月', promptAudio: '八月', syllable: 'bā', contrastChar: '爸', contrastWord: '爸爸', contrastSyllable: 'bà', options: ['bā', 'bá', 'bǎ', 'bà'], answer: 'bā' },
      { id: 'tn_10', char: '爸', word: '爸爸', promptAudio: '爸爸', syllable: 'bà', contrastChar: '拔', contrastWord: '拔河', contrastSyllable: 'bá', options: ['bā', 'bá', 'bǎ', 'bà'], answer: 'bà' },
      { id: 'tn_11', char: '鼻', word: '鼻子', promptAudio: '鼻子', syllable: 'bí', contrastChar: '笔', contrastWord: '铅笔', contrastSyllable: 'bǐ', options: ['bī', 'bí', 'bǐ', 'bì'], answer: 'bí' },
      { id: 'tn_12', char: '笔', word: '铅笔', promptAudio: '铅笔', syllable: 'bǐ', contrastChar: '闭', contrastWord: '闭眼', contrastSyllable: 'bì', options: ['bī', 'bí', 'bǐ', 'bì'], answer: 'bǐ' },
    ],
  },
}

// ---- 7. 纯函数拼读引擎（标调 + 去两点 + 合法性检查） ----
const TONE_MARKS = {
  a: ['a', 'ā', 'á', 'ǎ', 'à', 'a'],
  o: ['o', 'ō', 'ó', 'ǒ', 'ò', 'o'],
  e: ['e', 'ē', 'é', 'ě', 'è', 'e'],
  i: ['i', 'ī', 'í', 'ǐ', 'ì', 'i'],
  u: ['u', 'ū', 'ú', 'ǔ', 'ù', 'u'],
  ü: ['ü', 'ǖ', 'ǘ', 'ǚ', 'ǜ', 'ü'],
}

// 两拼音节合法韵母白名单（键为空字符串表示零声母可独立成音节）
const VALID_TWO_PART_FINALS = {
  '': new Set(['a', 'o', 'e', 'er', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng']),
  b: new Set(['a', 'o', 'i', 'u', 'ai', 'ei', 'ao', 'ie', 'an', 'en', 'in', 'ang', 'eng', 'ing']),
  p: new Set(['a', 'o', 'i', 'u', 'ai', 'ei', 'ao', 'ou', 'ie', 'an', 'en', 'in', 'ang', 'eng', 'ing']),
  m: new Set(['a', 'o', 'e', 'i', 'u', 'ai', 'ei', 'ao', 'ou', 'iu', 'ie', 'an', 'en', 'in', 'ang', 'eng', 'ing']),
  f: new Set(['a', 'o', 'u', 'ei', 'ou', 'an', 'en', 'ang', 'eng']),
  d: new Set(['a', 'e', 'i', 'u', 'ai', 'ei', 'ao', 'ou', 'ui', 'iu', 'ie', 'an', 'en', 'un', 'ang', 'eng', 'ing', 'ong']),
  t: new Set(['a', 'e', 'i', 'u', 'ai', 'ei', 'ao', 'ou', 'ui', 'ie', 'an', 'un', 'ang', 'eng', 'ing', 'ong']),
  n: new Set(['a', 'e', 'i', 'u', 'ü', 'ai', 'ei', 'ao', 'ou', 'iu', 'ie', 'üe', 'an', 'en', 'in', 'un', 'ang', 'eng', 'ing', 'ong']),
  l: new Set(['a', 'o', 'e', 'i', 'u', 'ü', 'ai', 'ei', 'ao', 'ou', 'iu', 'ie', 'üe', 'an', 'in', 'un', 'ang', 'eng', 'ing', 'ong']),
  g: new Set(['a', 'e', 'u', 'ai', 'ei', 'ao', 'ou', 'ui', 'an', 'en', 'un', 'ang', 'eng', 'ong']),
  k: new Set(['a', 'e', 'u', 'ai', 'ei', 'ao', 'ou', 'ui', 'an', 'en', 'un', 'ang', 'eng', 'ong']),
  h: new Set(['a', 'e', 'u', 'ai', 'ei', 'ao', 'ou', 'ui', 'an', 'en', 'un', 'ang', 'eng', 'ong']),
  j: new Set(['i', 'ü', 'iu', 'ie', 'üe', 'in', 'ün', 'ing']),
  q: new Set(['i', 'ü', 'iu', 'ie', 'üe', 'in', 'ün', 'ing']),
  x: new Set(['i', 'ü', 'iu', 'ie', 'üe', 'in', 'ün', 'ing']),
  zh: new Set(['a', 'e', 'i', 'u', 'ai', 'ei', 'ao', 'ou', 'ui', 'an', 'en', 'un', 'ang', 'eng', 'ong']),
  ch: new Set(['a', 'e', 'i', 'u', 'ai', 'ao', 'ou', 'ui', 'an', 'en', 'un', 'ang', 'eng', 'ong']),
  sh: new Set(['a', 'e', 'i', 'u', 'ai', 'ei', 'ao', 'ou', 'ui', 'an', 'en', 'un', 'ang', 'eng']),
  r: new Set(['e', 'i', 'u', 'ao', 'ou', 'ui', 'an', 'en', 'un', 'ang', 'eng', 'ong']),
  z: new Set(['a', 'e', 'i', 'u', 'ai', 'ei', 'ao', 'ou', 'ui', 'an', 'en', 'un', 'ang', 'eng', 'ong']),
  c: new Set(['a', 'e', 'i', 'u', 'ai', 'ao', 'ou', 'ui', 'an', 'en', 'un', 'ang', 'eng', 'ong']),
  s: new Set(['a', 'e', 'i', 'u', 'ai', 'ao', 'ou', 'ui', 'an', 'en', 'un', 'ang', 'eng', 'ong']),
  y: new Set(['a', 'o', 'e', 'i', 'ü', 'ao', 'ou', 'üe', 'an', 'in', 'ün', 'ang', 'ing', 'ong']),
  w: new Set(['a', 'o', 'u', 'ai', 'ei', 'an', 'en', 'ang', 'eng']),
}

// 三拼音节合法键集合（兼容 j/q/x/y + u/ü + an）
const VALID_THREE_PART_SET = new Set(
  MEDIAL_COMBOS.map((item) => `${item.initial}|${item.medial}|${item.final}`)
)
VALID_THREE_PART_SET.add('j|u|an')
VALID_THREE_PART_SET.add('q|u|an')
VALID_THREE_PART_SET.add('x|u|an')
VALID_THREE_PART_SET.add('y|ü|an')
VALID_THREE_PART_SET.add('y|u|an')

const DOT_STRIP_INITIALS = new Set(['j', 'q', 'x', 'y'])
const DOT_KEEP_INITIALS = new Set(['n', 'l'])

function applyToneMark(plainSyllable, tone) {
  const toneNum = Number(tone)
  if (!Number.isInteger(toneNum) || toneNum < 0 || toneNum > 5) return ''
  if (toneNum === 0 || toneNum === 5) return plainSyllable

  let targetIdx = -1
  if (plainSyllable.includes('a')) {
    targetIdx = plainSyllable.indexOf('a')
  } else if (plainSyllable.includes('o')) {
    targetIdx = plainSyllable.indexOf('o')
  } else if (plainSyllable.includes('e')) {
    targetIdx = plainSyllable.indexOf('e')
  } else if (plainSyllable.includes('iu')) {
    targetIdx = plainSyllable.indexOf('iu') + 1
  } else if (plainSyllable.includes('ui')) {
    targetIdx = plainSyllable.indexOf('ui') + 1
  } else {
    for (let idx = 0; idx < plainSyllable.length; idx += 1) {
      if (TONE_MARKS[plainSyllable[idx]]) {
        targetIdx = idx
        break
      }
    }
  }

  if (targetIdx === -1) return plainSyllable
  const vowel = plainSyllable[targetIdx]
  const markedVowel = TONE_MARKS[vowel][toneNum]
  return plainSyllable.slice(0, targetIdx) + markedVowel + plainSyllable.slice(targetIdx + 1)
}

export function inspectPinyinCombo(initial = '', medial = '', final = '', tone = 1) {
  const init = String(initial || '').trim().toLowerCase()
  const med = String(medial || '').trim().toLowerCase()
  const fin = String(final || '').trim().toLowerCase()
  const toneNum = Number(tone)

  if (!init && !med && !fin) {
    return {
      valid: false,
      syllable: '',
      plainSyllable: '',
      strippedDots: false,
      keptDots: false,
      ruleTip: '',
      hint: '请先选择声母或韵母开始拼读。',
      example: null,
    }
  }

  if (!fin) {
    return {
      valid: false,
      syllable: '',
      plainSyllable: '',
      strippedDots: false,
      keptDots: false,
      ruleTip: '',
      hint: '声母不能单独成音节，请再选一个韵母。',
      example: null,
    }
  }

  if (!Number.isInteger(toneNum) || toneNum < 0 || toneNum > 5) {
    return {
      valid: false,
      syllable: '',
      plainSyllable: '',
      strippedDots: false,
      keptDots: false,
      ruleTip: '',
      hint: '声调仅支持 1~4 声或 0/5 轻声。',
      example: null,
    }
  }

  let valid = false
  let normalizedMedial = med
  let normalizedFinal = fin
  let strippedDots = false
  let keptDots = false
  let ruleTip = ''

  if (med) {
    const key = `${init}|${med}|${fin}`
    if (!VALID_THREE_PART_SET.has(key)) {
      return {
        valid: false,
        syllable: '',
        plainSyllable: '',
        strippedDots: false,
        keptDots: false,
        ruleTip: '',
        hint: `${init || '(零声母)'}-${med}-${fin} 不是规范的汉语三拼音节组合。`,
        example: null,
      }
    }
    valid = true
    if (DOT_STRIP_INITIALS.has(init) && (med === 'ü' || (med === 'u' && fin === 'an'))) {
      normalizedMedial = 'u'
      strippedDots = true
      ruleTip = '✨ 小口诀：小 ü 见到 j q x y，擦掉眼泪笑嘻嘻！'
    }
  } else {
    const allowedFinals = VALID_TWO_PART_FINALS[init]
    if (!allowedFinals || !allowedFinals.has(fin)) {
      const jqxyWithU = DOT_STRIP_INITIALS.has(init) && fin === 'u'
      return {
        valid: false,
        syllable: '',
        plainSyllable: '',
        strippedDots: false,
        keptDots: false,
        ruleTip: jqxyWithU ? '✨ 小口诀：小 ü 见到 j q x y，擦掉眼泪笑嘻嘻！' : '',
        hint: jqxyWithU
          ? `${init} 不与 u 相拼；请选择 ü，拼写时会自动去掉两点写成 ${init}u。`
          : `${init || '(零声母)'} 与 ${fin} 不能直接相拼成规范音节。`,
        example: null,
      }
    }
    valid = true
    if (fin.includes('ü')) {
      if (DOT_STRIP_INITIALS.has(init)) {
        normalizedFinal = fin.replace(/ü/g, 'u')
        strippedDots = true
        ruleTip = '✨ 小口诀：小 ü 见到 j q x y，擦掉眼泪笑嘻嘻！'
      } else if (DOT_KEEP_INITIALS.has(init)) {
        keptDots = true
        ruleTip = '💡 小口诀：n、l 遇到小 ü，两点千万不能少（nü / lü）！'
      }
    }
  }

  if (!ruleTip && (normalizedFinal === 'iu' || normalizedFinal === 'ui')) {
    ruleTip = '🎵 标调歌诀：i u 并列标在后（iu 标 u，ui 标 i）。'
  }

  const plainSyllable = `${init}${normalizedMedial}${normalizedFinal}`
  const syllable = applyToneMark(plainSyllable, toneNum)
  const example = SYLLABLE_EXAMPLE_INDEX[syllable] || null

  return {
    valid,
    syllable,
    plainSyllable,
    strippedDots,
    keptDots,
    ruleTip,
    hint: strippedDots
      ? `${init} 与 ü 相拼时省去两点，写作 ${plainSyllable}。`
      : keptDots
        ? `${init} 与 ü 相拼保留两点，写作 ${plainSyllable}。`
        : `拼读成功：${plainSyllable} → ${syllable}`,
    example,
  }
}

export function combinePinyin(initial = '', medial = '', final = '', tone = 1) {
  return inspectPinyinCombo(initial, medial, final, tone).syllable
}
