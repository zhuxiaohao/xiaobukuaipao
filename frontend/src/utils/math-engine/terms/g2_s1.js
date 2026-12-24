// =========================================================================
// 二年级上册（g2_s1）参数化 Templates：人教版 2024 审定 · 6 单元共 24 个
// 蓝图来源：人教版 2024 秋版二年级上册数学目录（分类与整理 / 1~6 表内乘除法 /
//           厘米和米 / 7~9 表内乘除法 / 复习与关联，含校园小导游·身体上的尺子）
// =========================================================================
import { defineTemplate, buildQ, slotInterAndAnswer as S, choiceInterAndAnswer as C } from '../templateFactory.js'

const TERM = 'g2_s1'
const tpl = (unit, suffix, difficulty, section, methodTip, build, tags = []) =>
  defineTemplate({ id: `${TERM}_u${unit}_${suffix}`, termId: TERM, unit, difficulty, section, methodTip, tags, build })

const numSlot = (ans, extra = {}) => S([ans], { keyboardType: 'digits', matchMode: 'exact', ...extra })
const ITEMS = [
  { name: '苹果', emoji: '🍎', cat: '水果' },
  { name: '香蕉', emoji: '🍌', cat: '水果' },
  { name: '草莓', emoji: '🍓', cat: '水果' },
  { name: '铅笔', emoji: '✏️', cat: '文具' },
  { name: '橡皮', emoji: '🧽', cat: '文具' },
  { name: '尺子', emoji: '📏', cat: '文具' },
  { name: '小猫', emoji: '🐱', cat: '动物' },
  { name: '小狗', emoji: '🐶', cat: '动物' },
  { name: '小兔', emoji: '🐰', cat: '动物' },
]

