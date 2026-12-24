// =========================================================================
// 一年级上册（g1_s1）参数化 Templates：人教版 2024 审定 · 数学游戏 + 6 单元共 28 个
// 蓝图来源：人教版 2024 秋版一年级上册数学目录（数学游戏 / 5以内 / 6~10 /
//           认识立体图形 / 11~20 / 20以内进位加法 / 复习与关联）
// =========================================================================
import { defineTemplate, buildQ, slotInterAndAnswer as S, choiceInterAndAnswer as C } from '../templateFactory.js'

const TERM = 'g1_s1'
const tpl = (unit, suffix, difficulty, section, methodTip, build, tags = []) =>
  defineTemplate({ id: `${TERM}_u${unit}_${suffix}`, termId: TERM, unit, difficulty, section, methodTip, tags, build })

const numSlot = (ans, extra = {}) => S([ans], { keyboardType: 'digits', matchMode: 'exact', ...extra })
const EMOJI = ['🍎', '🍌', '⭐', '🌸', '🐤', '🚗', '🍓', '🎈', '🐟', '🐰']
const ANIMALS = ['🐭', '🐰', '🐻', '🐼', '🐶', '🐱', '🦊', '🐸']

export const termConfig = {
  termId: TERM,
  label: '一年级上',
  presets: { quick: 6, standard: 10, challenge: 15 },
  midtermCount: 16,
  finalCount: 24,
  units: [
    { unit: 1, icon: '🎲', title: '数学游戏', desc: '数一数、比多少、上下前后与左右站位', color: 'rose' },
    { unit: 2, icon: '✋', title: '5以内数的认识和加、减法', desc: '比大小、第几、分与合、加减与 0', color: 'amber' },
    { unit: 3, icon: '🧸', title: '6~10的认识和加、减法', desc: '6~9 组成、10 的认识、连加连减与混合', color: 'emerald' },
    { unit: 4, icon: '🧊', title: '认识立体图形', desc: '长方体、正方体、圆柱、球与拼搭', color: 'cyan' },
    { unit: 5, icon: '🔢', title: '11~20的认识', desc: '10 的再认识、数位组成、简单加减与排队', color: 'sky' },
    { unit: 6, icon: '➕', title: '20以内的进位加法', desc: '9 加几、8/7/6 加几、5/4/3/2 加几与凑十法', color: 'indigo' },
    { unit: 7, icon: '🔗', title: '复习与关联', desc: '数与运算、数量关系、找规律与逆向填数', color: 'violet' },
  ],
  templates: [
    // ---------------- U1 数学游戏 ----------------
    tpl(1, 'count_emoji', 1, '数一数：数出图中物体的个数', '一个一个点数，边数边做记号，最后一个数就是总数', (ctx) => {
      const e = ctx.pick(EMOJI)
      const n = ctx.ri(2, 10)
      return buildQ(ctx, {
        title: `数一数：${e.repeat(n)} 一共有几个？`,
        key: `${e}:${n}`,
        ...numSlot(n, { unitSuffix: '个' }),
        explanation: `从左到右一个一个点数，共 ${n} 个。`,
        steps: ['按顺序点数，不重复也不遗漏', `最后一个数到 ${n}，所以一共 ${n} 个`],
      })
    }, ['count']),

    tpl(1, 'compare_more', 1, '一一对应比多少与相差数', '把两种物体一一配对，谁有剩余谁就多，多出的个数用减法', (ctx) => {
      const [e1, e2] = ctx.pickUnique(EMOJI, 2)
      const big = ctx.ri(3, 10)
      const small = ctx.ri(1, big - 1)
      const flip = ctx.rng() < 0.5
      const a = flip ? small : big
      const b = flip ? big : small
      const ans = big - small
      const askDiff = ctx.rng() < 0.6
      if (askDiff) {
        return buildQ(ctx, {
          title: `${e1.repeat(a)} 和 ${e2.repeat(b)}，${a > b ? e1 : e2} 比 ${a > b ? e2 : e1} 多几个？`,
          key: `diff:${e1}:${e2}:${a}:${b}`,
          ...numSlot(ans, { unitSuffix: '个' }),
          explanation: `一一对应后多出 ${ans} 个，也可用 ${big} - ${small} = ${ans}。`,
          steps: ['把两种物体一个对一个排好', `数出多出来的 ${ans} 个`, `列式：${big} - ${small} = ${ans}`],
        })
      }
      const correct = a > b ? `${e1}多` : `${e2}多`
      return buildQ(ctx, {
        title: `${e1.repeat(a)} 和 ${e2.repeat(b)}，哪一种多？`,
        key: `who:${e1}:${e2}:${a}:${b}`,
        ...C(correct, [`${e1}多`, `${e2}多`, '同样多'].filter((x) => x !== correct), ctx.rng),
        explanation: `${e1}有 ${a} 个，${e2}有 ${b} 个，${a} ${a > b ? '>' : '<'} ${b}，所以${correct}。`,
        steps: [`数出 ${e1} 有 ${a} 个、${e2} 有 ${b} 个`, `比较 ${a} 和 ${b}`, `结论：${correct}`],
      })
    }, ['compare']),

    tpl(1, 'position_order', 1, '第几与队列位置（含左右方向）', '先确定数数的方向（从左还是从右），再数到第几个', (ctx) => {
      const animals = ctx.shuffle(ANIMALS).slice(0, ctx.ri(4, 6))
      const fromRight = ctx.rng() < 0.5
      const idx = ctx.ri(1, animals.length)
      const posFromRight = animals.length - idx + 1
      const correct = animals[(fromRight ? posFromRight : idx) - 1]
      const dir = fromRight ? '右' : '左'
      return buildQ(ctx, {
        title: `小动物排队：${animals.join('')}。从${dir}边数第 ${fromRight ? posFromRight : idx} 个是谁？`,
        key: `${animals.join('')}:${dir}:${fromRight ? posFromRight : idx}`,
        ...C(correct, animals.filter((x) => x !== correct), ctx.rng),
        explanation: `从${dir}边开始数，第 ${fromRight ? posFromRight : idx} 个是「${correct}」。`,
        steps: [`确定从${dir}边数起`, `依次点数到第 ${fromRight ? posFromRight : idx} 个`, `对应的是「${correct}」`],
      })
    }, ['position']),

    tpl(1, 'position_updown', 1, '上下、前后、左右方位辨析', '先找准参照物，再判断谁在谁的哪一面', (ctx) => {
      const [a, b] = ctx.pickUnique(ANIMALS, 2)
      const rel = ctx.pick([
        { key: 'left', word: '左边', sym: '⬅️' },
        { key: 'right', word: '右边', sym: '➡️' },
      ])
      const correct = rel.key === 'left' ? `${b}${a}` : `${a}${b}`
      const wrong = rel.key === 'left' ? `${a}${b}` : `${b}${a}`
      return buildQ(ctx, {
        title: `${correct}，${a} 在 ${b} 的哪一面？`,
        key: `${a}:${b}:${rel.key}`,
        ...C(rel.word, [rel.key === 'left' ? '右边' : '左边', '上面', '下面'], ctx.rng),
        explanation: `以 ${b} 为参照，${a} 在 ${b} 的${rel.word}。`,
        steps: [`找到参照物 ${b}`, `看 ${a} 位于 ${b} 的${rel.word}`, `注意左右以观察者视角为准`],
      })
    }, ['position']),

    // ---------------- U2 5以内数的认识和加、减法 ----------------
    tpl(2, 'within5_compare', 1, '5 以内数的大小比较', '先数出两边各是几，再比较大小；一样多用等号', (ctx) => {
      const a = ctx.ri(0, 5)
      const b = ctx.ri(0, 5)
      const correct = a > b ? '>' : a < b ? '<' : '='
      const e1 = ctx.pick(EMOJI)
      const e2 = ctx.pick(EMOJI.filter((x) => x !== e1))
      return buildQ(ctx, {
        title: `${e1.repeat(a)} ${e1 === e2 ? '' : ''} ${a} ○ ${b} ${e2.repeat(b)}，○ 里填什么？`,
        key: `${a}:${b}:${e1}:${e2}`,
        ...C(correct, ['>', '<', '='].filter((x) => x !== correct), ctx.rng),
        explanation: `${a} ${correct} ${b}，所以 ○ 里填「${correct}」。`,
        steps: [`左边是 ${a}，右边是 ${b}`, `比较 ${a} 与 ${b}`, `填入「${correct}」`],
      })
    }, ['compare']),

    tpl(2, 'within5_order', 1, '5 以内数的顺序与最大最小', '按 0、1、2、3、4、5 的顺序排列，越往后越大', (ctx) => {
      const nums = ctx.pickUnique([0, 1, 2, 3, 4, 5], 4)
      const askMax = ctx.rng() < 0.5
      const ans = askMax ? Math.max(...nums) : Math.min(...nums)
      return buildQ(ctx, {
        title: `在 ${nums.join('、')} 中，${askMax ? '最大' : '最小'}的数是几？`,
        key: `${nums.join(',')}:${askMax ? 'max' : 'min'}`,
        ...numSlot(ans),
        explanation: `把 ${nums.join('、')} 按从小到大排列，${askMax ? '最大' : '最小'}的是 ${ans}。`,
        steps: ['把所有数按顺序排一排', `找出${askMax ? '最大' : '最小'}的数 ${ans}`],
      })
    }, ['number']),

    tpl(2, 'within5_split', 1, '5 以内数的分与合', '总数 = 左边 + 右边，已知总数和一边，用减法求另一边', (ctx) => {
      const total = ctx.ri(2, 5)
      const left = ctx.ri(1, total - 1)
      const right = total - left
      const e = ctx.pick(EMOJI)
      return buildQ(ctx, {
        title: `把 ${total} 个 ${e} 分成两堆，左边有 ${left} 个，右边有几个？`,
        key: `${total}:${left}:${e}`,
        ...numSlot(right, { unitSuffix: '个' }),
        explanation: `${total} 可以分成 ${left} 和 ${right}，因为 ${left} + ${right} = ${total}。`,
        steps: [`总数是 ${total}，已知一堆 ${left}`, `另一堆 = ${total} - ${left} = ${right}`],
      })
    }, ['split']),

    tpl(2, 'within5_addsub', 1, '5 以内加法与减法（含 0）', '加法把两部分合起来；减法从总数里去掉一部分', (ctx) => {
      const a = ctx.ri(0, 5)
      const b = ctx.ri(0, 5 - a)
      const isAdd = ctx.rng() < 0.55
      const ans = isAdd ? a + b : (() => {
        const total = ctx.ri(1, 5)
        const take = ctx.ri(0, total)
        return { total, take, val: total - take }
      })()
      if (isAdd) {
        return buildQ(ctx, {
          title: `${a} + ${b} = ?`,
          key: `add:${a}:${b}`,
          ...numSlot(a + b),
          explanation: `${a} 再添上 ${b} 个，合起来是 ${a + b}。`,
          steps: ['先记住第一个数 ' + a, `再往后数 ${b} 个`, `结果是 ${a + b}`],
        })
      }
      return buildQ(ctx, {
        title: `${ans.total} - ${ans.take} = ?`,
        key: `sub:${ans.total}:${ans.take}`,
        ...numSlot(ans.val),
        explanation: `从 ${ans.total} 里去掉 ${ans.take} 个，还剩 ${ans.val} 个。`,
        steps: [`总数是 ${ans.total}`, `拿走 ${ans.take} 个`, `还剩 ${ans.val} 个`],
      })
    }, ['arithmetic']),

    // ---------------- U3 6~10的认识和加、减法 ----------------
    tpl(3, 'within10_compose', 1, '6~10 的组成与分成', '先记住总数，再想「几和几合起来等于总数」', (ctx) => {
      const total = ctx.ri(6, 10)
      const first = ctx.ri(1, total - 1)
      const second = total - first
      return buildQ(ctx, {
        title: `${total} 可以分成 ${first} 和几？`,
        key: `${total}:${first}`,
        ...S([second], { keyboardType: 'digits', matchMode: 'exact', slotLabels: ['另一个数'] }),
        explanation: `因为 ${first} + ${second} = ${total}，所以 ${total} 可以分成 ${first} 和 ${second}。`,
        steps: [`总数是 ${total}`, `${total} - ${first} = ${second}`],
      })
    }, ['split']),

    tpl(3, 'within10_add', 1, '6~10 的加法（和不超过 10）', '用接着数或凑十的方法算出和', (ctx) => {
      const a = ctx.ri(1, 9)
      const b = ctx.ri(1, 10 - a)
      const e = ctx.pick(EMOJI)
      return buildQ(ctx, {
        title: `盘子里有 ${a} 个 ${e}，又放进 ${b} 个，现在一共有几个？`,
        key: `${a}:${b}:${e}`,
        ...numSlot(a + b, { unitSuffix: '个' }),
        explanation: `${a} + ${b} = ${a + b}，一共有 ${a + b} 个。`,
        steps: ['把两部分合起来用加法', `列式：${a} + ${b} = ${a + b}`],
      })
    }, ['arithmetic']),

    tpl(3, 'within10_sub', 1, '10 以内减法与看图列式', '从总数里去掉一部分，求剩下的一部分用减法', (ctx) => {
      const total = ctx.ri(4, 10)
      const take = ctx.ri(1, total)
      const e = ctx.pick(EMOJI)
      return buildQ(ctx, {
        title: `一共有 ${total} 个 ${e}，拿走了 ${take} 个，还剩几个？`,
        key: `${total}:${take}:${e}`,
        ...numSlot(total - take, { unitSuffix: '个' }),
        explanation: `${total} - ${take} = ${total - take}，还剩 ${total - take} 个。`,
        steps: ['求剩余用减法', `列式：${total} - ${take} = ${total - take}`],
      })
    }, ['arithmetic']),

    tpl(3, 'within10_chain', 2, '连加、连减与加减混合', '按从左到右的顺序一步一步算，每一步结果都不能小于 0', (ctx) => {
      const a = ctx.ri(2, 9)
      const b = ctx.ri(1, 10 - a)
      const c = ctx.ri(1, a + b)
      const addFirst = ctx.rng() < 0.5
      const expr = addFirst ? `${a} + ${b} - ${c}` : `${a + b} - ${b} + ${c}`
      const mid = addFirst ? a + b : a
      const ans = addFirst ? a + b - c : a + c
      return buildQ(ctx, {
        title: `算一算：${expr} = ?`,
        key: `${expr}:${ans}`,
        ...numSlot(ans),
        explanation: `从左往右算：${addFirst ? `先算 ${a} + ${b} = ${mid}，再算 ${mid} - ${c} = ${ans}` : `先算 ${a + b} - ${b} = ${mid}，再算 ${mid} + ${c} = ${ans}`}。`,
        steps: ['同级运算按从左到右的顺序', `第一步得到 ${mid}`, `第二步得到 ${ans}`],
      })
    }, ['arithmetic']),

    // ---------------- U4 认识立体图形 ----------------
    tpl(4, 'solid3d_feature', 1, '立体图形特征辨析', '长方体/正方体平平的面，圆柱能滚动也能站稳，球到处滚', (ctx) => {
      const items = [
        { name: '球', cue: '没有平平的面，往任何方向都能滚动' },
        { name: '圆柱', cue: '上下两个圆面平平的，侧着放能滚动' },
        { name: '正方体', cue: '6 个面都是大小相同的正方形' },
        { name: '长方体', cue: '6 个面都是长方形（也可能有两个正方形面）' },
      ]
      const item = ctx.pick(items)
      const decoys = items.filter((x) => x.name !== item.name).map((x) => x.name)
      return buildQ(ctx, {
        title: `「${item.cue}」说的是哪种立体图形？`,
        key: `${item.name}:${item.cue}`,
        ...C(item.name, decoys, ctx.rng),
        explanation: `${item.name}的特征：${item.cue}。`,
        steps: ['抓住「平面」「滚动」「面的形状」等关键词', `与四个选项逐一对照，选出 ${item.name}`],
      })
    }, ['geometry']),

    tpl(4, 'solid3d_count', 2, '数小正方体（含被遮住的底层）', '分层数：先数底层，再数上层，上层积木下面一定有支撑', (ctx) => {
      const l1 = ctx.ri(3, 6)
      const l2 = ctx.ri(1, Math.min(3, l1))
      const grid = [
        [[1, 1], [1, 1]],
        [[0, 0], [0, 0]],
      ]
      // 构造两层 2x2 网格，底层 l1 个、上层 l2 个且上层有支撑
      let cur = null
      for (let attempt = 0; attempt < 40; attempt++) {
        const g = [
          [[0, 0], [0, 0]],
          [[0, 0], [0, 0]],
        ]
        const base = []
        for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) base.push([y, x])
        const chosen = ctx.shuffle(base).slice(0, l1)
        chosen.forEach(([y, x]) => { g[0][y][x] = 1 })
        ctx.shuffle(chosen).slice(0, l2).forEach(([y, x]) => { g[1][y][x] = 1 })
        const cnt1 = g[0].flat().reduce((a, b) => a + b, 0)
        const cnt2 = g[1].flat().reduce((a, b) => a + b, 0)
        if (cnt1 === l1 && cnt2 === l2) { cur = { g, sig: JSON.stringify(g) }; break }
      }
      if (!cur) cur = { g: grid, sig: JSON.stringify(grid) }
      const ans = l1 + l2
      return buildQ(ctx, {
        title: '数一数，图中一共有几个小正方体？',
        key: `${cur.sig}`,
        visual: { component: 'IsometricCubesSVG', props: { grid: cur.g } },
        ...numSlot(ans, { unitSuffix: '个' }),
        explanation: `分层数：底层 ${l1} 个，上层 ${l2} 个，一共 ${l1} + ${l2} = ${ans} 个。`,
        steps: ['先数底层能看到和被压住的积木', `底层 ${l1} 个`, `上层 ${l2} 个，合计 ${ans} 个`],
      })
    }, ['geometry', 'count']),

    tpl(4, 'solid3d_stack', 1, '立体图形拼搭计数', '一层一层加：总数 = 第一层 + 第二层 + 第三层', (ctx) => {
      const l1 = ctx.ri(3, 8)
      const l2 = ctx.ri(1, l1 - 1)
      const l3 = ctx.rng() < 0.4 ? ctx.ri(1, l2) : 0
      const ans = l1 + l2 + l3
      return buildQ(ctx, {
        title: `用同样的小正方体搭积木：第一层放 ${l1} 个，第二层放 ${l2} 个${l3 ? `，第三层放 ${l3} 个` : ''}。一共用了几个？`,
        key: `${l1}:${l2}:${l3}`,
        ...numSlot(ans, { unitSuffix: '个' }),
        explanation: `分层相加：${l1} + ${l2}${l3 ? ` + ${l3}` : ''} = ${ans} 个。`,
        steps: ['每一层都要有下层支撑', `把各层个数相加：${ans}`],
      })
    }, ['geometry']),

    tpl(4, 'solid3d_roll', 1, '滚动与叠放小挑战', '球最容易滚；要堆得稳应选有平平大面的长方体或正方体', (ctx) => {
      const items = [
        { name: '球', canRoll: true, stable: false },
        { name: '圆柱', canRoll: true, stable: true },
        { name: '正方体', canRoll: false, stable: true },
        { name: '长方体', canRoll: false, stable: true },
      ]
      const askRoll = ctx.rng() < 0.5
      const correct = askRoll ? '球' : ctx.pick(['正方体', '长方体', '圆柱'])
      const scene = ctx.pick(['斜坡', '光滑桌面', '积木台', '滚梯'])
      const decoys = ctx.shuffle(items.map((x) => x.name).filter((x) => x !== correct)).slice(0, ctx.ri(2, 3))
      const prompt = askRoll
        ? `把下面哪种物体放在${scene}上最容易向各个方向滚下去？`
        : `在${scene}上把积木搭得又高又稳，下面哪种最适合放在最下面？`
      return buildQ(ctx, {
        title: prompt,
        key: `${askRoll ? 'roll' : 'stable'}:${correct}:${scene}:${decoys.join(',')}`,
        visual: { component: 'Solid3DSVG', props: { mode: 'cuboid', dims: { a: 4, b: 3, c: 2 } } },
        ...C(correct, decoys, ctx.rng),
        explanation: askRoll
          ? '球没有平平的面，向各个方向都容易滚动。'
          : `${correct}有平平的面，叠放时接触面大、最稳。`,
        steps: [askRoll ? '看谁没有平面、处处是曲面' : '看谁有平整的大面可以承重', `选出 ${correct}`],
      })
    }, ['geometry']),

    // ---------------- U5 11~20的认识 ----------------
    tpl(5, 'teens_compose', 1, '11~20 的数位组成（1 个十和几个一）', '十几 = 1 个十 + 几个一；20 = 2 个十', (ctx) => {
      const n = ctx.ri(11, 20)
      const tens = n === 20 ? 2 : 1
      const ones = n - tens * 10
      return buildQ(ctx, {
        title: `${n} 里面有 ${tens} 个十和几个一？`,
        key: `${n}:${tens}:${ones}`,
        ...S([ones], { keyboardType: 'digits', matchMode: 'exact', slotLabels: ['几个一'] }),
        explanation: `${n} = ${tens} 个十 + ${ones} 个一，所以有 ${ones} 个一。`,
        steps: [`十位上是 ${tens}，表示 ${tens} 个十`, `个位上是 ${ones}，表示 ${ones} 个一`],
      })
    }, ['number']),

    tpl(5, 'teens_between', 1, '20 以内数的顺序与相邻数', '相邻两数差 1；两个数之间有几个数用「大数 - 小数 - 1」', (ctx) => {
      const a = ctx.ri(10, 17)
      const b = ctx.ri(a + 2, 20)
      const askBetween = ctx.rng() < 0.5
      const ans = askBetween ? b - a - 1 : (ctx.rng() < 0.5 ? a + 1 : b - 1)
      const title = askBetween
        ? `${a} 和 ${b} 之间有几个数？`
        : (ans === a + 1 ? `与 ${a} 相邻的下一个数是几？` : `与 ${b} 相邻的前一个数是几？`)
      return buildQ(ctx, {
        title,
        key: `${a}:${b}:${askBetween ? 'between' : 'neighbor'}:${ans}`,
        ...numSlot(ans),
        explanation: askBetween
          ? `按顺序列出：${Array.from({ length: b - a - 1 }, (_, i) => a + 1 + i).join('、')}，共 ${ans} 个数。`
          : `相邻数相差 1，答案是 ${ans}。`,
        steps: ['按 10、11、12……20 的顺序想', `得到 ${ans}`],
      })
    }, ['number']),

    tpl(5, 'teens_add_sub', 1, '11~20 的简单加减法（不进位/不退位）', '十位不变，个位相加减', (ctx) => {
      const ten = 10
      const a = ctx.ri(1, 8)
      const b = ctx.ri(1, 9 - a)
      const isAdd = ctx.rng() < 0.5
      const expr = isAdd ? `${ten + a} + ${b}` : `${ten + a + b} - ${b}`
      const ans = isAdd ? ten + a + b : ten + a
      return buildQ(ctx, {
        title: `算一算：${expr} = ?`,
        key: `${expr}:${ans}`,
        ...numSlot(ans),
        explanation: `个位 ${isAdd ? `${a} + ${b} = ${a + b}` : `${a + b} - ${b} = ${a}`}，十位保持 1 个十，结果是 ${ans}。`,
        steps: ['把十几看成 1 个十和几个一', `只算个位，结果为 ${ans}`],
      })
    }, ['arithmetic']),

    tpl(5, 'teens_queue', 2, '排队问题（前后位置求总人数）', '从前面数和从后面数都包含自己，所以总人数 = 前数 + 后数 - 1', (ctx) => {
      const front = ctx.ri(3, 9)
      const back = ctx.ri(3, 9)
      const ans = front + back - 1
      return buildQ(ctx, {
        title: `小朋友排队，乐乐从前面数排第 ${front}，从后面数排第 ${back}，这一队一共有多少人？`,
        key: `${front}:${back}`,
        ...numSlot(ans, { unitSuffix: '人' }),
        explanation: `乐乐被数了两次，所以总人数 = ${front} + ${back} - 1 = ${ans} 人。`,
        steps: [`从前面数到乐乐有 ${front} 人`, `从后面数到乐乐有 ${back} 人`, `减去重复数的乐乐自己：${front} + ${back} - 1 = ${ans}`],
      })
    }, ['word']),

    // ---------------- U6 20以内的进位加法 ----------------
    tpl(6, 'carry9', 1, '9 加几（凑十法填空）', '看 9 差 1 凑成 10，把另一个数分成 1 和剩下的部分', (ctx) => {
      const a = ctx.ri(2, 9)
      const rest = a - 1
      const ans = 10 + rest
      const askSplit = ctx.rng() < 0.45
      if (askSplit) {
        return buildQ(ctx, {
          title: `9 + ${a} = 9 + 1 + □ = 10 + □，□ 里填几？`,
          key: `split:${a}`,
          ...numSlot(rest),
          explanation: `把 ${a} 分成 1 和 ${rest}，9 + 1 = 10，所以 □ 填 ${rest}。`,
          steps: ['9 差 1 就凑成 10', `把 ${a} 分成 1 和 ${rest}`, `10 + ${rest} = ${ans}`],
        })
      }
      return buildQ(ctx, {
        title: `9 + ${a} = ?`,
        key: `sum:${a}`,
        ...numSlot(ans),
        explanation: `凑十法：把 ${a} 分成 1 和 ${rest}，9 + 1 = 10，10 + ${rest} = ${ans}。`,
        steps: ['9 凑十需要 1', `${a} = 1 + ${rest}`, `10 + ${rest} = ${ans}`],
      })
    }, ['carry']),

    tpl(6, 'carry876', 1, '8、7、6 加几（凑十法）', '8 差 2、7 差 3、6 差 4 凑成 10，分拆另一个数', (ctx) => {
      const lead = ctx.pick([8, 7, 6])
      const need = 10 - lead
      const other = ctx.ri(need + 1, 9)
      const rest = other - need
      const ans = lead + other
      return buildQ(ctx, {
        title: `${lead} + ${other} = ?`,
        key: `${lead}:${other}`,
        ...numSlot(ans),
        explanation: `凑十法：${lead} 差 ${need} 凑成 10，把 ${other} 分成 ${need} 和 ${rest}，10 + ${rest} = ${ans}。`,
        steps: [`${lead} 凑十需要 ${need}`, `${other} = ${need} + ${rest}`, `10 + ${rest} = ${ans}`],
      })
    }, ['carry']),

    tpl(6, 'carry5432', 1, '5、4、3、2 加几（进位加法）', '把较小的数凑十或交换位置后凑十，结果都超过 10', (ctx) => {
      const lead = ctx.pick([5, 4, 3, 2])
      const other = ctx.ri(10 - lead + 1, 9)
      const ans = lead + other
      const e = ctx.pick(EMOJI)
      return buildQ(ctx, {
        title: `盒子里有 ${lead} 个 ${e}，盒外有 ${other} 个，一共有几个？`,
        key: `${lead}:${other}:${e}`,
        ...numSlot(ans, { unitSuffix: '个' }),
        explanation: `${lead} + ${other} = ${ans}，也可以用 big数 凑十：${other} + ${lead} = ${ans}。`,
        steps: ['求一共用加法', `列式：${lead} + ${other} = ${ans}`],
      })
    }, ['carry']),

    tpl(6, 'carry_word', 2, '20 以内进位加法应用题', '先找出两部分数量，再相加求总数', (ctx) => {
      const a = ctx.ri(6, 9)
      const b = ctx.ri(10 - a + 1, 9)
      const [e1, e2] = ctx.pickUnique(EMOJI, 2)
      const ans = a + b
      return buildQ(ctx, {
        title: `上午摘了 ${a} 个 ${e1}，下午摘了 ${b} 个 ${e2}，一共摘了多少个？`,
        key: `${a}:${b}:${e1}:${e2}`,
        ...numSlot(ans, { unitSuffix: '个' }),
        explanation: `上午和下午合起来：${a} + ${b} = ${ans} 个。`,
        steps: ['两部分合起来用加法', `列式：${a} + ${b} = ${ans}`],
      })
    }, ['word', 'carry']),

    // ---------------- U7 复习与关联 ----------------
    tpl(7, 'review_missing', 2, '填未知加数或被减数', '加法：未知加数 = 和 - 已知加数；减法：未知减数 = 被减数 - 差', (ctx) => {
      const a = ctx.ri(3, 9)
      const b = ctx.ri(2, 19 - a)
      const sum = a + b
      const isAdd = ctx.rng() < 0.5
      if (isAdd) {
        return buildQ(ctx, {
          title: `${a} + □ = ${sum}，□ 里填几？`,
          key: `add:${a}:${b}:${sum}`,
          ...numSlot(b),
          explanation: `□ = ${sum} - ${a} = ${b}。`,
          steps: ['求一个加数，用和减去另一个加数', `${sum} - ${a} = ${b}`],
        })
      }
      return buildQ(ctx, {
        title: `${sum} - □ = ${a}，□ 里填几？`,
        key: `sub:${sum}:${b}:${a}`,
        ...numSlot(b),
        explanation: `□ = ${sum} - ${a} = ${b}。`,
        steps: ['求减数，用被减数减去差', `${sum} - ${a} = ${b}`],
      })
    }, ['review']),

    tpl(7, 'review_compare_expr', 2, '算式大小比较', '先分别算出两边算式的结果，再比较大小', (ctx) => {
      const a = ctx.ri(2, 9)
      const b = ctx.ri(2, 9)
      const c = ctx.ri(2, 9)
      const d = ctx.ri(2, 9)
      const left = a + b
      const right = c + d
      const correct = left > right ? '>' : left < right ? '<' : '='
      return buildQ(ctx, {
        title: `${a} + ${b} ○ ${c} + ${d}，○ 里填什么？`,
        key: `${a}:${b}:${c}:${d}`,
        ...C(correct, ['>', '<', '='].filter((x) => x !== correct), ctx.rng),
        explanation: `左边 = ${a} + ${b} = ${left}，右边 = ${c} + ${d} = ${right}，${left} ${correct} ${right}。`,
        steps: [`先算左边：${left}`, `再算右边：${right}`, `比较得「${correct}」`],
      })
    }, ['review', 'compare']),

    tpl(7, 'review_pattern', 2, '按规律填数（等差数列）', '先看相邻两个数相差几，再接着往后或往前推', (ctx) => {
      const step = ctx.ri(1, 4)
      const asc = ctx.rng() < 0.65
      const start = asc ? ctx.ri(1, 8) : ctx.ri(14, 20)
      const d = asc ? step : -step
      const seq = [start, start + d, start + 2 * d, start + 3 * d, start + 4 * d]
      if (seq.some((x) => x < 0 || x > 20)) {
        return buildQ(ctx, {
          title: `${start}、${start + step}、${start + 2 * step}、□，按规律 □ 里填几？`,
          key: `fix:${start}:${step}`,
          ...numSlot(start + 3 * step),
          explanation: `每次增加 ${step}，所以填 ${start + 3 * step}。`,
          steps: [`相邻两数相差 ${step}`, `下一个数 = ${start + 2 * step} + ${step} = ${start + 3 * step}`],
        })
      }
      const hide = ctx.pick([3, 4])
      const shown = seq.map((v, i) => (i === hide ? '□' : String(v))).join('、')
      return buildQ(ctx, {
        title: `${shown}，按规律 □ 里填几？`,
        key: `${seq.join(',')}:${hide}`,
        ...numSlot(seq[hide]),
        explanation: `每次${d > 0 ? '增加' : '减少'} ${step}，□ 里应填 ${seq[hide]}。`,
        steps: [`发现规律：每次${d > 0 ? '加' : '减'} ${step}`, `推得 □ = ${seq[hide]}`],
      })
    }, ['review', 'pattern']),

    tpl(7, 'review_two_step', 3, '两步计算解决简单实际问题', '先算中间结果（剩下的或合起来的），再算最后的问题', (ctx) => {
      const start = ctx.ri(10, 18)
      const take = ctx.ri(2, start - 5)
      const add = ctx.ri(2, 9)
      const mid = start - take
      const ans = mid + add
      const e = ctx.pick(EMOJI)
      return buildQ(ctx, {
        title: `原来有 ${start} 个 ${e}，先拿走 ${take} 个，又买来 ${add} 个，现在有多少个？`,
        key: `${start}:${take}:${add}:${e}`,
        ...numSlot(ans, { unitSuffix: '个' }),
        explanation: `先算拿走后剩 ${start} - ${take} = ${mid} 个，再算 ${mid} + ${add} = ${ans} 个。`,
        steps: [`剩下的：${start} - ${take} = ${mid} 个`, `现在的：${mid} + ${add} = ${ans} 个`],
      })
    }, ['review', 'word']),
  ],
}
