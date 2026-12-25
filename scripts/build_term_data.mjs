/**
 * 生成一年级上/下册整学期内容数据（统编版语文 2024 修订版写字表 + 人教新起点英语一年级起点）。
 * 运行：node scripts/build_term_data.mjs   （或 npm run gen:data）
 * 输出：frontend/src/data/terms/g1_s1.js / g1_s2.js
 *
 * 语文：按教材单元组织，包含「写字表」生字（按课）、课内/日积月累古诗（自动标注逐字拼音）。
 * 英语：按单元组织核心词汇（含中文释义与表情图标），并附带分学期自然拼读 CVC 词卡。
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { pinyin } from 'pinyin-pro'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const OUT_DIR = path.join(ROOT, 'frontend', 'src', 'data', 'terms')

// ---------------------------------------------------------------------------
// 语文：统编版一年级上册（2024 修订版 · 写字表 100 字）
// ---------------------------------------------------------------------------
/**
 * 语文：统编版一年级上册（2024 修订版 · 写字表 100 字）
 * 单元与课名依据 2024 年秋季新版教材：第一单元识字、第二至四单元汉语拼音、第五至八单元阅读/识字。
 * 写字表来源：2024 年秋季一年级上册统编版语文教材写字表（含各语文园地）。
 */
const G1_S1_CHINESE = [
  {
    id: 'u1',
    title: '第一单元 · 识字启蒙',
    lessons: [
      { title: '金木水火土', chars: ['一', '二', '三', '上'] },
      { title: '口耳目手足', chars: ['口', '耳', '目', '手'] },
      { title: '日月山川', chars: ['日', '火', '田', '禾'] },
      { title: '语文园地一', chars: ['六', '七', '八', '十'] },
    ],
  },
  {
    id: 'u2',
    title: '第二单元 · 汉语拼音（一）',
    lessons: [{ title: '语文园地二', chars: ['九', '王'] }],
  },
  {
    id: 'u3',
    title: '第三单元 · 汉语拼音（二）',
    lessons: [{ title: '语文园地三', chars: ['午', '下'] }],
  },
  {
    id: 'u4',
    title: '第四单元 · 汉语拼音（三）',
    lessons: [{ title: '语文园地四', chars: ['去', '年'] }],
  },
  {
    id: 'u5',
    title: '第五单元 · 阅读（一）',
    lessons: [
      { title: '秋天', chars: ['了', '子', '大', '人'] },
      { title: '江南', chars: ['可', '叶', '东', '西'] },
      { title: '雪地里的小画家', chars: ['竹', '马', '牙', '用', '几'] },
      { title: '四季', chars: ['四', '小', '鸟', '是', '天'] },
      { title: '语文园地五', chars: ['女', '开', '关', '先'] },
    ],
  },
  {
    id: 'u6',
    title: '第六单元 · 识字（二）',
    lessons: [
      { title: '对韵歌', chars: ['云', '雨', '虫', '山', '水'] },
      { title: '日月明', chars: ['力', '男', '土', '木', '心'] },
      { title: '小书包', chars: ['尺', '本', '刀', '不', '少'] },
      { title: '升国旗', chars: ['中', '五', '风', '立', '正'] },
      { title: '语文园地六', chars: ['工', '厂', '门', '卫'] },
    ],
  },
  {
    id: 'u7',
    title: '第七单元 · 阅读（二）',
    lessons: [
      { title: '小小的船', chars: ['月', '儿', '头', '里', '见'] },
      { title: '影子', chars: ['在', '我', '左', '右'] },
      { title: '两件宝', chars: ['和', '也', '又', '才'] },
      { title: '语文园地七', chars: ['爸', '妈'] },
    ],
  },
  {
    id: 'u8',
    title: '第八单元 · 阅读（三）',
    lessons: [
      { title: '比尾巴', chars: ['比', '巴', '长', '公'] },
      { title: '乌鸦喝水', chars: ['只', '个', '多', '石', '出'] },
      { title: '雨点儿', chars: ['来', '半', '你', '有'] },
      { title: '语文园地八', chars: ['牛', '羊', '果', '白'] },
    ],
  },
]