export const termConfig = {
  termId: TERM,
  label: '二年级上',
  presets: { quick: 6, standard: 10, challenge: 15 },
  midtermCount: 16,
  finalCount: 24,
  units: [
    { unit: 1, icon: '🗂️', title: '分类与整理', desc: '按标准分类、逐层分类与统计表', color: 'rose' },
    { unit: 2, icon: '✖️', title: '1~6的表内乘法', desc: '乘法初步认识、2~6 的乘法口诀与乘加乘减', color: 'amber' },
    { unit: 3, icon: '➗', title: '1~6的表内除法', desc: '平均分、除法含义与用口诀求商', color: 'emerald' },
    { unit: 4, icon: '📏', title: '厘米和米', desc: '量长度、单位换算、线段与身体上的尺子', color: 'sky' },
    { unit: 5, icon: '🔢', title: '7~9的表内乘、除法', desc: '7、8、9 的乘法口诀与求商', color: 'indigo' },
    { unit: 6, icon: '🧭', title: '复习与关联', desc: '表内乘除、长度估测与校园小导游', color: 'violet' },
  ],
  templates: [
    // ---------------- U1 分类与整理 ----------------
    tpl(1, 'classify_count', 1, '按标准分类后统计数量', '先看清分类标准，逐个数出每一类，再数出总数', (ctx) => {
      const cats = ctx.pickUnique(['水果', '文具', '动物'], 2)
      const picks = []
      for (const c of cats) {
        const pool = ITEMS.filter((x) => x.cat === c)
        picks.push(...ctx.shuffle(pool).slice(0, ctx.ri(1, 2)))
      }
      const chosen = ctx.shuffle(picks)
      const target = ctx.pick(chosen)
      const count = chosen.filter((x) => x.cat === target.cat).length
      return buildQ(ctx, {
        title: `把 ${chosen.map((x) => x.emoji).join(' ')} 按「水果/文具/动物」分类，其中「${target.cat}」有几件？`,
        key: `${chosen.map((x) => x.name).join(',')}:${target.cat}`,
        ...numSlot(count, { unitSuffix: '件' }),
        explanation: `${target.cat}类有 ${count} 件（${chosen.filter((x) => x.cat === target.cat).map((x) => x.name).join('、')}）。`,
        steps: ['按类别逐个归类', `数出「${target.cat}」共 ${count} 件`],
      })
    }, ['classify']),

    tpl(1, 'classify_diff', 2, '分类统计后比较两类相差数', '分别数出两类数量，再用大数减小数求相差', (ctx) => {
      const cats = ctx.pickUnique(['水果', '文具', '动物'], 2)
      const [c1, c2] = cats
      const n1 = ctx.ri(2, 5)
      const n2 = ctx.ri(1, 5)
      const e1 = ITEMS.find((x) => x.cat === c1).emoji
      const e2 = ITEMS.find((x) => x.cat === c2).emoji
      const askWhich = ctx.rng() < 0.4
      if (askWhich) {
        const correct = n1 > n2 ? c1 : n1 < n2 ? c2 : '一样多'
        return buildQ(ctx, {
          title: `整理物品：${e1.repeat(n1)} 属于${c1}，${e2.repeat(n2)} 属于${c2}。哪一类数量更多？`,
          key: `which:${c1}:${n1}:${c2}:${n2}`,
          ...C(correct, [c1, c2, '一样多'].filter((x) => x !== correct), ctx.rng),
          explanation: `${c1}有 ${n1} 件，${c2}有 ${n2} 件，所以${correct}。`,
          steps: [`数出 ${c1} ${n1} 件、${c2} ${n2} 件`, '比较大小'],
        })
      }
      const ans = Math.abs(n1 - n2)
      return buildQ(ctx, {
        title: `${c1}有 ${n1} 件，${c2}有 ${n2} 件，两类相差几件？`,
        key: `diff:${c1}:${n1}:${c2}:${n2}`,
        ...numSlot(ans, { unitSuffix: '件' }),
        explanation: `相差 ${Math.max(n1, n2)} - ${Math.min(n1, n2)} = ${ans} 件。`,
        steps: ['分别数出两类数量', `大数减小数：${ans}`],
      })
    }, ['classify']),

    tpl(1, 'classify_table', 2, '逐层分类与统计表求合计', '横向看组别、纵向看类别，合计用加法', (ctx) => {
      const [c1, c2] = ctx.pickUnique(['水果', '文具', '动物'], 2)
      const a = ctx.ri(2, 6)
      const b = ctx.ri(2, 6)
      const ans = a + b
      return buildQ(ctx, {
        title: `分类统计表：${c1} ${a} 件，${c2} ${b} 件。两类一共有多少件？`,
        key: `${c1}:${a}:${c2}:${b}`,
        ...numSlot(ans, { unitSuffix: '件' }),
        visual: { component: 'DataChartSVG', props: { mode: 'double_table', title: '物品分类统计表', categories: [c1, c2], series: [{ name: '数量', values: [a, b] }], showTotal: true, unit: '件' } },
        explanation: `${a} + ${b} = ${ans} 件。`,
        steps: ['从统计表读出两类数量', `求合计：${a} + ${b} = ${ans}`],
      })
    }, ['classify', 'table']),

    tpl(1, 'classify_standard', 1, '分类标准辨析', '同一组物品按不同标准分，结果可能不同', (ctx) => {
      const a = ctx.pick(ITEMS.filter((x) => x.cat === '水果'))
      const b = ctx.pick(ITEMS.filter((x) => x.cat === '动物'))
      const c = ctx.pick(ITEMS.filter((x) => x.cat === '文具'))
      const correct = ctx.pick(['按用途分', '按颜色分', '按大小分'])
      return buildQ(ctx, {
        title: `${a.emoji}、${b.emoji}、${c.emoji} 要分成「能吃」和「不能吃」两类，这是按什么标准分的？`,
        key: `${a.name}:${b.name}:${c.name}:${correct}`,
        ...C(correct, ['按用途分', '按颜色分', '按大小分', '按形状分'].filter((x) => x !== correct), ctx.rng),
        explanation: `「能吃」和「不能吃」是按物品能否食用（用途）来分的，即${correct}。`,
        steps: ['观察两组的名称', '判断分类依据', `答案是「${correct}」`],
      })
    }, ['classify']),

    // ---------------- U2 1~6的表内乘法 ----------------
    tpl(2, 'mul_meaning', 1, '乘法初步认识（几个几相加）', '求几个相同加数的和，用乘法更简便：个数 × 每份数', (ctx) => {
      const groups = ctx.ri(2, 6)
      const each = ctx.ri(2, 6)
      const e = ctx.pick(['🍎', '⭐', '🐟', '🧁', '🎈'])
      const ans = groups * each
      return buildQ(ctx, {
        title: `每盘放 ${each} 个 ${e}，有 ${groups} 盘，一共多少个？用乘法算式表示并算出结果。`,
        key: `${groups}:${each}:${e}`,
        ...numSlot(ans, { unitSuffix: '个' }),
        explanation: `${groups} 个 ${each} 相加 = ${each} × ${groups} = ${ans} 个。`,
        steps: ['这是求 ' + groups + ' 个 ' + each + ' 相加', `列乘法：${each} × ${groups} = ${ans}`],
      })
    }, ['multiplication']),

    tpl(2, 'mul_table26', 1, '2~6 的乘法口诀求积', '背口诀：几几得几，交换两个因数积不变', (ctx) => {
      const a = ctx.ri(2, 6)
      const b = ctx.ri(2, 6)
      const ans = a * b
      return buildQ(ctx, {
        title: `${a} × ${b} = ?`,
        key: `${a}:${b}`,
        ...numSlot(ans),
        explanation: `口诀「${Math.min(a, b)}${Math.max(a, b)}${ans < 10 ? '得' : ''}${ans}」，所以 ${a} × ${b} = ${ans}。`,
        steps: [`想口诀：${Math.min(a, b)} 和 ${Math.max(a, b)} 相乘`, `积是 ${ans}`],
      })
    }, ['multiplication']),

    tpl(2, 'mul_missing26', 2, '乘法口诀填未知因数', '想口诀：几和已知数相乘得积', (ctx) => {
      const a = ctx.ri(2, 6)
      const b = ctx.ri(2, 6)
      const ans = ctx.rng() < 0.5 ? a : b
      const known = ans === a ? b : a
      const prod = a * b
      return buildQ(ctx, {
        title: `□ × ${known} = ${prod}，□ 里填几？`,
        key: `${ans}:${known}:${prod}`,
        ...numSlot(ans),
        explanation: `想口诀：${ans} × ${known} = ${prod}，所以 □ = ${ans}。`,
        steps: [`积是 ${prod}，一个因数是 ${known}`, `用口诀反推另一个因数 ${ans}`],
      })
    }, ['multiplication']),

    tpl(2, 'mul_add_sub', 2, '乘加、乘减两步计算', '先算乘法（几个几），再加减多出或少了的部分', (ctx) => {
      const a = ctx.ri(2, 6)
      const b = ctx.ri(2, 6)
      const extra = ctx.ri(1, a - 1)
      const isAdd = ctx.rng() < 0.5
      const prod = a * b
      const ans = isAdd ? prod + extra : prod - extra
      const expr = `${a} × ${b} ${isAdd ? '+' : '-'} ${extra}`
      return buildQ(ctx, {
        title: `算一算：${expr} = ?`,
        key: `${expr}:${ans}`,
        ...numSlot(ans),
        explanation: `先算乘法 ${a} × ${b} = ${prod}，再${isAdd ? '加' : '减'} ${extra} 得 ${ans}。`,
        steps: ['乘加乘减先算乘法', `${a} × ${b} = ${prod}`, `${prod} ${isAdd ? '+' : '-'} ${extra} = ${ans}`],
      })
    }, ['multiplication']),

    // ---------------- U3 1~6的表内除法 ----------------
    tpl(3, 'div_equal_groups', 1, '平均分：按份数求每份数', '总数 ÷ 份数 = 每份数', (ctx) => {
      const groups = ctx.ri(2, 6)
      const each = ctx.ri(2, 6)
      const total = groups * each
      const e = ctx.pick(['🍎', '🍓', '⭐', '🎈', '🧁'])
      return buildQ(ctx, {
        title: `把 ${total} 个 ${e} 平均分给 ${groups} 个小朋友，每人分到几个？`,
        key: `${total}:${groups}:${e}`,
        ...numSlot(each, { unitSuffix: '个' }),
        explanation: `${total} ÷ ${groups} = ${each}，每人分到 ${each} 个。`,
        steps: ['平均分用除法', `列式：${total} ÷ ${groups} = ${each}`],
      })
    }, ['division']),

    tpl(3, 'div_group_count', 1, '平均分：按每份数求份数', '总数 ÷ 每份数 = 份数', (ctx) => {
      const groups = ctx.ri(2, 6)
      const each = ctx.ri(2, 6)
      const total = groups * each
      return buildQ(ctx, {
        title: `${total} 个气球，每 ${each} 个扎成一束，可以扎成几束？`,
        key: `${total}:${each}`,
        ...numSlot(groups, { unitSuffix: '束' }),
        explanation: `${total} ÷ ${each} = ${groups}，可以扎 ${groups} 束。`,
        steps: ['求包含几个每份数用除法', `列式：${total} ÷ ${each} = ${groups}`],
      })
    }, ['division']),

    tpl(3, 'div_quote26', 1, '用 2~6 的乘法口诀求商', '想：除数和几相乘等于被除数，商就是几', (ctx) => {
      const b = ctx.ri(2, 6)
      const q = ctx.ri(2, 6)
      const a = b * q
      return buildQ(ctx, {
        title: `${a} ÷ ${b} = ?`,
        key: `${a}:${b}`,
        ...numSlot(q),
        explanation: `想口诀：${b} × ${q} = ${a}，所以 ${a} ÷ ${b} = ${q}。`,
        steps: [`想 ${b} 乘几得 ${a}`, `因为 ${b} × ${q} = ${a}，商是 ${q}`],
      })
    }, ['division']),

    tpl(3, 'div_missing', 2, '除法算式填未知数', '被除数 = 除数 × 商；除数 = 被除数 ÷ 商', (ctx) => {
      const b = ctx.ri(2, 6)
      const q = ctx.ri(2, 6)
      const a = b * q
      const which = ctx.pick(['dividend', 'divisor', 'quotient'])
      if (which === 'dividend') {
        return buildQ(ctx, {
          title: `□ ÷ ${b} = ${q}，□ 里填几？`,
          key: `${which}:${a}:${b}:${q}`,
          ...numSlot(a),
          explanation: `□ = ${b} × ${q} = ${a}。`,
          steps: ['被除数 = 除数 × 商', `${b} × ${q} = ${a}`],
        })
      }
      if (which === 'divisor') {
        return buildQ(ctx, {
          title: `${a} ÷ □ = ${q}，□ 里填几？`,
          key: `${which}:${a}:${b}:${q}`,
          ...numSlot(b),
          explanation: `□ = ${a} ÷ ${q} = ${b}。`,
          steps: ['除数 = 被除数 ÷ 商', `${a} ÷ ${q} = ${b}`],
        })
      }
      return buildQ(ctx, {
        title: `${a} ÷ ${b} = □，□ 里填几？`,
        key: `${which}:${a}:${b}:${q}`,
        ...numSlot(q),
        explanation: `□ = ${a} ÷ ${b} = ${q}。`,
        steps: ['想口诀求商', `${a} ÷ ${b} = ${q}`],
      })
    }, ['division']),

    // ---------------- U4 厘米和米 ----------------
    tpl(4, 'len_unit_choice', 1, '长度单位厘米与米的选择', '量铅笔、橡皮用厘米；量教室、操场用米', (ctx) => {
      const small = ctx.pick(['铅笔的长', '橡皮的长', '数学书的宽', '课桌的高', '手指的宽度'])
      const big = ctx.pick(['教室的长', '操场的长', '旗杆的高', '黑板的长', '跑道的长'])
      const askSmall = ctx.rng() < 0.5
      const obj = askSmall ? small : big
      const correct = askSmall ? '厘米' : '米'
      return buildQ(ctx, {
        title: `计量「${obj}」，用哪个长度单位比较合适？`,
        key: `${obj}:${correct}`,
        ...C(correct, ['厘米', '米'], ctx.rng),
        explanation: `${obj}属于${askSmall ? '较短' : '较长'}的物体，用「${correct}」作单位合适。`,
        steps: ['先估计物体的长短', '较短用厘米，较长用米', `选「${correct}」`],
      })
    }, ['measurement']),

    tpl(4, 'len_convert', 1, '米与厘米的换算', '1 米 = 100 厘米；米化厘米乘 100，厘米化米除以 100', (ctx) => {
      const m = ctx.ri(2, 9)
      const cm = m * 100
      const toCm = ctx.rng() < 0.5
      return buildQ(ctx, {
        title: toCm ? `${m} 米 = （  ）厘米` : `${cm} 厘米 = （  ）米`,
        key: `${m}:${toCm ? 'm2cm' : 'cm2m'}`,
        ...numSlot(toCm ? cm : m, { unitSuffix: toCm ? '厘米' : '米' }),
        explanation: `1 米 = 100 厘米，所以 ${toCm ? `${m} 米 = ${cm} 厘米` : `${cm} 厘米 = ${m} 米`}。`,
        steps: ['记住进率：1 米 = 100 厘米', toCm ? `${m} × 100 = ${cm}` : `${cm} ÷ 100 = ${m}`],
      })
    }, ['measurement']),

    tpl(4, 'len_compare', 2, '长度大小比较（含不同单位）', '先统一单位再比较，1 米 = 100 厘米', (ctx) => {
      const m = ctx.ri(1, 5)
      const cm = ctx.ri(10, 490)
      const leftCm = m * 100
      const correct = leftCm > cm ? '>' : leftCm < cm ? '<' : '='
      return buildQ(ctx, {
        title: `${m} 米 ○ ${cm} 厘米，○ 里填什么？`,
        key: `${m}:${cm}`,
        ...C(correct, ['>', '<', '='].filter((x) => x !== correct), ctx.rng),
        explanation: `${m} 米 = ${leftCm} 厘米，${leftCm} ${correct} ${cm}，所以填「${correct}」。`,
        steps: ['把米化成厘米：' + leftCm, `比较 ${leftCm} 和 ${cm}`],
      })
    }, ['measurement', 'compare']),

    tpl(4, 'len_sub_add', 2, '线段长度加减与身体尺子估测', '同单位才能直接相加减；1 米 = 100 厘米', (ctx) => {
      const a = ctx.ri(20, 90)
      const b = ctx.ri(5, a - 5)
      const ans = a - b
      const who = ctx.pick(['小明', '小红', '乐乐', '天天'])
      return buildQ(ctx, {
        title: `${who}用拃量一根彩带，量了 ${a} 厘米，剪掉 ${b} 厘米后还剩多少厘米？`,
        key: `${a}:${b}:${who}`,
        ...numSlot(ans, { unitSuffix: '厘米' }),
        explanation: `${a} - ${b} = ${ans} 厘米。`,
        steps: ['求剩下用减法', `列式：${a} - ${b} = ${ans}`],
      })
    }, ['measurement', 'word']),

    // ---------------- U5 7~9的表内乘、除法 ----------------
    tpl(5, 'mul_table79', 1, '7、8、9 的乘法口诀求积', '熟记 7、8、9 的口诀，交换因数积不变', (ctx) => {
      const a = ctx.ri(7, 9)
      const b = ctx.ri(2, 9)
      const ans = a * b
      return buildQ(ctx, {
        title: `${a} × ${b} = ?`,
        key: `${a}:${b}`,
        ...numSlot(ans),
        explanation: `口诀「${Math.min(a, b)}${Math.max(a, b)}${ans}」，${a} × ${b} = ${ans}。`,
        steps: ['想对应的乘法口诀', `积是 ${ans}`],
      })
    }, ['multiplication']),

    tpl(5, 'div_table79', 1, '用 7、8、9 的乘法口诀求商', '想：除数乘几等于被除数', (ctx) => {
      const b = ctx.ri(7, 9)
      const q = ctx.ri(2, 9)
      const a = b * q
      return buildQ(ctx, {
        title: `${a} ÷ ${b} = ?`,
        key: `${a}:${b}`,
        ...numSlot(q),
        explanation: `因为 ${b} × ${q} = ${a}，所以 ${a} ÷ ${b} = ${q}。`,
        steps: [`想 ${b} 乘几得 ${a}`, `商是 ${q}`],
      })
    }, ['division']),

    tpl(5, 'mul_div_family', 2, '一图四式：乘除法算式关系', '两个因数相乘得积，积除以一个因数得另一个因数', (ctx) => {
      const a = ctx.ri(2, 9)
      const b = ctx.ri(2, 9)
      const prod = a * b
      const askMul = ctx.rng() < 0.5
      if (askMul) {
        return buildQ(ctx, {
          title: `根据 ${a} × ${b} = ${prod}，写出另一道乘法算式：${b} × ${a} = ?`,
          key: `mul:${a}:${b}`,
          ...numSlot(prod),
          explanation: `交换两个因数，积不变，仍为 ${prod}。`,
          steps: ['乘法交换律：交换因数位置', `积仍是 ${prod}`],
        })
      }
      const divideBy = ctx.rng() < 0.5 ? a : b
      return buildQ(ctx, {
        title: `根据 ${a} × ${b} = ${prod}，算一算 ${prod} ÷ ${divideBy} = ?`,
        key: `div:${a}:${b}:${divideBy}`,
        ...numSlot(divideBy === a ? b : a),
        explanation: `积除以一个因数等于另一个因数：${prod} ÷ ${divideBy} = ${divideBy === a ? b : a}。`,
        steps: ['乘除法互逆', `结果是 ${divideBy === a ? b : a}`],
      })
    }, ['multiplication', 'division']),

    tpl(5, 'mul_div_word', 2, '7~9 表内乘除应用题', '先判断是求几个几（乘）还是平均分（除）', (ctx) => {
      const a = ctx.ri(7, 9)
      const b = ctx.ri(3, 9)
      const total = a * b
      const e = ctx.pick(['🍎', '⭐', '🎈', '📚', '🧁'])
      const isMul = ctx.rng() < 0.5
      if (isMul) {
        return buildQ(ctx, {
          title: `每盒装 ${a} 个 ${e}，装了 ${b} 盒，一共有多少个？`,
          key: `mul:${a}:${b}:${e}`,
          ...numSlot(total, { unitSuffix: '个' }),
          explanation: `求 ${b} 个 ${a} 相加：${a} × ${b} = ${total} 个。`,
          steps: ['求几个相同加数的和用乘法', `${a} × ${b} = ${total}`],
        })
      }
      return buildQ(ctx, {
        title: `把 ${total} 个 ${e} 平均装进 ${a} 个盒子，每盒装几个？`,
        key: `div:${a}:${b}:${e}`,
        ...numSlot(b, { unitSuffix: '个' }),
        explanation: `平均分用除法：${total} ÷ ${a} = ${b} 个。`,
        steps: ['平均分用除法', `${total} ÷ ${a} = ${b}`],
      })
    }, ['word']),

    // ---------------- U6 复习与关联 ----------------
    tpl(6, 'review_mixed', 2, '表内乘除混合两步运算', '按从左到右的顺序计算，先算第一步再算第二步', (ctx) => {
      const a = ctx.ri(2, 9)
      const b = ctx.ri(2, 9)
      const q = ctx.ri(2, 9)
      const prod = a * b
      const isMul = ctx.rng() < 0.5
      const expr = isMul ? `${a} × ${b} × ${q}` : `${prod} × ${q} ÷ ${b}`
      const ans = isMul ? prod * q : (prod * q) / b
      return buildQ(ctx, {
        title: `按从左到右的顺序计算：${expr} = ?`,
        key: `${expr}:${ans}`,
        ...numSlot(ans),
        explanation: `从左到右：${isMul ? `先算 ${a} × ${b} = ${prod}，再乘 ${q} 得 ${ans}` : `先算 ${prod} × ${q} = ${prod * q}，再除以 ${b} 得 ${ans}`}。`,
        steps: ['乘除同级，从左到右依次算', `结果为 ${ans}`],
      })
    }, ['review']),

    tpl(6, 'review_compare', 2, '乘除法算式大小比较', '先算出两边结果，再比较大小', (ctx) => {
      const a = ctx.ri(2, 9)
      const b = ctx.ri(2, 9)
      const c = ctx.ri(2, 9)
      const d = ctx.ri(2, 9)
      const left = a * b
      const right = c * d
      const correct = left > right ? '>' : left < right ? '<' : '='
      return buildQ(ctx, {
        title: `${a} × ${b} ○ ${c} × ${d}，○ 里填什么？`,
        key: `${a}:${b}:${c}:${d}`,
        ...C(correct, ['>', '<', '='].filter((x) => x !== correct), ctx.rng),
        explanation: `左边 = ${left}，右边 = ${right}，${left} ${correct} ${right}。`,
        steps: [`左边 ${a} × ${b} = ${left}`, `右边 ${c} × ${d} = ${right}`, `填「${correct}」`],
      })
    }, ['review', 'compare']),

    tpl(6, 'review_map', 3, '校园小导游：路线与方位综合', '看清方向和每段距离，按路线逐步定位', (ctx) => {
      const dirs = ['东', '南', '西', '北']
      const d1 = ctx.pick(dirs)
      const d2 = ctx.pick(dirs.filter((x) => x !== d1))
      const step1 = ctx.ri(2, 8)
      const step2 = ctx.ri(2, 8)
      const ans = step1 + step2
      return buildQ(ctx, {
        title: `校园小导游：从校门先向${d1}走 ${step1} 米到花坛，再向${d2}走 ${step2} 米到教学楼。两段一共走了多少米？`,
        key: `${d1}:${step1}:${d2}:${step2}`,
        ...numSlot(ans, { unitSuffix: '米' }),
        explanation: `两段路程相加：${step1} + ${step2} = ${ans} 米。`,
        steps: ['把两段路程合起来', `${step1} + ${step2} = ${ans} 米`],
      })
    }, ['review', 'word']),

    tpl(6, 'review_two_step', 3, '乘加乘减两步应用题（复习与关联）', '先算乘法求出几份的总数，再加减变化量', (ctx) => {
      const rows = ctx.ri(3, 8)
      const per = ctx.ri(3, 9)
      const extra = ctx.ri(1, per - 1)
      const isAdd = ctx.rng() < 0.5
      const base = rows * per
      const ans = isAdd ? base + extra : base - extra
      const e = ctx.pick(ITEMS).emoji
      return buildQ(ctx, {
        title: `摆了 ${rows} 行 ${e}，每行 ${per} 个，${isAdd ? `又添上 ${extra} 个` : `拿走 ${extra} 个`}，现在有多少个？`,
        key: `${rows}:${per}:${extra}:${isAdd ? 'a' : 's'}:${e}`,
        ...numSlot(ans, { unitSuffix: '个' }),
        explanation: `先算 ${rows} × ${per} = ${base} 个，再${isAdd ? '加' : '减'} ${extra} 得 ${ans} 个。`,
        steps: [`先算原来的总数：${rows} × ${per} = ${base}`, `再${isAdd ? '加' : '减'} ${extra}：${ans}`],
      })
    }, ['review', 'word']),
  ],
}
