// =========================================================================
// 二年级下册（g2_s2）参数化 Templates：6 单元 × 4 = 24 个
// 蓝图来源：doc/xiaobukuaipao_parametric_math_engine_agent_spec.md §3.2
// =========================================================================
import { defineTemplate, buildQ, slotInterAndAnswer as S, choiceInterAndAnswer as C } from '../templateFactory.js'

const TERM = 'g2_s2'
const tpl = (unit, suffix, difficulty, section, methodTip, build, tags = []) =>
  defineTemplate({ id: `${TERM}_u${unit}_${suffix}`, termId: TERM, unit, difficulty, section, methodTip, tags, build })

const CYCLE = [
  { name: '红色', icon: 'apple' },
  { name: '黄色', icon: 'star' },
  { name: '蓝色', icon: 'ball' },
  { name: '绿色', icon: 'peach' },
  { name: '橙色', icon: 'duck' },
]

export const termConfig = {
  termId: TERM,
  label: '二年级下',
  presets: { quick: 6, standard: 10, challenge: 15 },
  midtermCount: 16,
  finalCount: 24,
  units: [
    { unit: 1, icon: '⏰', title: '时、分、秒', desc: '几时几分、经过时间、单位换算与时刻表', color: 'rose' },
    { unit: 2, icon: '➗', title: '有余数的除法', desc: '商和余数、进一去尾、周期规律', color: 'amber' },
    { unit: 3, icon: '✨', title: '倍的认识与两步应用', desc: '倍数关系、乘加乘减、年龄与将错就错', color: 'emerald' },
    { unit: 4, icon: '🔢', title: '万以内数的认识', desc: '算盘读数、近似数、数字卡片与估算', color: 'sky' },
    { unit: 5, icon: '🧮', title: '三位数加减与推理', desc: '连续进退位、竖式谜、4×4 数独与逻辑', color: 'indigo' },
    { unit: 6, icon: '🎨', title: '数学连环画与综合实践', desc: '图文两步题、剪绳爬楼、等量代换与植树', color: 'orange' },
  ],
  templates: [
    // ---------------- U1 时、分、秒 ----------------
    tpl(1, 'clock_exact', 1, '认识几时几分', '时针刚走过几就是几时，分针走一大格是 5 分、一小格是 1 分', (ctx) => {
      const h = ctx.ri(1, 12)
      const step5 = ctx.rng() < 0.7
      const m = step5 ? ctx.ri(1, 11) * 5 : ctx.ri(1, 59)
      return buildQ(ctx, {
        title: '看钟面，现在的时刻是几时几分？（依次填时、分）',
        key: `${h}:${m}`,
        visual: { component: 'ClockSVG', props: { hour: h, minute: m } },
        ...S([h, m], { labels: ['时', '分'] }),
        explanation: `时针走过 ${h}，是 ${h} 时；分针指向 ${m} 分，所以是 ${h} 时 ${m} 分。`,
        steps: [`时针刚走过 ${h}，确定是 ${h} 时`, `分针读出 ${m} 分`, `合起来是 ${h}:${String(m).padStart(2, '0')}`],
      })
    }, ['clock']),

    tpl(1, 'elapsed_time', 2, '经过时间计算', '跨小时先补到整时，再加整时后的分钟数', (ctx) => {
      const h1 = ctx.ri(1, 10)
      const m1 = ctx.pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45])
      const dm = ctx.pick([15, 20, 25, 30, 35, 40, 45, 50])
      const total = h1 * 60 + m1 + dm
      const h2 = Math.floor(total / 60) % 12 || 12
      const m2 = total % 60
      const durH = Math.floor(dm / 60)
      const durM = dm % 60
      const askEnd = ctx.rng() < 0.5
      if (askEnd) {
        return buildQ(ctx, {
          title: `现在是 ${h1}:${String(m1).padStart(2, '0')}，经过 ${dm} 分钟后是几时几分？（填时、分）`,
          key: `end:${h1}:${m1}:${dm}`,
          visual: { component: 'ClockSVG', props: { hour: h1, minute: m1 } },
          ...S([h2, m2], { labels: ['时', '分'] }),
          explanation: `${h1}时${m1}分 + ${dm}分 = ${h2}时${m2}分。`,
          steps: [`先补到整时：还需 ${(60 - m1) % 60} 分`, `剩余 ${dm - (60 - m1) % 60} 分继续往后推`, `得到 ${h2} 时 ${m2} 分`],
        })
      }
      return buildQ(ctx, {
        title: `从 ${h1}:${String(m1).padStart(2, '0')} 到 ${h2}:${String(m2).padStart(2, '0')}，一共经过了多少时间？（填小时、分钟）`,
        key: `dur:${h1}:${m1}:${dm}`,
        visual: { component: 'ClockSVG', props: { hour: h2, minute: m2 } },
        ...S([durH, durM], { labels: ['小时', '分钟'] }),
        explanation: `从 ${h1}时${m1}分 到 ${h2}时${m2}分，共经过 ${dm} 分，即 ${durH} 小时 ${durM} 分。`,
        steps: [`先算到整时：${(60 - m1) % 60} 分`, `再加整时后的 ${m2} 分，共 ${dm} 分`, `${dm} 分 = ${durH} 小时 ${durM} 分`],
      })
    }, ['clock', 'elapsed']),

    tpl(1, 'time_unit', 1, '时分秒单位换算与比较', '先统一成较小单位（分或秒），再比大小', (ctx) => {
      const form = ctx.pick(['convert', 'compare'])
      if (form === 'convert') {
        const h = ctx.ri(1, 3)
        const m = ctx.ri(1, 59)
        const ans = 60 * h + m
        return buildQ(ctx, {
          title: `${h} 时 ${m} 分 = ( ? ) 分`,
          key: `conv:${h}:${m}`,
          ...S([ans], { unitSuffix: '分' }),
          explanation: `1 时 = 60 分，${h} 时 = ${60 * h} 分，再加 ${m} 分得 ${ans} 分。`,
          steps: [`1 时 = 60 分，${h} 时 = ${60 * h} 分`, `${60 * h} + ${m} = ${ans}（分）`],
        })
      }
      const h = ctx.ri(1, 2)
      const m = ctx.ri(5, 55)
      const left = 60 * h + m
      const right = left + ctx.pick([-15, -10, -5, 5, 10, 15])
      const op = left > right ? '>' : '<'
      return buildQ(ctx, {
        title: `${h} 时 ${m} 分 ○ ${right} 分，○ 里填 >、< 还是 =？`,
        key: `cmp:${h}:${m}:${right}`,
        ...S([op], { keyboardType: 'compare' }),
        explanation: `统一成分钟：${h} 时 ${m} 分 = ${left} 分，${left} ${op} ${right}，所以填「${op}」。`,
        steps: [`把 ${h} 时 ${m} 分换算成 ${left} 分`, `比较 ${left} 与 ${right}`, `应填「${op}」`],
      })
    }, ['unit_convert', 'clock']),

    tpl(1, 'schedule_infer', 3, '时刻表推理', '先读出钟面时刻，再对照时间段排除不在范围内的选项', (ctx) => {
      const starts = [8 * 60, 9 * 60 + ctx.ri(5, 20), 10 * 60 + ctx.ri(25, 40), 11 * 60 + ctx.ri(50, 55)]
      const events = ['做早操', '读绘本', '画画', '吃午饭']
      const slots = []
      for (let i = 0; i < 3; i++) {
        const from = starts[i]
        const to = starts[i + 1] - 5
        slots.push({ from, to, label: events[i] })
      }
      const chosen = ctx.ri(0, 2)
      const t = ctx.ri(slots[chosen].from + 2, slots[chosen].to - 2)
      const h = Math.floor(t / 60)
      const m = t % 60
      const correct = slots[chosen].label
      const decoys = slots.filter((_, i) => i !== chosen).map((s) => s.label).concat(['自由活动'])
      const ci = C(correct, decoys, ctx.rng)
      const tableText = slots.map((s) => `${String(Math.floor(s.from / 60)).padStart(2, '0')}:${String(s.from % 60).padStart(2, '0')}~${String(Math.floor(s.to / 60)).padStart(2, '0')}:${String(s.to % 60).padStart(2, '0')} ${s.label}`).join('；')
      return buildQ(ctx, {
        title: `时刻表：${tableText}。钟面显示的时刻，小步正在做什么？`,
        key: `${t}:${correct}:${tableText}`,
        visual: { component: 'ClockSVG', props: { hour: h, minute: m } },
        ...ci,
        explanation: `钟面是 ${h}:${String(m).padStart(2, '0')}，落在「${slots[chosen].label}」的时间段内。`,
        steps: ['读出钟面时刻', `对照时间表：${tableText}`, `该时刻属于「${correct}」`],
      })
    }, ['clock', 'schedule']),

    // ---------------- U2 有余数的除法 ----------------
    tpl(2, 'div_rem_basic', 1, '有余数的除法（商和余数）', '想除数的乘法口诀，积要最接近且小于被除数，余数必须比除数小', (ctx) => {
      const d = ctx.ri(3, 9)
      const q = ctx.ri(2, 9)
      const r = ctx.ri(1, d - 1)
      const N = d * q + r
      return buildQ(ctx, {
        title: `${N} ÷ ${d} = ( ? ) …… ( ? )（依次填商和余数）`,
        key: `${N}:${d}:${q}:${r}`,
        ...S([q, r], { labels: ['商', '余数'] }),
        explanation: `${d} × ${q} = ${d * q}，${N} - ${d * q} = ${r}，且 ${r} < ${d}。所以商是 ${q}，余数是 ${r}。`,
        steps: [`想 ${d} 的乘法口诀：${d} × ${q} = ${d * q} < ${N}`, `余数：${N} - ${d * q} = ${r}`, `检验 ${r} < ${d}`],
      })
    }, ['division', 'remainder']),

    tpl(2, 'max_rem_reverse', 2, '余数最大时求被除数', '余数最大比除数小 1，再用“商×除数+余数”算出被除数', (ctx) => {
      const d = ctx.ri(4, 9)
      const q = ctx.ri(3, 9)
      const rmax = d - 1
      const N = d * q + rmax
      const askN = ctx.rng() < 0.7
      if (askN) {
        return buildQ(ctx, {
          title: `在 □ ÷ ${d} = ${q} …… △ 中，余数最大时，被除数 □ 最大是多少？`,
          key: `N:${d}:${q}`,
          ...S([N]),
          explanation: `余数最大是 ${d} - 1 = ${rmax}，被除数 = 商 × 除数 + 余数 = ${q} × ${d} + ${rmax} = ${N}。`,
          steps: [`余数必须小于除数 ${d}，最大为 ${rmax}`, `被除数 = ${q} × ${d} + ${rmax} = ${N}`],
        })
      }
      return buildQ(ctx, {
        title: `在 ${N} ÷ ${d} = ${q} …… △ 中，余数 △ 最大是多少？`,
        key: `r:${d}:${q}`,
        ...S([rmax], { unitSuffix: '（余数）' }),
        explanation: `余数一定要比除数 ${d} 小，所以最大是 ${d} - 1 = ${rmax}。`,
        steps: ['余数 < 除数', `最大余数 = ${d} - 1 = ${rmax}`],
      })
    }, ['division', 'remainder', 'reverse_calc']),

    tpl(2, 'ceil_floor', 2, '租船“进一法”与买物“去尾法”', '坐船装车剩下的也要装，用“进一法”商+1；买东西钱不够用“去尾法”只取商', (ctx) => {
      const d = ctx.ri(3, 9)
      const q = ctx.ri(2, 8)
      const r = ctx.ri(1, d - 1)
      const N = d * q + r
      const boat = ctx.rng() < 0.5
      if (boat) {
        const ans = q + 1
        return buildQ(ctx, {
          title: `有 ${N} 名同学去划船，每条船最多坐 ${d} 人，至少需要租几条船？`,
          key: `boat:${N}:${d}`,
          ...S([ans], { unitSuffix: '条' }),
          explanation: `${N} ÷ ${d} = ${q}（条）…… ${r}（人），剩下的 ${r} 人也要坐船，所以共需 ${q} + 1 = ${ans} 条（进一法）。`,
          steps: [`${N} ÷ ${d} = ${q} …… ${r}`, `剩余 ${r} 人还需 1 条船`, `至少租 ${q} + 1 = ${ans} 条`],
        })
      }
      return buildQ(ctx, {
        title: `用 ${N} 元买每本 ${d} 元的练习本，最多可以买几本？`,
        key: `buy:${N}:${d}`,
        ...S([q], { unitSuffix: '本' }),
        explanation: `${N} ÷ ${d} = ${q}（本）…… ${r}（元），剩下的 ${r} 元不够再买 1 本，所以最多买 ${q} 本（去尾法）。`,
        steps: [`${N} ÷ ${d} = ${q} …… ${r}`, `余下 ${r} 元 < ${d} 元，不够再买一本`, `最多买 ${q} 本`],
      })
    }, ['division', 'ceil_floor']),

    tpl(2, 'cycle_pattern', 3, '周期规律问题（第 N 个是什么）', '先找一组有几个，用总数除以每组个数，看余数定位置，无余数看最后一个', (ctx) => {
      const p = ctx.ri(3, 5)
      const colors = ctx.shuffle(CYCLE).slice(0, p)
      const q = ctx.ri(4, 9)
      const r = ctx.ri(0, p - 1)
      const N = p * q + r
      const idx = r === 0 ? p - 1 : r - 1
      const correct = colors[idx].name
      const ci = C(correct, CYCLE.filter((c) => c.name !== correct).map((c) => c.name), ctx.rng)
      return buildQ(ctx, {
        title: `彩旗按「${colors.map((c) => c.name).join('、')}」的顺序不断重复排列，第 ${N} 面彩旗是什么颜色？`,
        key: `${N}:${p}:${colors.map((c) => c.name).join('')}:${correct}`,
        visual: { component: 'ShapeGroupSVG', props: { shapes: colors.map((c) => c.icon) } },
        ...ci,
        explanation: `一组有 ${p} 面，${N} ÷ ${p} = ${q}（组）…… ${r}（面），${r === 0 ? `没有余数，取每组最后一面：${correct}` : `余数是 ${r}，取第 ${r} 面：${correct}`}。`,
        steps: [`一组循环有 ${p} 面：${colors.map((c) => c.name).join('、')}`, `${N} ÷ ${p} = ${q} …… ${r}`, `余数为 ${r}，对应「${correct}」`],
      })
    }, ['pattern', 'division']),

    // ---------------- U3 倍的认识与乘除两步 ----------------
    tpl(3, 'mult_div_rel', 1, '倍的认识与乘除应用', '求一个数是另一个数的几倍用除法；求一个数的几倍是多少用乘法', (ctx) => {
      const a = ctx.ri(3, 9)
      const k = ctx.ri(2, 8)
      const total = a * k
      const askTimes = ctx.rng() < 0.5
      if (askTimes) {
        return buildQ(ctx, {
          title: `红花有 ${a} 朵，黄花有 ${total} 朵，黄花的朵数是红花的几倍？`,
          key: `times:${a}:${k}`,
          visual: {
            component: 'NumberLineSVG',
            props: { mode: 'segment', segments: 2, segmentLabels: [`红花 ${a}朵`, `黄花 ${total}朵`], totalLabel: '黄花是红花的 ? 倍' },
          },
          ...S([k], { unitSuffix: '倍' }),
          explanation: `求 ${total} 是 ${a} 的几倍，用除法：${total} ÷ ${a} = ${k}。`,
          steps: ['1 倍量是红花的朵数', `列式：${total} ÷ ${a} = ${k}（倍）`],
        })
      }
      return buildQ(ctx, {
        title: `红花有 ${a} 朵，黄花的朵数是红花的 ${k} 倍，黄花有多少朵？`,
        key: `total:${a}:${k}`,
        visual: {
          component: 'NumberLineSVG',
          props: { mode: 'segment', segments: 2, segmentLabels: [`红花 ${a}朵`, `${k} 倍`], totalLabel: '黄花 ? 朵' },
        },
        ...S([total], { unitSuffix: '朵' }),
        explanation: `求 ${a} 的 ${k} 倍，用乘法：${a} × ${k} = ${total}（朵）。`,
        steps: [`求一个数的几倍用乘法`, `列式：${a} × ${k} = ${total}（朵）`],
      })
    }, ['multiple', 'word_problem']),

    tpl(3, 'two_step_mix', 2, '乘加/乘减/除加两步应用题', '先找中间隐藏问题，算出第一步再算第二步', (ctx) => {
      const k = ctx.ri(2, 6)
      const p = ctx.ri(3, 9)
      const c = ctx.ri(2, 9)
      const cost = k * p + c
      const askLeft = ctx.rng() < 0.5
      if (askLeft) {
        const money = cost + ctx.ri(3, 18)
        return buildQ(ctx, {
          title: `买 ${k} 支每支 ${p} 元的铅笔，又买一本 ${c} 元的本子，付了 ${money} 元，应找回多少元？`,
          key: `left:${k}:${p}:${c}:${money}`,
          ...S([money - cost], { unitSuffix: '元' }),
          explanation: `先算总价：${k} × ${p} + ${c} = ${cost}（元）；再算找回：${money} - ${cost} = ${money - cost}（元）。`,
          steps: [`铅笔共 ${k} × ${p} = ${k * p} 元`, `总价 ${k * p} + ${c} = ${cost} 元`, `找回 ${money} - ${cost} = ${money - cost} 元`],
        })
      }
      return buildQ(ctx, {
        title: `买 ${k} 支每支 ${p} 元的铅笔，又买一本 ${c} 元的本子，一共要付多少元？`,
        key: `cost:${k}:${p}:${c}`,
        ...S([cost], { unitSuffix: '元' }),
        explanation: `先算铅笔钱 ${k} × ${p} = ${k * p} 元，再加本子 ${c} 元，共 ${cost} 元。`,
        steps: [`第一步：${k} × ${p} = ${k * p}（元）`, `第二步：${k * p} + ${c} = ${cost}（元）`],
      })
    }, ['word_problem', 'two_step']),

    tpl(3, 'age_multiple', 3, '几年前/几年后年龄倍数问题', '每过一年，两人的年龄同时增加 1 岁，但年龄差永远不变', (ctx) => {
      const c = ctx.ri(4, 8)
      const k = ctx.ri(3, 5)
      const d = ctx.ri(1, 4)
      const past = ctx.rng() < 0.5
      const childNow = past ? c + d : c - d
      const momNow = past ? k * c + d : k * c - d
      const askMom = ctx.rng() < 0.7
      const ans = askMom ? momNow : childNow
      const when = past ? `${d} 年前` : `${d} 年后`
      return buildQ(ctx, {
        title: `${when}，妈妈的年龄是小步的 ${k} 倍，那时小步 ${c} 岁。今年${askMom ? '妈妈' : '小步'}多少岁？`,
        key: `${c}:${k}:${d}:${past ? 'past' : 'future'}:${askMom ? 'mom' : 'child'}`,
        ...S([ans], { unitSuffix: '岁' }),
        explanation: `${when}小步 ${c} 岁，妈妈 ${k} × ${c} = ${k * c} 岁；回到今年各加（减）${d} 岁：小步 ${childNow} 岁，妈妈 ${momNow} 岁。`,
        steps: [`${when}妈妈年龄：${k} × ${c} = ${k * c} 岁`, `今年两人各${past ? '加' : '减'} ${d} 岁`, `今年${askMom ? '妈妈' : '小步'} ${ans} 岁`],
      })
    }, ['age', 'multiple']),

    tpl(3, 'restore_wrong', 3, '将错就错（把除号看成减号）', '先按“错误的算法”倒推出原来的未知数，再按正确算式重新计算', (ctx) => {
      const d = ctx.ri(3, 9)
      const q = ctx.ri(3, 9)
      const A = d * q
      const wrong = A - d
      return buildQ(ctx, {
        title: `小步做题时，把「A ÷ ${d}」错看成了「A - ${d}」，算出的结果是 ${wrong}。正确的商是多少？`,
        key: `${A}:${d}:${q}`,
        ...S([q]),
        explanation: `先由错误算式还原 A = ${wrong} + ${d} = ${A}，再算正确商：${A} ÷ ${d} = ${q}。`,
        steps: [`将错就错求 A：${wrong} + ${d} = ${A}`, `按正确算法计算：${A} ÷ ${d} = ${q}`],
      })
    }, ['reverse_calc', 'word_problem']),

    // ---------------- U4 万以内数的认识 ----------------
    tpl(4, 'abacus_read', 1, '万以内数与算盘读数', '算盘上一颗上珠表示 5，一颗下珠表示 1，空档表示 0', (ctx) => {
      const digits = []
      for (let i = 0; i < 4; i++) digits.push(ctx.ri(0, 9))
      digits[0] = ctx.ri(1, 9)
      // 保证至少一位是 0，突出空档
      if (!digits.includes(0)) digits[ctx.ri(1, 3)] = 0
      const N = digits.join('')
      return buildQ(ctx, {
        title: '算盘上拨出的四位数是多少？',
        key: digits.join(''),
        visual: { component: 'AbacusAndCoinSVG', props: { mode: 'abacus', digits } },
        ...S([N]),
        explanation: `从千位到个位依次是 ${digits.join('、')}，所以这个数是 ${N}。`,
        steps: ['算盘上珠 1 颗代表 5，下珠 1 颗代表 1，靠梁计数', `逐档读出：千位 ${digits[0]}、百位 ${digits[1]}、十位 ${digits[2]}、个位 ${digits[3]}`, `组成四位数 ${N}`],
      })
    }, ['abacus', 'place_value']),

    tpl(4, 'approx_num', 2, '近似数（约是几千）', '看这个数离哪个整百或整千更近，相差越小越接近', (ctx) => {
      const T = ctx.ri(2, 9) * 1000
      const dists = ctx.shuffle([18, 42, 75, 120, 165]).slice(0, 4)
      const nums = dists.map((d) => T + (ctx.rng() < 0.5 ? d : -d))
      const best = nums[dists.indexOf(Math.min(...dists))]
      const decoys = nums.filter((n) => n !== best)
      const ci = C(best, decoys, ctx.rng)
      return buildQ(ctx, {
        title: `下面哪个数最接近 ${T}？`,
        key: `${T}:${nums.join(',')}:${best}`,
        ...ci,
        explanation: `${best} 与 ${T} 相差 ${Math.abs(best - T)}，差距最小，最接近 ${T}。`,
        steps: [`分别计算各数与 ${T} 的差`, `最小差是 ${Math.abs(best - T)}`, `所以 ${best} 最接近 ${T}`],
      })
    }, ['approx', 'number_sense']),

    tpl(4, 'digit_compose', 2, '用 4 张数字卡片组数', '组最大数从大到小排；组最小数把非零最小数放首位，其余从小到大排', (ctx) => {
      const nonzero = ctx.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3)
      const cards = [0, ...nonzero]
      const sortedDesc = [...nonzero].sort((a, b) => b - a)
      const sortedAsc = [...nonzero].sort((a, b) => a - b)
      const form = ctx.pick(['max', 'min', 'one_zero'])
      if (form === 'max') {
        const ans = Number(`${sortedDesc.join('')}0`)
        return buildQ(ctx, {
          title: `用 ${cards.join('、')} 这 4 张数字卡片，能组成的最大四位数是多少？`,
          key: `max:${cards.join('')}`,
          ...S([ans]),
          explanation: `从高位到低位按从大到小排列：${ans}。`,
          steps: ['最大数把大数字尽量放高位', `按 ${sortedDesc.join('')}、0 排列，得 ${ans}`],
        })
      }
      if (form === 'min') {
        const ans = Number(`${sortedAsc[0]}0${sortedAsc[1]}${sortedAsc[2]}`)
        return buildQ(ctx, {
          title: `用 ${cards.join('、')} 这 4 张数字卡片，能组成的最小四位数是多少？（0 不能在首位）`,
          key: `min:${cards.join('')}`,
          ...S([ans]),
          explanation: `千位放最小的非零数 ${sortedAsc[0]}，其余按从小到大排列：${ans}。`,
          steps: ['0 不能放首位，千位取最小非零数字', '其余位从小到大排列', `得 ${ans}`],
        })
      }
      const ans = Number(`${sortedDesc[0]}${sortedDesc[1]}0${sortedDesc[2]}`)
      return buildQ(ctx, {
        title: `用 ${cards.join('、')} 这 4 张数字卡片，组成的最大且只读一个“零”的四位数是多少？`,
        key: `one_zero:${cards.join('')}`,
        ...S([ans]),
        explanation: `0 放在末尾不读零，放在十位（或百位）才读一个零。要最大，把 0 放十位，其余从大到小排：${ans}。`,
        steps: ['0 在末尾不读，放在中间才读一个零', '要最大：千位百位放最大的两个数，0 放十位，个位放剩余数', `得 ${ans}`],
      })
    }, ['combinatorics', 'place_value']),

    tpl(4, 'hundred_calc', 2, '整百整千数加减与估算够不够', '问“够不够”往大估都够就一定够；往小估都不够就一定不够', (ctx) => {
      const p1 = ctx.ri(210, 680)
      const p2 = ctx.ri(210, 680)
      const sum = p1 + p2
      const enough = ctx.rng() < 0.5
      const B = enough ? sum + ctx.ri(40, 120) : sum - ctx.ri(40, 120)
      const correct = enough ? '够，还有剩余' : '不够，还差一些'
      const ci = C(correct, ['够，还有剩余', '不够，还差一些', '正好用完', '无法判断'].filter((x) => x !== correct), ctx.rng)
      return buildQ(ctx, {
        title: `妈妈带了 ${B} 元，想买 ${p1} 元的电饭煲和 ${p2} 元的水壶，钱够不够？`,
        key: `${p1}:${p2}:${B}:${correct}`,
        ...ci,
        explanation: `把 ${p1}、${p2} 往大估成 ${Math.ceil(p1 / 100) * 100} 与 ${Math.ceil(p2 / 100) * 100}，${enough ? '估算和仍小于预算，所以钱够' : '实际和已超过预算，所以钱不够'}（精确和为 ${sum} 元）。`,
        steps: [`估算：${Math.round(p1 / 100) * 100} + ${Math.round(p2 / 100) * 100} = ${Math.round(p1 / 100) * 100 + Math.round(p2 / 100) * 100} 元`, `精确计算：${p1} + ${p2} = ${sum} 元`, `与 ${B} 元比较，${correct}`],
      })
    }, ['estimate', 'money']),

    // ---------------- U5 三位数加减与推理 ----------------
    tpl(5, 'add_sub_3digit', 1, '三位数加减三位数（连续进退位）', '隔位退位减法：十位是 0 先向百位借 1 当 10，再借 1 给个位，十位剩 9', (ctx) => {
      const isAdd = ctx.rng() < 0.5
      if (isAdd) {
        const a = ctx.ri(256, 785)
        const b = ctx.ri(138, 899 - a)
        const ans = a + b
        return buildQ(ctx, {
          title: `列竖式计算：${a} + ${b} = ?`,
          key: `add:${a}:${b}`,
          visual: { component: 'VerticalAlgoSVG', props: { op: '+', top: a, bottom: b, result: '' } },
          ...S([ans]),
          explanation: `相同数位对齐，从个位加起：${a} + ${b} = ${ans}。`,
          steps: ['个位相加满十向十位进 1', '十位相加再加进位，满十向百位进 1', `得 ${ans}`],
        })
      }
      let a = ctx.ri(502, 998)
      let b = ctx.ri(168, a - 120)
      if (a % 100 < b % 100) a = Math.floor(a / 100) * 100 + ctx.ri(1, 8) * 10 + ctx.ri(0, b % 100 - 1)
      const ans = a - b
      return buildQ(ctx, {
        title: `列竖式计算：${a} - ${b} = ?`,
        key: `sub:${a}:${b}`,
        visual: { component: 'VerticalAlgoSVG', props: { op: '-', top: a, bottom: b, result: '' } },
        ...S([ans]),
        explanation: `相同数位对齐，从个位减起：${a} - ${b} = ${ans}。`,
        steps: ['个位不够减向十位借 1（十位为 0 时继续向百位借）', '逐位相减', `得 ${ans}`],
      })
    }, ['vertical_calc']),

    tpl(5, 'vertical_puzzle3', 3, '三位数竖式谜', '从个位或最高位找突破口，结合进退位逐位锁定', (ctx) => {
      const op = ctx.pick(['+', '-'])
      const a = ctx.ri(234, 786)
      const b = ctx.ri(123, 199)
      const result = op === '+' ? a + b : a - b
      const col = ctx.pick([0, 1, 2])
      const digit = Number(String(a)[2 - col])
      const shownA = String(a).split('').map((ch, i) => (2 - i === col ? ' ' : ch)).join('')
      const symbol = ctx.pick(['★', '▲', '●'])
      return buildQ(ctx, {
        title: `三位数竖式中的 ${symbol} 代表哪个数字？`,
        key: `${op}:${a}:${b}:${col}:${symbol}`,
        visual: { component: 'VerticalAlgoSVG', props: { op, top: shownA, bottom: b, result, unknowns: [{ row: 'top', col, symbol }] } },
        ...S([digit]),
        explanation: `由 ${shownA.trim()} ${op} ${b} = ${result} 可知第一个数是 ${a}，所以 ${symbol} = ${digit}。`,
        steps: ['从个位开始结合进位（退位）分析', `还原完整的三位数为 ${a}`, `对应数位的 ${symbol} = ${digit}`],
      })
    }, ['vertical_puzzle', 'reasoning']),

    tpl(5, 'sudoku_4x4', 3, '4×4 推理数独', '先看空格所在的行和列已经出现哪三个数，剩下的那一个就是答案', (ctx) => {
      const base = Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) => (r + c) % 4))
      const rowOrder = ctx.shuffle([0, 1, 2, 3])
      const colOrder = ctx.shuffle([0, 1, 2, 3])
      const sym = ctx.shuffle([1, 2, 3, 4])
      const g = rowOrder.map((r) => colOrder.map((c) => sym[base[r][c]]))
      const tr = ctx.ri(0, 3)
      const tc = ctx.ri(0, 3)
      const rowVals = g[tr].filter((_, i) => i !== tc)
      const colVals = g.map((row) => row[tc]).filter((_, i) => i !== tr)
      const visible = new Set([...rowVals, ...colVals])
      // 行+列恰好出现 3 个不同数（目标数为第 4 个）
      if (visible.size !== 3) {
        // 4×4 拉丁方中目标行与列除交点外必恰好含 3 个不同符号，兜底重算
        const ans = g[tr][tc]
        return buildQ(ctx, {
          title: `4×4 数独中，★ 处应填几？（每行每列 1~4 不重复）`,
          key: `fallback:${tr}:${tc}:${ans}`,
          visual: { component: 'HundredGridSVG', props: { mode: 'sudoku_4x4', rows: 4, cols: 4, cells: g } },
          ...S([ans]),
          explanation: `该行该列已出现 1、2、3、4 中的三个数，剩下 ${ans}。`,
          steps: ['观察 ★ 所在的行和列', `排除已出现的数，只剩 ${ans}`],
        })
      }
      const ans = g[tr][tc]
      // 保留目标行 + 目标列共 7 个提示，再补 2~3 个其他提示，合计 9~10 个
      const keep = new Set()
      for (let c = 0; c < 4; c++) keep.add(`${tr}:${c}`)
      for (let r = 0; r < 4; r++) keep.add(`${r}:${tc}`)
      const others = []
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!keep.has(`${r}:${c}`)) others.push([r, c])
      for (const [r, c] of ctx.shuffle(others).slice(0, ctx.ri(2, 3))) keep.add(`${r}:${c}`)
      const cells = g.map((row, r) => row.map((v, c) => ({
        value: r === tr && c === tc ? '' : (keep.has(`${r}:${c}`) ? v : ''),
        blank: r === tr && c === tc,
        highlight: r === tr && c === tc,
      })))
      const shown = [...visible].sort((a, b) => a - b).join('、')
      return buildQ(ctx, {
        title: `4×4 数独中，★（问号格）应填几？每行每列 1~4 都恰好出现一次。`,
        key: `${g.map((r) => r.join('')).join('')}:${tr}:${tc}`,
        visual: { component: 'HundredGridSVG', props: { mode: 'sudoku_4x4', rows: 4, cols: 4, cells } },
        ...S([ans]),
        explanation: `★ 所在的行和列已经出现了 ${shown}，1~4 中只剩 ${ans}，所以 ★ = ${ans}。`,
        steps: [`观察 ★ 所在行与列，已出现 ${shown}`, `1、2、3、4 中尚未出现的是 ${ans}`, `因此 ★ = ${ans}`],
      })
    }, ['sudoku', 'logic']),

    tpl(5, 'logic_match', 2, '三人/三物简单逻辑推理', '先把确定的线索连线排除，再根据否定线索推出剩下两个', (ctx) => {
      const people = ctx.shuffle(['小步', '小乐', '小安'])
      const items = ctx.shuffle(['篮球', '足球', '羽毛球'])
      const [pA, pB, pC] = people
      const [iX, iY, iZ] = items
      // 肯定线索：pA -> iX；否定线索：pB 不拿 iY => pB=iZ, pC=iY
      const correct = iY
      const ci = C(correct, items.filter((x) => x !== correct), ctx.rng)
      return buildQ(ctx, {
        title: `${pA}、${pB}、${pC} 各拿一样体育器材（${items.join('、')}）。已知：① ${pA} 拿的是${iX}；② ${pB} 拿的不是${iY}。${pC} 拿的是什么？`,
        key: `${people.join('')}:${items.join('')}`,
        ...ci,
        explanation: `由①知 ${pA} 拿${iX}，剩下${iY}和${iZ}；由②知 ${pB} 不拿${iY}，只能拿${iZ}，所以 ${pC} 拿${iY}。`,
        steps: [`肯定线索：${pA} = ${iX}`, `剩下器材：${iY}、${iZ} 分给 ${pB}、${pC}`, `否定线索：${pB} ≠ ${iY} ⇒ ${pB} = ${iZ}，${pC} = ${iY}`],
      })
    }, ['logic', 'elimination']),

    // ---------------- U6 数学连环画与综合实践 ----------------
    tpl(6, 'comic_two_step', 2, '数学连环画图文两步应用题', '按画面顺序读懂每幅图的条件变化，再分步列式', (ctx) => {
      const a = ctx.ri(6, 15)
      const b = ctx.ri(4, 12)
      const n = ctx.ri(2, 4)
      const scene = ctx.pick([
        { text: '第一幅：每盒装 a 个苹果，买了 n 盒；第二幅：又买了 b 个散装苹果。', ans: a * n + b, op: '加上', expr: `${a} × ${n} + ${b}` },
        { text: '第一幅：原来有 N 个气球，分给 n 个小朋友每人 a 个；第二幅：数一数还剩几个。', ans: null, op: '减去', expr: '' },
      ])
      if (scene.op === '加上') {
        const ans = scene.ans
        return buildQ(ctx, {
          title: `数学连环画：${scene.text} 一共买了多少个苹果？`,
          key: `add:${a}:${n}:${b}`,
          ...S([ans], { unitSuffix: '个' }),
          explanation: `先算盒装 ${a} × ${n} = ${a * n} 个，再加散装 ${b} 个，共 ${ans} 个。`,
          steps: [`第一幅：盒装共 ${a} × ${n} = ${a * n} 个`, `第二幅：${a * n} + ${b} = ${ans} 个`],
        })
      }
      const N = a * n + b
      return buildQ(ctx, {
        title: `数学连环画：原来有 ${N} 个气球，分给 ${n} 个小朋友每人 ${a} 个，还剩多少个气球？`,
        key: `sub:${a}:${n}:${b}`,
        ...S([b], { unitSuffix: '个' }),
        explanation: `先算分出去 ${a} × ${n} = ${a * n} 个，再用 ${N} - ${a * n} = ${b} 个。`,
        steps: [`分出去：${a} × ${n} = ${a * n} 个`, `还剩：${N} - ${a * n} = ${b} 个`],
      })
    }, ['word_problem', 'comic']),

    tpl(6, 'rope_cut', 3, '剪绳子与爬楼梯（段数与次数）', '剪的段数 = 次数 + 1；从 1 楼爬到 n 楼走的层数 = n - 1', (ctx) => {
      const isStairs = ctx.rng() < 0.5
      if (isStairs) {
        const n = ctx.ri(3, 8)
        const t = ctx.ri(2, 6)
        const ans = (n - 1) * t
        return buildQ(ctx, {
          title: `从 1 楼走到 ${n} 楼，每上一层楼需要 ${t} 秒，一共需要多少秒？`,
          key: `stairs:${n}:${t}`,
          visual: { component: 'NumberLineSVG', props: { mode: 'segment', segments: n - 1, segmentLabels: Array(n - 1).fill(`${t}秒`), totalLabel: `共走 ${n - 1} 层` } },
          ...S([ans], { unitSuffix: '秒' }),
          explanation: `从 1 楼到 ${n} 楼只需走 ${n} - 1 = ${n - 1} 层，共 ${n - 1} × ${t} = ${ans} 秒。`,
          steps: [`层数 = 楼层数 - 1 = ${n} - 1 = ${n - 1} 层`, `总时间 = ${n - 1} × ${t} = ${ans} 秒`],
        })
      }
      const cuts = ctx.ri(3, 7)
      const len = ctx.ri(2, 6)
      const segs = cuts + 1
      const ans = segs * len
      return buildQ(ctx, {
        title: `把一根绳子剪 ${cuts} 次，剪成的每段同样长都是 ${len} 米，这根绳子原来长多少米？`,
        key: `rope:${cuts}:${len}`,
        visual: { component: 'NumberLineSVG', props: { mode: 'segment', segments: segs, segmentLabels: Array(segs).fill(`${len}米`), totalLabel: `剪 ${cuts} 次得 ${segs} 段` } },
        ...S([ans], { unitSuffix: '米' }),
        explanation: `剪 ${cuts} 次得到 ${cuts} + 1 = ${segs} 段，原长 ${segs} × ${len} = ${ans} 米。`,
        steps: [`段数 = 剪的次数 + 1 = ${cuts} + 1 = ${segs} 段`, `原长 = ${segs} × ${len} = ${ans} 米`],
      })
    }, ['interval', 'word_problem']),

    tpl(6, 'weight_balance', 2, '天平等量代换（克与千克）', '找中间桥梁做等量代换，把大单位一步步换成小单位', (ctx) => {
      const k = ctx.ri(2, 5)
      const m = ctx.ri(2, 6)
      const ans = k * m
      return buildQ(ctx, {
        title: `天平平衡时，1 个西瓜的质量等于 ${k} 个菠萝，1 个菠萝的质量等于 ${m} 个苹果。1 个西瓜等于几个苹果的质量？`,
        key: `${k}:${m}`,
        ...S([ans], { unitSuffix: '个' }),
        explanation: `以菠萝为桥梁：1 个西瓜 = ${k} 个菠萝 = ${k} × ${m} = ${ans} 个苹果。`,
        steps: [`1 个菠萝 = ${m} 个苹果`, `1 个西瓜 = ${k} 个菠萝`, `等量代换：${k} × ${m} = ${ans} 个苹果`],
      })
    }, ['substitution', 'weight']),

    tpl(6, 'interval_trees', 3, '植树间隔入门（两端都种）', '两端都种时：棵数 = 间隔数 + 1', (ctx) => {
      const d = ctx.ri(3, 6)
      const n = ctx.ri(4, 8)
      const L = d * n
      const askTrees = ctx.rng() < 0.7
      const ans = askTrees ? n + 1 : n
      return buildQ(ctx, {
        title: `在长 ${L} 米的小路一侧植树，每隔 ${d} 米种一棵，两端都种。${askTrees ? '一共种几棵' : '一共有几个间隔'}？`,
        key: `${d}:${n}:${askTrees ? 'trees' : 'gaps'}`,
        visual: { component: 'NumberLineSVG', props: { mode: 'segment', segments: n, segmentLabels: Array(n).fill(`${d}米`), totalLabel: `全长 ${L} 米` } },
        ...S([ans], { unitSuffix: askTrees ? '棵' : '个' }),
        explanation: `间隔数 = ${L} ÷ ${d} = ${n} 个；两端都种，棵数 = 间隔数 + 1 = ${n + 1} 棵。`,
        steps: [`先求间隔数：${L} ÷ ${d} = ${n} 个`, askTrees ? `两端都种：棵数 = ${n} + 1 = ${n + 1} 棵` : `间隔数为 ${n} 个`],
      })
    }, ['interval', 'planting']),
  ],
}