// ---------------------------------------------------------------------------
// 语文：统编版一年级下册（2025 春版 · 写字表 200 字）
// ---------------------------------------------------------------------------
const G1_S2_CHINESE = [
  {
    id: 'u1',
    title: '第一单元 · 识字（春天）',
    lessons: [
      { title: '春夏秋冬', chars: ['春', '冬', '吹', '花', '飞', '入'] },
      { title: '姓氏歌', chars: ['什', '么', '古', '胡', '双', '言'] },
      { title: '小青蛙', chars: ['青', '清', '晴', '苗', '请', '生'] },
      { title: '猜字谜', chars: ['字', '红', '动', '万', '无', '明'] },
      { title: '语文园地一', chars: ['文', '卡', '片', '合'] },
    ],
  },
  {
    id: 'u2',
    title: '第二单元 · 阅读（心愿）',
    lessons: [
      { title: '热爱中国共产党', chars: ['共', '产', '党', '太', '阳', '光'] },
      { title: '吃水不忘挖井人', chars: ['井', '主', '江', '住', '方', '后'] },
      { title: '我多想去看看', chars: ['告', '的', '会', '北', '京', '广'] },
      { title: '语文园地二', chars: ['写', '认'] },
    ],
  },
  {
    id: 'u3',
    title: '第三单元 · 阅读（伙伴）',
    lessons: [
      { title: '小公鸡和小鸭子', chars: ['走', '河', '说', '让', '自', '己'] },
      { title: '树和喜鹊', chars: ['从', '好', '们', '叫', '他', '回'] },
      { title: '怎么都快乐', chars: ['快', '乐', '当', '书', '画', '毛'] },
      { title: '语文园地三', chars: ['止', '斤', '寸', '丁', '千', '旦'] },
    ],
  },
  {
    id: 'u4',
    title: '第四单元 · 阅读（家人）',
    lessons: [
      { title: '静夜思', chars: ['思', '床', '前', '地', '故', '乡'] },
      { title: '夜色', chars: ['色', '把', '讲', '样', '笑', '再'] },
      { title: '端午粽', chars: ['节', '米', '间', '分', '吃', '肉'] },
      { title: '语文园地四', chars: ['册', '支', '电', '衣'] },
    ],
  },
  {
    id: 'u5',
    title: '第五单元 · 识字（自然）',
    lessons: [
      { title: '动物儿歌', chars: ['物', '造', '运', '欢', '房', '网'] },
      { title: '古对今', chars: ['对', '今', '雪', '细', '夕', '语'] },
      { title: '操场上', chars: ['打', '皮', '跑', '足', '沙', '包'] },
      { title: '人之初', chars: ['近', '习', '远', '学', '玉', '义'] },
      { title: '语文园地五', chars: ['饱', '抱'] },
    ],
  },
  {
    id: 'u6',
    title: '第六单元 · 阅读（夏天）',
    lessons: [
      { title: '古诗二首', chars: ['首', '池', '采', '尖', '角', '早'] },
      { title: '浪花', chars: ['玩', '眼', '泪', '它', '贝', '气'] },
      { title: '荷叶圆圆', chars: ['机', '台', '唱', '伞', '朵', '美'] },
      { title: '要下雨了', chars: ['这', '看', '鱼', '面', '问', '加'] },
      { title: '语文园地六', chars: ['豆', '斗'] },
    ],
  },
  {
    id: 'u7',
    title: '第七单元 · 阅读（好习惯）',
    lessons: [
      { title: '文具的家', chars: ['笔', '知', '道', '放', '平', '安'] },
      { title: '一分钟', chars: ['元', '灯', '车', '站', '坐', '老', '师'] },
      { title: '动物王国开大会', chars: ['国', '都', '百', '听', '时', '点', '林'] },
      { title: '小猴子下山', chars: ['高', '兴', '着', '往', '瓜', '兔', '进'] },
      { title: '语文园地七', chars: ['巾', '洗'] },
    ],
  },
  {
    id: 'u8',
    title: '第八单元 · 阅读（问号）',
    lessons: [
      { title: '棉花姑娘', chars: ['她', '空', '还', '干', '身', '星', '久'] },
      { title: '咕咚', chars: ['吓', '为', '怕', '家', '象', '没', '到'] },
      { title: '小壁虎借尾巴', chars: ['向', '边', '行', '草', '赶', '过', '找'] },
      { title: '语文园地八', chars: ['页', '户', '交', '父'] },
    ],
  },
]

