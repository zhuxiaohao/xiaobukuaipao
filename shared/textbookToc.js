// =========================================================================
// 教材目录（TOC）：闯关地图的唯一结构依据
// - 结构对照官方电子课本目录（2026-12-19 核对），手工维护、随课本修订更新
// - 这里只管「有哪些章节、什么顺序、什么类型」；出题素材默认由 curriculum 提供
// - 没有写字表素材的条目（我上学了 / 快乐读书吧 / 天地人）在条目上直接带 chars，
//   由 TOC 自带认读字出题，保证课本目录里每一关都可玩（2026-12-20 R-03）
//
// item.kind 约定：
//   语文：lesson 课文 | garden 语文园地 | pinyin 汉语拼音课 | prose/reading 认读板块（自带 chars）
//   数学：章节 kind 对应 utils/challenge.js 的出题器
//   英语：unit 单元 | revision 复习关（from 列出混合的单元 id）
// =========================================================================

import { ENGINE_CHALLENGE_TOC } from './engineChallengeToc.js'

const BASE_TEXTBOOK_TOC = {
  g1_s1: {
    chinese: {
      groups: [
        {
          id: 'pre',
          title: '我上学了',
          items: [
            { id: 'pre_l1', title: '我是中国人', kind: 'prose', chars: ['我', '是', '中', '国', '人'] },
            { id: 'pre_l2', title: '我爱我们的祖国', kind: 'prose', chars: ['我', '爱', '们', '的', '祖', '国'] },
            { id: 'pre_l3', title: '我是小学生', kind: 'prose', chars: ['我', '是', '小', '学', '生'] },
            { id: 'pre_l4', title: '我爱学语文', kind: 'prose', chars: ['我', '爱', '学', '语', '文'] },
          ],
        },
        {
          id: 'u1',
          title: '第一单元 · 识字',
          items: [
            { id: 'u1_l1', title: '1 天地人', kind: 'lesson', chars: ['天', '地', '人', '你', '我', '他'] },
            { id: 'u1_l2', title: '2 金木水火土', kind: 'lesson' },
            { id: 'u1_l3', title: '3 口耳目手足', kind: 'lesson' },
            { id: 'u1_l4', title: '4 日月山川', kind: 'lesson' },
            { id: 'u1_garden', title: '语文园地一', kind: 'garden' },
            { id: 'u1_reading', title: '快乐读书吧', kind: 'reading', chars: ['快', '乐', '读', '书', '吧'] },
          ],
        },
        {
          id: 'u2',
          title: '第二单元 · 汉语拼音',
          items: [
            { id: 'u2_l1', title: '1 a o e', kind: 'pinyin', letters: ['a', 'o', 'e'], category: '韵母' },
            { id: 'u2_l2', title: '2 i u ü', kind: 'pinyin', letters: ['i', 'u', 'ü'], category: '韵母' },
            { id: 'u2_l3', title: '3 b p m f', kind: 'pinyin', letters: ['b', 'p', 'm', 'f'], category: '声母' },
            { id: 'u2_l4', title: '4 d t n l', kind: 'pinyin', letters: ['d', 't', 'n', 'l'], category: '声母' },
            { id: 'u2_garden', title: '语文园地二', kind: 'garden' },
          ],
        },
        {
          id: 'u3',
          title: '第三单元 · 汉语拼音',
          items: [
            { id: 'u3_l1', title: '5 g k h', kind: 'pinyin', letters: ['g', 'k', 'h'], category: '声母' },
            { id: 'u3_l2', title: '6 j q x', kind: 'pinyin', letters: ['j', 'q', 'x'], category: '声母' },
            { id: 'u3_l3', title: '7 z c s', kind: 'pinyin', letters: ['z', 'c', 's'], category: '声母' },
            { id: 'u3_l4', title: '8 zh ch sh r', kind: 'pinyin', letters: ['zh', 'ch', 'sh', 'r'], category: '声母' },
            { id: 'u3_l5', title: '9 y w', kind: 'pinyin', letters: ['y', 'w'], category: '声母' },
            { id: 'u3_garden', title: '语文园地三', kind: 'garden' },
          ],
        },
        {
          id: 'u4',
          title: '第四单元 · 汉语拼音',
          items: [
            { id: 'u4_l1', title: '10 ai ei ui', kind: 'pinyin', letters: ['ai', 'ei', 'ui'], category: '韵母' },
            { id: 'u4_l2', title: '11 ao ou iu', kind: 'pinyin', letters: ['ao', 'ou', 'iu'], category: '韵母' },
            { id: 'u4_l3', title: '12 ie üe er', kind: 'pinyin', letters: ['ie', 'üe', 'er'], category: '韵母' },
            { id: 'u4_l4', title: '13 an en in un ün', kind: 'pinyin', letters: ['an', 'en', 'in', 'un', 'ün'], category: '韵母' },
            { id: 'u4_l5', title: '14 ang eng ing ong', kind: 'pinyin', letters: ['ang', 'eng', 'ing', 'ong'], category: '韵母' },
            { id: 'u4_garden', title: '语文园地四', kind: 'garden' },
          ],
        },
        {
          id: 'u5',
          title: '第五单元 · 阅读',
          items: [
            { id: 'u5_l1', title: '1 秋天', kind: 'lesson' },
            { id: 'u5_l2', title: '2 江南', kind: 'lesson' },
            { id: 'u5_l3', title: '3 雪地里的小画家', kind: 'lesson' },
            { id: 'u5_l4', title: '4 四季', kind: 'lesson' },
            { id: 'u5_garden', title: '语文园地五', kind: 'garden' },
          ],
        },
        {
          id: 'u6',
          title: '第六单元 · 识字',
          items: [
            { id: 'u6_l1', title: '5 对韵歌', kind: 'lesson' },
            { id: 'u6_l2', title: '6 日月明', kind: 'lesson' },
            { id: 'u6_l3', title: '7 小书包', kind: 'lesson' },
            { id: 'u6_l4', title: '8 升国旗', kind: 'lesson' },
            { id: 'u6_garden', title: '语文园地六', kind: 'garden' },
          ],
        },
        {
          id: 'u7',
          title: '第七单元 · 阅读',
          items: [
            { id: 'u7_l1', title: '5 小小的船', kind: 'lesson' },
            { id: 'u7_l2', title: '6 影子', kind: 'lesson' },
            { id: 'u7_l3', title: '7 两件宝', kind: 'lesson' },
            { id: 'u7_garden', title: '语文园地七', kind: 'garden' },
          ],
        },
        {
          id: 'u8',
          title: '第八单元 · 阅读',
          items: [
            { id: 'u8_l1', title: '8 比尾巴', kind: 'lesson' },
            { id: 'u8_l2', title: '9 乌鸦喝水', kind: 'lesson' },
            { id: 'u8_l3', title: '10 雨点儿', kind: 'lesson' },
            { id: 'u8_garden', title: '语文园地八', kind: 'garden' },
          ],
        },
      ],
    },
    math: {
      title: '人教版 · 一年级上册',
      chapters: [
        { id: 'm0', group: '数学游戏', title: '数一数与比多少', kind: 'math_game' },

        { id: 'm1', group: '第一单元 5以内数的认识和加、减法', title: '1~5 的认识与比大小', kind: 'add5_compare' },
        { id: 'm1_2', group: '第一单元 5以内数的认识和加、减法', title: '第几与分与合', kind: 'add5_split' },
        { id: 'm1_3', group: '第一单元 5以内数的认识和加、减法', title: '5 以内加法', kind: 'add5_plus' },
        { id: 'm1_4', group: '第一单元 5以内数的认识和加、减法', title: '5 以内减法与 0', kind: 'add5_minus' },

        { id: 'm2', group: '第二单元 6~10的认识和加、减法', title: '6~10 的认识与顺序', kind: 'add10_compare' },
        { id: 'm2_2', group: '第二单元 6~10的认识和加、减法', title: '6~10 的分与合', kind: 'add10_split' },
        { id: 'm2_3', group: '第二单元 6~10的认识和加、减法', title: '10 以内加减法', kind: 'add10' },
        { id: 'm2_4', group: '第二单元 6~10的认识和加、减法', title: '连加、连减与混合', kind: 'add10_chain' },

        { id: 'm3', group: '第三单元 认识立体图形', title: '认识立体图形', kind: 'shape3d' },
        { id: 'm3_2', group: '第三单元 认识立体图形', title: '滚动与叠放小挑战', kind: 'shape3d_roll' },

        { id: 'm4', group: '第四单元 11~20的认识', title: '11~20 的数数与组成', kind: 'count20' },
        { id: 'm4_2', group: '第四单元 11~20的认识', title: '数序与比大小', kind: 'count20_order' },
        { id: 'm4_3', group: '第四单元 11~20的认识', title: '10 加几与十几加减', kind: 'count20_add' },

        { id: 'm5', group: '第五单元 20以内的进位加法', title: '9 加几（凑十法）', kind: 'carry9' },
        { id: 'm5_2', group: '第五单元 20以内的进位加法', title: '8、7、6 加几', kind: 'carry876' },
        { id: 'm5_3', group: '第五单元 20以内的进位加法', title: '5、4、3、2 加几', kind: 'carry5432' },
        { id: 'm5_4', group: '第五单元 20以内的进位加法', title: '20 以内进位综合练', kind: 'carry20' },

        { id: 'm6', group: '总复习', title: '复习与关联（一）', kind: 'math_review1' },
        { id: 'm6_2', group: '总复习', title: '复习与关联（二）', kind: 'math_review1' },
        { id: 'm6_3', group: '总复习', title: '复习与关联（综合）', kind: 'math_review1' },
      ],
    },
    english: {
      title: '人教新起点 1A',
      units: [
        { id: 'starter', title: 'Starter', kind: 'unit' },
        { id: 'u1', title: 'Unit 1 School', kind: 'unit' },
        { id: 'u2', title: 'Unit 2 Face', kind: 'unit' },
        { id: 'u3', title: 'Unit 3 Animals', kind: 'unit' },
        { id: 'r1', title: 'Revision 1', kind: 'revision', from: ['starter', 'u1', 'u2', 'u3'] },
        { id: 'u4', title: 'Unit 4 Numbers', kind: 'unit' },
        { id: 'u5', title: 'Unit 5 Colours', kind: 'unit' },
        { id: 'u6', title: 'Unit 6 Fruit', kind: 'unit' },
        { id: 'r2', title: 'Revision 2', kind: 'revision', from: ['u4', 'u5', 'u6'] },
      ],
    },
    poemRefs: {
      江南: '第五单元 第 2 课',
    },
  },

  g1_s2: {
    chinese: {
      groups: [
        {
          id: 'u1',
          title: '第一单元 · 识字',
          items: [
            { id: 'u1_l1', title: '1 春夏秋冬', kind: 'lesson' },
            { id: 'u1_l2', title: '2 姓氏歌', kind: 'lesson' },
            { id: 'u1_l3', title: '3 小青蛙', kind: 'lesson' },
            { id: 'u1_l4', title: '4 猜字谜', kind: 'lesson' },
            { id: 'u1_garden', title: '语文园地一', kind: 'garden' },
            { id: 'u1_reading', title: '快乐读书吧', kind: 'reading', chars: ['快', '乐', '读', '书', '吧'] },
          ],
        },
        {
          id: 'u2',
          title: '第二单元 · 阅读',
          items: [
            { id: 'u2_l1', title: '1 热爱中国共产党', kind: 'lesson' },
            { id: 'u2_l2', title: '2 吃水不忘挖井人', kind: 'lesson' },
            { id: 'u2_l3', title: '3 我多想去看看', kind: 'lesson' },
            { id: 'u2_garden', title: '语文园地二', kind: 'garden' },
          ],
        },
        {
          id: 'u3',
          title: '第三单元 · 阅读',
          items: [
            { id: 'u3_l1', title: '4 小公鸡和小鸭子', kind: 'lesson' },
            { id: 'u3_l2', title: '5 树和喜鹊', kind: 'lesson' },
            { id: 'u3_l3', title: '6 怎么都快乐', kind: 'lesson' },
            { id: 'u3_garden', title: '语文园地三', kind: 'garden' },
          ],
        },
        {
          id: 'u4',
          title: '第四单元 · 阅读',
          items: [
            { id: 'u4_l1', title: '7 静夜思', kind: 'lesson' },
            { id: 'u4_l2', title: '8 夜色', kind: 'lesson' },
            { id: 'u4_l3', title: '9 端午粽', kind: 'lesson' },
            { id: 'u4_garden', title: '语文园地四', kind: 'garden' },
          ],
        },
        {
          id: 'u5',
          title: '第五单元 · 识字',
          items: [
            { id: 'u5_l1', title: '5 动物儿歌', kind: 'lesson' },
            { id: 'u5_l2', title: '6 古对今', kind: 'lesson' },
            { id: 'u5_l3', title: '7 操场上', kind: 'lesson' },
            { id: 'u5_l4', title: '8 人之初', kind: 'lesson' },
            { id: 'u5_garden', title: '语文园地五', kind: 'garden' },
          ],
        },
        {
          id: 'u6',
          title: '第六单元 · 阅读',
          items: [
            { id: 'u6_l1', title: '10 古诗二首（池上·小池）', kind: 'lesson' },
            { id: 'u6_l2', title: '11 浪花', kind: 'lesson' },
            { id: 'u6_l3', title: '12 荷叶圆圆', kind: 'lesson' },
            { id: 'u6_l4', title: '13 要下雨了', kind: 'lesson' },
            { id: 'u6_garden', title: '语文园地六', kind: 'garden' },
          ],
        },
        {
          id: 'u7',
          title: '第七单元 · 阅读',
          items: [
            { id: 'u7_l1', title: '14 文具的家', kind: 'lesson' },
            { id: 'u7_l2', title: '15 一分钟', kind: 'lesson' },
            { id: 'u7_l3', title: '16 动物王国开大会', kind: 'lesson' },
            { id: 'u7_l4', title: '17 小猴子下山', kind: 'lesson' },
            { id: 'u7_garden', title: '语文园地七', kind: 'garden' },
          ],
        },
        {
          id: 'u8',
          title: '第八单元 · 阅读',
          items: [
            { id: 'u8_l1', title: '18 棉花姑娘', kind: 'lesson' },
            { id: 'u8_l2', title: '19 咕咚', kind: 'lesson' },
            { id: 'u8_l3', title: '20 小壁虎借尾巴', kind: 'lesson' },
            { id: 'u8_garden', title: '语文园地八', kind: 'garden' },
          ],
        },
      ],
    },
    math: {
      title: '人教版 · 一年级下册',
      chapters: [
        { id: 'm1', group: '第一单元 认识平面图形', title: '认识长方形/正方形/圆/三角', kind: 'shape2d' },
        { id: 'm1_2', group: '第一单元 认识平面图形', title: '图形拼一拼挑战', kind: 'shape2d' },

        { id: 'm2', group: '第二单元 20以内的退位减法', title: '十几减 9（破十法）', kind: 'borrow20' },
        { id: 'm2_2', group: '第二单元 20以内的退位减法', title: '十几减 8、7、6', kind: 'borrow20' },
        { id: 'm2_3', group: '第二单元 20以内的退位减法', title: '退位减法综合练', kind: 'borrow20' },

        { id: 'm3', group: '第三单元 100以内数的认识', title: '数数与数的组成', kind: 'count100' },
        { id: 'm3_2', group: '第三单元 100以内数的认识', title: '数的顺序与比大小', kind: 'count100' },

        { id: 'm4', group: '第四单元 100以内的口算加、减法', title: '整十数加减整十数', kind: 'oral100' },
        { id: 'm4_2', group: '第四单元 100以内的口算加、减法', title: '两位数加减一位数', kind: 'oral100' },
        { id: 'm4_3', group: '第四单元 100以内的口算加、减法', title: '100 以内口算综合', kind: 'oral100' },

        { id: 'm5', group: '第五单元 100以内的笔算加、减法', title: '不进位加法与不退位减法', kind: 'written100' },
        { id: 'm5_2', group: '第五单元 100以内的笔算加、减法', title: '进位与退位笔算挑战', kind: 'written100' },

        { id: 'm6', group: '第六单元 数量间的加减关系', title: '比多比少问题', kind: 'relation' },
        { id: 'm6_2', group: '第六单元 数量间的加减关系', title: '解决实际应用题', kind: 'relation' },

        { id: 'm7', group: '欢乐购物街（认识人民币）', title: '认识元、角、分', kind: 'rmb' },
        { id: 'm7_2', group: '欢乐购物街（认识人民币）', title: '小小购物算账', kind: 'rmb' },

        { id: 'm8', group: '第七单元 复习与关联', title: '复习与关联（一）', kind: 'math_review2' },
        { id: 'm8_2', group: '第七单元 复习与关联', title: '复习与关联（综合）', kind: 'math_review2' },
      ],
    },
    english: {
      title: '人教新起点 1B',
      units: [
        { id: 'u1', title: 'Unit 1 Classroom', kind: 'unit' },
        { id: 'u2', title: 'Unit 2 Room', kind: 'unit' },
        { id: 'u3', title: 'Unit 3 Toys', kind: 'unit' },
        { id: 'r1', title: 'Revision 1', kind: 'revision', from: ['u1', 'u2', 'u3'] },
        { id: 'u4', title: 'Unit 4 Food', kind: 'unit' },
        { id: 'u5', title: 'Unit 5 Drink', kind: 'unit' },
        { id: 'u6', title: 'Unit 6 Clothes', kind: 'unit' },
        { id: 'r2', title: 'Revision 2', kind: 'revision', from: ['u4', 'u5', 'u6'] },
      ],
    },
    poemRefs: {
      静夜思: '第四单元 第 7 课',
      池上: '第六单元 第 10 课 古诗二首',
      小池: '第六单元 第 10 课 古诗二首',
    },
  },

  // 二年级上册：语文统编版 2024/2025 秋修订版（第 4 课彩虹 / 第 5 课去外婆家 / 第 6 课数星星的孩子，
  // 第六单元刘胡兰、第七单元江雪、第八单元称赞·快乐的小河）；数学人教版 2025 秋新版
  // （分类与整理 / 1~6 表内乘除法 / 厘米和米 / 7~9 表内乘除法，删除旧版 100 以内加减、角、认识时间）；
  // 英语人教新起点 2A。目录来源见 scripts/build_g2_data.mjs 头部注释（2026-12-21 核对）。
  g2_s1: {
    chinese: {
      groups: [
        {
          id: 'u1', title: '第一单元 · 阅读', items: [
            { id: 'u1_l1', title: '1 小蝌蚪找妈妈', kind: 'lesson' },
            { id: 'u1_l2', title: '2 我是什么', kind: 'lesson' },
            { id: 'u1_l3', title: '3 植物妈妈有办法', kind: 'lesson' },
            { id: 'u1_garden', title: '语文园地一', kind: 'garden' },
            { id: 'u1_reading', title: '快乐读书吧·读读童话故事', kind: 'reading', chars: ['快', '乐', '读', '童', '话', '书'] },
          ],
        },
        {
          id: 'u2', title: '第二单元 · 识字', items: [
            { id: 'u2_l1', title: '1 场景歌', kind: 'lesson' },
            { id: 'u2_l2', title: '2 树之歌', kind: 'lesson' },
            { id: 'u2_l3', title: '3 拍手歌', kind: 'lesson' },
            { id: 'u2_l4', title: '4 田家四季歌', kind: 'lesson' },
            { id: 'u2_garden', title: '语文园地二', kind: 'garden' },
          ],
        },
        {
          id: 'u3', title: '第三单元 · 阅读', items: [
            { id: 'u3_l1', title: '4 彩虹', kind: 'lesson' },
            { id: 'u3_l2', title: '5 去外婆家', kind: 'lesson' },
            { id: 'u3_l3', title: '6 数星星的孩子', kind: 'lesson' },
            { id: 'u3_garden', title: '语文园地三', kind: 'garden' },
          ],
        },
        {
          id: 'u4', title: '第四单元 · 阅读', items: [
            { id: 'u4_l1', title: '7 古诗二首（登鹳雀楼·望庐山瀑布）', kind: 'lesson' },
            { id: 'u4_l2', title: '8 黄山奇石', kind: 'lesson' },
            { id: 'u4_l3', title: '9 日月潭', kind: 'lesson' },
            { id: 'u4_l4', title: '10 葡萄沟', kind: 'lesson' },
            { id: 'u4_garden', title: '语文园地四', kind: 'garden' },
          ],
        },
        {
          id: 'u5', title: '第五单元 · 阅读', items: [
            { id: 'u5_l1', title: '11 坐井观天', kind: 'lesson' },
            { id: 'u5_l2', title: '12 寒号鸟', kind: 'lesson' },
            { id: 'u5_l3', title: '13 我要的是葫芦', kind: 'lesson' },
            { id: 'u5_garden', title: '语文园地五', kind: 'garden' },
          ],
        },
        {
          id: 'u6', title: '第六单元 · 阅读', items: [
            { id: 'u6_l1', title: '14 八角楼上', kind: 'lesson' },
            { id: 'u6_l2', title: '15 朱德的扁担', kind: 'lesson' },
            { id: 'u6_l3', title: '16 难忘的泼水节', kind: 'lesson' },
            { id: 'u6_l4', title: '17 刘胡兰', kind: 'lesson' },
            { id: 'u6_garden', title: '语文园地六', kind: 'garden' },
          ],
        },
        {
          id: 'u7', title: '第七单元 · 阅读', items: [
            { id: 'u7_l1', title: '18 古诗二首（江雪·敕勒歌）', kind: 'lesson' },
            { id: 'u7_l2', title: '19 雾在哪里', kind: 'lesson' },
            { id: 'u7_l3', title: '20 雪孩子', kind: 'lesson' },
            { id: 'u7_garden', title: '语文园地七', kind: 'garden' },
          ],
        },
        {
          id: 'u8', title: '第八单元 · 阅读', items: [
            { id: 'u8_l1', title: '21 称赞', kind: 'lesson' },
            { id: 'u8_l2', title: '22 纸船和风筝', kind: 'lesson' },
            { id: 'u8_l3', title: '23 快乐的小河', kind: 'lesson' },
            { id: 'u8_garden', title: '语文园地八', kind: 'garden' },
          ],
        },
      ],
    },
    math: {
      title: '人教版 · 二年级上册（2025 秋新版）',
      chapters: [
        { id: 'm1', group: '第一单元 分类与整理', title: '按标准分类', kind: 'classify' },
        { id: 'm1_2', group: '第一单元 分类与整理', title: '逐层分类与统计', kind: 'classify' },

        { id: 'm2', group: '第二单元 1~6的表内乘法', title: '乘法的初步认识', kind: 'mul16' },
        { id: 'm2_2', group: '第二单元 1~6的表内乘法', title: '2、3、4 的乘法口诀', kind: 'mul16' },
        { id: 'm2_3', group: '第二单元 1~6的表内乘法', title: '5、6 的乘法口诀', kind: 'mul16' },

        { id: 'm3', group: '第三单元 1~6的表内除法', title: '平均分与除法认识', kind: 'div16' },
        { id: 'm3_2', group: '第三单元 1~6的表内除法', title: '用 2~6 口诀求商', kind: 'div16' },
        { id: 'm3_3', group: '第三单元 1~6的表内除法', title: '除法应用小挑战', kind: 'div16' },

        { id: 'm4', group: '第四单元 厘米和米', title: '认识厘米和米', kind: 'length' },
        { id: 'm4_2', group: '第四单元 厘米和米', title: '长度估测与换算', kind: 'length' },

        { id: 'm5', group: '综合与实践 校园小导游', title: '认识东、南、西、北', kind: 'direction' },
        { id: 'm5_2', group: '综合与实践 校园小导游', title: '路线与方向小挑战', kind: 'direction' },

        { id: 'm6', group: '综合与实践 身体上的尺子', title: '拃、步、庹的测量', kind: 'bodyruler' },

        { id: 'm7', group: '第五单元 7~9的表内乘、除法', title: '7、8 的乘除法', kind: 'muldiv79' },
        { id: 'm7_2', group: '第五单元 7~9的表内乘、除法', title: '9 的乘除法', kind: 'muldiv79' },
        { id: 'm7_3', group: '第五单元 7~9的表内乘、除法', title: '乘除法综合练', kind: 'muldiv79' },

        { id: 'm8', group: '第六单元 复习与关联', title: '复习与关联（一）', kind: 'math_review3' },
        { id: 'm8_2', group: '第六单元 复习与关联', title: '复习与关联（综合）', kind: 'math_review3' },
      ],
    },
    english: {
      title: '人教新起点 2A',
      units: [
        { id: 'u1', title: 'Unit 1 My family', kind: 'unit' },
        { id: 'u2', title: 'Unit 2 Boys and Girls', kind: 'unit' },
        { id: 'u3', title: 'Unit 3 My friends', kind: 'unit' },
        { id: 'u4', title: 'Unit 4 In the community', kind: 'unit' },
        { id: 'u5', title: 'Unit 5 In the park', kind: 'unit' },
        { id: 'u6', title: 'Unit 6 Happy holidays', kind: 'unit' },
      ],
    },
    poemRefs: {
      登鹳雀楼: '第四单元 第 7 课 古诗二首',
      望庐山瀑布: '第四单元 第 7 课 古诗二首',
      江雪: '第七单元 第 18 课 古诗二首',
      敕勒歌: '第七单元 第 18 课 古诗二首',
      梅花: '第一单元 语文园地一 日积月累',
      小儿垂钓: '第三单元 语文园地三 日积月累',
      夜宿山寺: '第七单元 语文园地七 日积月累',
    },
  },
}

// 合并参数化引擎关卡目录（g2_s2 ~ g6_s2），与人工核对的旧 3 册目录保持同一接口
export const TEXTBOOK_TOC = { ...BASE_TEXTBOOK_TOC, ...ENGINE_CHALLENGE_TOC }

export function getTextbookToc(termId) {
  return TEXTBOOK_TOC[termId] || null
}