// ---------------------------------------------------------------------------
// 古诗（课内 + 日积月累）
// ---------------------------------------------------------------------------
const G1_S1_POEMS = [
  {
    title: '咏鹅',
    author: '【唐】骆宾王',
    lines: ['鹅，鹅，鹅，', '曲项向天歌。', '白毛浮绿水，', '红掌拨清波。'],
  },
  {
    title: '江南',
    author: '汉乐府',
    lines: ['江南可采莲，', '莲叶何田田。', '鱼戏莲叶间。', '鱼戏莲叶东，', '鱼戏莲叶西，', '鱼戏莲叶南，', '鱼戏莲叶北。'],
  },
  {
    title: '画',
    author: '佚名',
    lines: ['远看山有色，', '近听水无声。', '春去花还在，', '人来鸟不惊。'],
  },
  {
    title: '悯农（其二）',
    author: '【唐】李绅',
    lines: ['锄禾日当午，', '汗滴禾下土。', '谁知盘中餐，', '粒粒皆辛苦。'],
  },
  {
    title: '古朗月行（节选）',
    author: '【唐】李白',
    lines: ['小时不识月，', '呼作白玉盘。', '又疑瑶台镜，', '飞在青云端。'],
  },
  {
    title: '风',
    author: '【唐】李峤',
    lines: ['解落三秋叶，', '能开二月花。', '过江千尺浪，', '入竹万竿斜。'],
  },
]

const G1_S2_POEMS = [
  {
    title: '春晓',
    author: '【唐】孟浩然',
    lines: ['春眠不觉晓，', '处处闻啼鸟。', '夜来风雨声，', '花落知多少。'],
  },
  {
    title: '赠汪伦',
    author: '【唐】李白',
    lines: ['李白乘舟将欲行，', '忽闻岸上踏歌声。', '桃花潭水深千尺，', '不及汪伦送我情。'],
  },
  {
    title: '静夜思',
    author: '【唐】李白',
    lines: ['床前明月光，', '疑是地上霜。', '举头望明月，', '低头思故乡。'],
  },
  {
    title: '寻隐者不遇',
    author: '【唐】贾岛',
    lines: ['松下问童子，', '言师采药去。', '只在此山中，', '云深不知处。'],
  },
  {
    title: '池上',
    author: '【唐】白居易',
    lines: ['小娃撑小艇，', '偷采白莲回。', '不解藏踪迹，', '浮萍一道开。'],
  },
  {
    title: '小池',
    author: '【宋】杨万里',
    lines: ['泉眼无声惜细流，', '树阴照水爱晴柔。', '小荷才露尖尖角，', '早有蜻蜓立上头。'],
  },
  {
    title: '画鸡',
    author: '【明】唐寅',
    lines: ['头上红冠不用裁，', '满身雪白走将来。', '平生不敢轻言语，', '一叫千门万户开。'],
  },
]

// 个别多音字按诗句语境修正（pinyin-pro 对“曲项”会标成 qǔ）
const POEM_PINYIN_OVERRIDES = {
  '曲项向天歌': { 曲: 'qū' },
}

// ---------------------------------------------------------------------------
// 英语：人教新起点（一年级起点）一年级上册 1A
// ---------------------------------------------------------------------------
const G1_S1_ENGLISH = [
  {
    id: 'starter',
    title: 'Starter · 问候',
    words: [
      { word: 'hello', cn: '你好', emoji: '😊' },
      { word: 'hi', cn: '嗨', emoji: '👋' },
      { word: 'goodbye', cn: '再见', emoji: '🤚' },
      { word: 'bye', cn: '再见', emoji: '🙋' },
    ],
  },
  {
    id: 'u1',
    title: 'Unit 1 · School 学校',
    words: [
      { word: 'book', cn: '书，书本', emoji: '📖' },
      { word: 'ruler', cn: '尺子', emoji: '📏' },
      { word: 'pencil', cn: '铅笔', emoji: '✏️' },
      { word: 'schoolbag', cn: '书包', emoji: '🎒' },
      { word: 'teacher', cn: '老师', emoji: '👩‍🏫' },
      { word: 'I', cn: '我', emoji: '🙋‍♀️' },
      { word: 'have', cn: '有', emoji: '🎁' },
      { word: 'a', cn: '一（个）', emoji: '1️⃣' },
    ],
  },
  {
    id: 'u2',
    title: 'Unit 2 · Face 脸',
    words: [
      { word: 'face', cn: '脸', emoji: '😊' },
      { word: 'ear', cn: '耳朵', emoji: '👂' },
      { word: 'eye', cn: '眼睛', emoji: '👁️' },
      { word: 'nose', cn: '鼻子', emoji: '👃' },
      { word: 'mouth', cn: '嘴巴', emoji: '👄' },
      { word: 'this', cn: '这（个）', emoji: '👉' },
      { word: 'is', cn: '是', emoji: '✨' },
      { word: 'my', cn: '我的', emoji: '🏷️' },
    ],
  },
  {
    id: 'u3',
    title: 'Unit 3 · Animals 动物',
    words: [
      { word: 'dog', cn: '狗', emoji: '🐶' },
      { word: 'bird', cn: '鸟', emoji: '🐦' },
      { word: 'tiger', cn: '老虎', emoji: '🐯' },
      { word: 'monkey', cn: '猴子', emoji: '🐵' },
      { word: 'cat', cn: '猫', emoji: '🐱' },
      { word: 'what', cn: '什么', emoji: '❓' },
      { word: 'it', cn: '它', emoji: '👇' },
    ],
  },
  {
    id: 'u4',
    title: 'Unit 4 · Numbers 数字',
    words: [
      { word: 'one', cn: '一', emoji: '1️⃣' },
      { word: 'two', cn: '二', emoji: '2️⃣' },
      { word: 'three', cn: '三', emoji: '3️⃣' },
      { word: 'four', cn: '四', emoji: '4️⃣' },
      { word: 'five', cn: '五', emoji: '5️⃣' },
      { word: 'six', cn: '六', emoji: '6️⃣' },
      { word: 'seven', cn: '七', emoji: '7️⃣' },
      { word: 'eight', cn: '八', emoji: '8️⃣' },
      { word: 'nine', cn: '九', emoji: '9️⃣' },
      { word: 'ten', cn: '十', emoji: '🔟' },
      { word: 'how', cn: '怎样；多少', emoji: '❔' },
      { word: 'many', cn: '许多的', emoji: '🔢' },
      { word: 'are', cn: '是', emoji: '✨' },
      { word: 'there', cn: '（代替主语）', emoji: '📍' },
    ],
  },
  {
    id: 'u5',
    title: 'Unit 5 · Colours 颜色',
    words: [
      { word: 'black', cn: '黑色；黑色的', emoji: '⬛' },
      { word: 'yellow', cn: '黄色；黄色的', emoji: '🟨' },
      { word: 'blue', cn: '蓝色；蓝色的', emoji: '🟦' },
      { word: 'red', cn: '红色；红色的', emoji: '🟥' },
      { word: 'green', cn: '绿色；绿色的', emoji: '🟩' },
      { word: 'white', cn: '白色；白色的', emoji: '⬜' },
      { word: 'colour', cn: '颜色', emoji: '🌈' },
    ],
  },
  {
    id: 'u6',
    title: 'Unit 6 · Fruit 水果',
    words: [
      { word: 'apple', cn: '苹果', emoji: '🍎' },
      { word: 'pear', cn: '梨', emoji: '🍐' },
      { word: 'banana', cn: '香蕉', emoji: '🍌' },
      { word: 'orange', cn: '柑橘；橙', emoji: '🍊' },
      { word: 'do', cn: '（助动词）', emoji: '🌀' },
      { word: 'you', cn: '你；你们', emoji: '👤' },
      { word: 'like', cn: '喜欢；喜爱', emoji: '❤️' },
      { word: 'yes', cn: '是，是的', emoji: '✅' },
      { word: 'no', cn: '不，不是', emoji: '❌' },
    ],
  },
]

// ---------------------------------------------------------------------------
// 英语：一年级下册 1B
// ---------------------------------------------------------------------------
const G1_S2_ENGLISH = [
  {
    id: 'u1',
    title: 'Unit 1 · Classroom 教室',
    words: [
      { word: 'chair', cn: '椅子', emoji: '💺' },
      { word: 'desk', cn: '书桌，写字台', emoji: '🛋️' },
      { word: 'blackboard', cn: '黑板', emoji: '🟩' },
      { word: 'on', cn: '在……上', emoji: '⬆️' },
      { word: 'under', cn: '在……下面', emoji: '⬇️' },
      { word: 'in', cn: '在……里面', emoji: '📥' },
      { word: 'where', cn: '在哪里', emoji: '❓' },
      { word: 'the', cn: '（特指）这/那', emoji: '🔤' },
    ],
  },
  {
    id: 'u2',
    title: 'Unit 2 · Room 房间',
    words: [
      { word: 'light', cn: '灯', emoji: '💡' },
      { word: 'bed', cn: '床', emoji: '🛏️' },
      { word: 'door', cn: '门；出入口', emoji: '🚪' },
      { word: 'box', cn: '箱子；盒子', emoji: '📦' },
      { word: 'near', cn: '靠近，接近', emoji: '📍' },
      { word: 'behind', cn: '在……背后', emoji: '🔙' },
    ],
  },
  {
    id: 'u3',
    title: 'Unit 3 · Toys 玩具',
    words: [
      { word: 'plane', cn: '飞机', emoji: '✈️' },
      { word: 'ball', cn: '球', emoji: '⚽' },
      { word: 'doll', cn: '玩偶，玩具娃娃', emoji: '🧸' },
      { word: 'train', cn: '列车，火车', emoji: '🚂' },
      { word: 'car', cn: '小汽车，轿车', emoji: '🚗' },
      { word: 'bear', cn: '玩具熊；熊', emoji: '🧸' },
      { word: 'can', cn: '可以；能够', emoji: '💪' },
      { word: 'sure', cn: '当然', emoji: '👌' },
      { word: 'sorry', cn: '对不起，抱歉', emoji: '😔' },
    ],
  },
  {
    id: 'u4',
    title: 'Unit 4 · Food 食物',
    words: [
      { word: 'rice', cn: '米饭；米', emoji: '🍚' },
      { word: 'noodles', cn: '面条', emoji: '🍜' },
      { word: 'vegetable', cn: '蔬菜', emoji: '🥬' },
      { word: 'fish', cn: '鱼肉；鱼', emoji: '🐟' },
      { word: 'chicken', cn: '鸡肉；鸡', emoji: '🍗' },
      { word: 'egg', cn: '鸡蛋', emoji: '🥚' },
      { word: 'hungry', cn: '饥饿的', emoji: '😋' },
      { word: 'want', cn: '要；想要', emoji: '🙏' },
      { word: 'and', cn: '和', emoji: '➕' },
    ],
  },
  {
    id: 'u5',
    title: 'Unit 5 · Drink 饮品',
    words: [
      { word: 'juice', cn: '果汁；蔬菜汁', emoji: '🧃' },
      { word: 'tea', cn: '茶；茶叶', emoji: '🍵' },
      { word: 'milk', cn: '奶；牛奶', emoji: '🥛' },
      { word: 'water', cn: '水', emoji: '💧' },
      { word: 'thirsty', cn: '口渴的', emoji: '🥵' },
      { word: 'thanks', cn: '感谢', emoji: '💐' },
    ],
  },
  {
    id: 'u6',
    title: 'Unit 6 · Clothes 衣服',
    words: [
      { word: 'shirt', cn: '衬衫', emoji: '👔' },
      { word: 'T-shirt', cn: 'T恤衫', emoji: '👕' },
      { word: 'skirt', cn: '裙子', emoji: '👗' },
      { word: 'dress', cn: '连衣裙；套裙', emoji: '👚' },
      { word: 'socks', cn: '短袜', emoji: '🧦' },
      { word: 'shorts', cn: '短裤', emoji: '👖' },
      { word: 'your', cn: '你的；你们的', emoji: '👉' },
    ],
  },
]

// ---------------------------------------------------------------------------
// 自然拼读 CVC 词卡（配合英语单元主题作拓展练习）
// ---------------------------------------------------------------------------
const G1_S1_PHONICS = [
  { word: 'cat', letters: ['c', 'a', 't'], emoji: '🐱', cn: '小猫' },
  { word: 'dad', letters: ['d', 'a', 'd'], emoji: '👨', cn: '爸爸' },
  { word: 'bed', letters: ['b', 'e', 'd'], emoji: '🛏️', cn: '小床' },
  { word: 'pen', letters: ['p', 'e', 'n'], emoji: '🖊️', cn: '钢笔' },
  { word: 'pig', letters: ['p', 'i', 'g'], emoji: '🐷', cn: '小猪' },
  { word: 'sit', letters: ['s', 'i', 't'], emoji: '🛋️', cn: '坐下' },
  { word: 'dog', letters: ['d', 'o', 'g'], emoji: '🐶', cn: '小狗' },
  { word: 'box', letters: ['b', 'o', 'x'], emoji: '📦', cn: '盒子' },
  { word: 'sun', letters: ['s', 'u', 'n'], emoji: '☀️', cn: '太阳' },
  { word: 'cup', letters: ['c', 'u', 'p'], emoji: '☕', cn: '杯子' },
  { word: 'bus', letters: ['b', 'u', 's'], emoji: '🚌', cn: '公交车' },
  { word: 'map', letters: ['m', 'a', 'p'], emoji: '🗺️', cn: '地图' },
]

const G1_S2_PHONICS = [
  { word: 'red', letters: ['r', 'e', 'd'], emoji: '🟥', cn: '红色' },
  { word: 'ten', letters: ['t', 'e', 'n'], emoji: '🔟', cn: '十' },
  { word: 'hat', letters: ['h', 'a', 't'], emoji: '🎩', cn: '帽子' },
  { word: 'mat', letters: ['m', 'a', 't'], emoji: '🧘', cn: '垫子' },
  { word: 'net', letters: ['n', 'e', 't'], emoji: '🥅', cn: '网' },
  { word: 'wet', letters: ['w', 'e', 't'], emoji: '💧', cn: '湿的' },
  { word: 'lip', letters: ['l', 'i', 'p'], emoji: '👄', cn: '嘴唇' },
  { word: 'zip', letters: ['z', 'i', 'p'], emoji: '🧷', cn: '拉链' },
  { word: 'mop', letters: ['m', 'o', 'p'], emoji: '🧹', cn: '拖把' },
  { word: 'top', letters: ['t', 'o', 'p'], emoji: '🔝', cn: '顶部' },
  { word: 'cut', letters: ['c', 'u', 't'], emoji: '✂️', cn: '剪' },
  { word: 'fun', letters: ['f', 'u', 'n'], emoji: '🎉', cn: '有趣' },
]

// ---------------------------------------------------------------------------
// 生成古诗逐字拼音
// ---------------------------------------------------------------------------
function buildPoem({ title, author, lines }) {
  const cleanAuthor = author.replace(/[【】]/g, '，').replace(/^，+|，+$/g, '').replace(/，+/g, '，')
  const fullText = `《${title}》，${cleanAuthor}。${lines.join('')}`
  const parsedLines = lines.map((lineText) => {
    const chars = Array.from(lineText)
    const pys = pinyin(lineText, { toneType: 'symbol', type: 'array' })
    return chars.map((ch, i) => {
      if (!/[\u4e00-\u9fa5]/.test(ch)) return [ch, '']
      const override = POEM_PINYIN_OVERRIDES[lineText.replace(/[，。！？；、]/g, '')]?.[ch]
      return [ch, override || pys[i] || '']
    })
  })
  return { title, author, fullText, lines: parsedLines }
}

function buildChineseUnits(rawUnits) {
  return rawUnits.map((u) => ({
    id: u.id,
    title: u.title,
    lessons: u.lessons.map((l) => ({ title: l.title, chars: l.chars })),
  }))
}

function assertTerms() {
  const check = (units, expected, label) => {
    const chars = units.flatMap((u) => u.lessons.flatMap((l) => l.chars))
    if (chars.length !== expected) {
      throw new Error(`${label} 写字表数量不对：${chars.length}，期望 ${expected}`)
    }
    const dup = chars.filter((c, i) => chars.indexOf(c) !== i)
    if (dup.length) throw new Error(`${label} 存在重复生字：${[...new Set(dup)].join('、')}`)
  }
  check(G1_S1_CHINESE, 100, '一年级上册')
  check(G1_S2_CHINESE, 200, '一年级下册')
}

function buildTerm({ chinese, poems, english, phonics }) {
  return {
    chineseUnits: buildChineseUnits(chinese),
    poems: poems.map(buildPoem),
    englishUnits: english.map((u) => ({
      id: u.id,
      title: u.title,
      words: u.words.map((w) => ({ word: w.word, cn: w.cn, emoji: w.emoji })),
    })),
    phonics: phonics.map((p) => ({ ...p })),
  }
}

function toModule(varName, data, header) {
  return `${header}\nexport const ${varName} = ${JSON.stringify(data, null, 2)}\n`
}

assertTerms()
mkdirSync(OUT_DIR, { recursive: true })

const g1s1 = buildTerm({
  chinese: G1_S1_CHINESE,
  poems: G1_S1_POEMS,
  english: G1_S1_ENGLISH,
  phonics: G1_S1_PHONICS,
})
const g1s2 = buildTerm({
  chinese: G1_S2_CHINESE,
  poems: G1_S2_POEMS,
  english: G1_S2_ENGLISH,
  phonics: G1_S2_PHONICS,
})

writeFileSync(
  path.join(OUT_DIR, 'g1_s1.js'),
  toModule(
    'G1_S1_DATA',
    g1s1,
    '// 本文件由 scripts/build_term_data.mjs 生成，请勿手工修改。\n// 内容依据：统编版语文一年级上册（2024 修订版）写字表；人教新起点英语一年级起点 1A。\n',
  ),
  'utf8',
)
writeFileSync(
  path.join(OUT_DIR, 'g1_s2.js'),
  toModule(
    'G1_S2_DATA',
    g1s2,
    '// 本文件由 scripts/build_term_data.mjs 生成，请勿手工修改。\n// 内容依据：统编版语文一年级下册（2025 春版）写字表；人教新起点英语一年级起点 1B。\n',
  ),
  'utf8',
)

for (const [label, term] of [
  ['一年级上册 g1_s1', g1s1],
  ['一年级下册 g1_s2', g1s2],
]) {
  const chars = term.chineseUnits.flatMap((u) => u.lessons.flatMap((l) => l.chars))
  const words = term.englishUnits.flatMap((u) => u.words)
  console.log(
    `${label}: 语文 ${term.chineseUnits.length} 单元 / ${chars.length} 字 / ${term.poems.length} 首诗；英语 ${term.englishUnits.length} 单元 / ${words.length} 词；拼读 ${term.phonics.length} 卡`,
  )
}
