#!/usr/bin/env node
import assert from 'node:assert/strict'
import test from 'node:test'

// 在 Node 环境中模拟 localStorage 与 Audio，用于验证核心前端状态与同步逻辑
const memStorage = new Map()
globalThis.localStorage = {
  getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
  setItem: (k, v) => memStorage.set(k, String(v)),
  removeItem: (k) => memStorage.delete(k),
  clear: () => memStorage.clear(),
}

const createdAudios = []
globalThis.Audio = class MockAudio {
  constructor(url) {
    this.src = url
    this.paused = true
    this.currentTime = 0
    this.preload = ''
    createdAudios.push(this)
  }
  play() {
    this.paused = false
    return Promise.resolve()
  }
  pause() {
    this.paused = true
  }
  removeAttribute(attr) {
    if (attr === 'src') this.src = ''
  }
  load() {}
}

import {
  extractCustomOverlay,
  mergeCurriculumWithOverlay,
  hashLocalPassword,
  verifyLocalPassword,
} from '../frontend/src/store/profileUtils.js'
import { enqueueSnapshot, flushQueue, readQueue, clearQueue } from '../frontend/src/api/pb.js'
import { speak, stopSpeaking, toggleMute, audioState, getMp3CacheSize, collectTermAudioUrls } from '../frontend/src/utils/audio.js'

test('自定义题库增量 Overlay：不锁死远端更新，且无损兼容迁移旧全量快照', () => {
  const builtin = {
    dictation: ['天地', '山水'],
    hanzi: ['天', '地', '山', '水'],
    english: [{ word: 'apple', cn: '苹果', emoji: '🍎' }],
  }
  const remoteUpdated = {
    dictation: ['天地', '山水', '春风'],
    hanzi: ['天', '地', '山', '水', '春', '风'],
    english: [
      { word: 'apple', cn: '苹果', emoji: '🍎' },
      { word: 'banana', cn: '香蕉', emoji: '🍌' },
    ],
  }

  // 模拟旧版全量快照（家长额外加了 1 个听写词和 1 个英语词）
  const legacyFullSnapshot = {
    dictation: ['天地', '山水', '月亮'],
    english: [
      { word: 'apple', cn: '苹果', emoji: '🍎' },
      { word: 'rocket', cn: '火箭', emoji: '🚀' },
    ],
  }
  const overlay = extractCustomOverlay(legacyFullSnapshot, builtin)
  assert.deepEqual(overlay.dictation, ['月亮'])
  assert.equal(overlay.english.length, 1)
  assert.equal(overlay.english[0].word, 'rocket')

  // 合并远端新题库 + 家长增量，双方内容同时生效
  const merged = mergeCurriculumWithOverlay(remoteUpdated, overlay)
  assert.ok(merged.dictation.includes('春风'), '应包含远端新增听写词')
  assert.ok(merged.dictation.includes('月亮'), '应保留家长自定义听写词')
  assert.ok(merged.english.some((w) => w.word === 'banana'), '应包含远端新增英语词')
  assert.ok(merged.english.some((w) => w.word === 'rocket'), '应保留家长自定义英语词')
})

test('本地账号密码加盐 SHA-256 哈希与旧版明文密码兼容升级', async () => {
  const hashed = await hashLocalPassword('myPass123')
  assert.ok(hashed.startsWith('sha256$'))
  const ok = await verifyLocalPassword(hashed, 'myPass123')
  assert.deepEqual(ok, { ok: true, needsUpgrade: false })
  const bad = await verifyLocalPassword(hashed, 'wrong')
  assert.deepEqual(bad, { ok: false, needsUpgrade: false })

  // 旧版明文账号验证通过并标记需要无感升级
  const legacy = await verifyLocalPassword('oldPlain123', 'oldPlain123')
  assert.deepEqual(legacy, { ok: true, needsUpgrade: true })
})

test('PocketBase 离线队列防竞态：异步上传期间新入队快照不会丢失', async () => {
  clearQueue()
  enqueueSnapshot({ childId: 'c1', stars: 10 })

  const processedStars = []
  let injectedNew = false

  const res = await flushQueue(async (op) => {
    processedStars.push(op.profile.stars)
    if (!injectedNew) {
      injectedNew = true
      // 模拟上传耗时期间孩子又答对一题，写入新快照（确保 ts 递增）
      await new Promise((r) => setTimeout(r, 15))
      enqueueSnapshot({ childId: 'c1', stars: 25 })
    }
  })

  assert.equal(res.ok, true)
  assert.equal(res.remaining, 0)
  assert.deepEqual(processedStars, [10, 25], '并发写入的 25 星快照必须被保留并继续回放')
  assert.equal(readQueue().length, 0)
})

test('音频引擎静音/切页立即停止 MP3，且 MP3 缓存受 LRU 上限控制', () => {
  audioState.muted = false
  createdAudios.length = 0

  speak('苹果', 'zh-CN', 0.85, 'word_apple')
  const first = createdAudios[0]
  assert.equal(first.paused, false, '应开始播放第一段 MP3')

  // 连点第二段时第一段立即暂停
  speak('香蕉', 'zh-CN', 0.85, 'word_banana')
  assert.equal(first.paused, true, '播放新 MP3 时旧音频应立即暂停')
  const second = createdAudios[1]
  assert.equal(second.paused, false)

  // 静音时立即暂停正在播放的 MP3
  toggleMute()
  assert.equal(second.paused, true, '静音时应立即暂停正在播放的 MP3')
  toggleMute() // 恢复非静音

  // 播放超过 60 个不同音频，验证 LRU 上限 <= 50
  for (let i = 0; i < 65; i++) {
    speak(`词${i}`, 'zh-CN', 0.85, `key_${i}`)
  }
  stopSpeaking()
  assert.ok(getMp3CacheSize() <= 50, `MP3 缓存应受 LRU 上限 50 控制，实际 ${getMp3CacheSize()}`)
})

test('V2.3 音频竞态与预缓存：过期 playMp3 失败不触发兜底 TTS，且 collectTermAudioUrls 覆盖三类新内容', async () => {
  const { readFileSync } = await import('node:fs')
  const { gardenAudioKey, sentenceAudioKey } = await import('../shared/audio-keys.mjs')

  audioState.muted = false
  let rejectFirst = null
  let ttsCalled = []
  const origAudio = globalThis.Audio
  const origWin = globalThis.window
  const origUtter = globalThis.SpeechSynthesisUtterance

  globalThis.SpeechSynthesisUtterance = class MockUtter {
    constructor(text) { this.text = text }
  }
  globalThis.window = {
    speechSynthesis: {
      cancel() {},
      speak(u) { ttsCalled.push(u.text) },
    },
  }
  let callCount = 0
  globalThis.Audio = class RaceMockAudio {
    constructor(url) { this.src = url; this.paused = true; this.currentTime = 0 }
    play() {
      callCount++
      if (callCount === 1) {
        return new Promise((_res, rej) => { rejectFirst = rej })
      }
      this.paused = false
      return Promise.resolve()
    }
    pause() { this.paused = true }
    removeAttribute() {}
    load() {}
  }

  try {
    speak('旧词条', 'zh-CN', 0.85, 'race_old_1')
    speak('新词条', 'zh-CN', 0.85, 'race_new_2')
    assert.ok(typeof rejectFirst === 'function', '应捕获到第一次播放的 reject')
    rejectFirst(new Error('network fail'))
    await new Promise((r) => setTimeout(r, 20))
    assert.deepEqual(ttsCalled, [], '会话切换后过期 markFail 不得触发旧文本 fallbackTTS')
  } finally {
    globalThis.Audio = origAudio
    globalThis.window = origWin
    globalThis.SpeechSynthesisUtterance = origUtter
    stopSpeaking()
  }

  const curAll = JSON.parse(readFileSync('backend/data/curriculum.json', 'utf8')).terms
  const g3s1 = curAll.g3_s1
  assert.ok(g3s1, 'curriculum.json 应存在 g3_s1')
  const urls = collectTermAudioUrls(g3s1)
  const expectedRec = g3s1.chineseUnits.flatMap((u) => (u.lessons || []).flatMap((l) => l.recognizeChars || []))[0]
  const expectedGarden = g3s1.chineseUnits.flatMap((u) => u.garden || [])[0]
  const expectedSent = g3s1.englishUnits.flatMap((u) => u.keySentences || [])[0]
  assert.ok(urls.some((u) => u.includes('/garden_')), 'collectTermAudioUrls 应包含 garden_ 音频')
  assert.ok(urls.some((u) => u.includes('/sent_')), 'collectTermAudioUrls 应包含 sent_ 音频')
  assert.ok(urls.some((u) => u.includes(encodeURIComponent(`hz_${expectedRec}`))), '应包含二类识字 hz_ 音频')
  assert.ok(urls.some((u) => u.includes(gardenAudioKey(expectedGarden.text))), 'garden Key 应与 shared/audio-keys 一致')
  assert.ok(urls.some((u) => u.includes(sentenceAudioKey(expectedSent.en))), 'sentence Key 应与 shared/audio-keys 一致')
})

test('知识探索馆 24 篇内容完整性：8 分类全覆盖、含来源说明与合法互动挑战', async () => {
  const { EXPLORE_CATEGORIES, EXPLORE_ITEMS } = await import('../frontend/src/data/exploreCatalog.js')
  assert.ok(EXPLORE_CATEGORIES.length >= 9, '应包含全部 + 八大分类')
  assert.ok(EXPLORE_ITEMS.length >= 24, '探索馆至少应有 24 篇内容')
  const ids = new Set()
  for (const item of EXPLORE_ITEMS) {
    assert.ok(item.id && !ids.has(item.id), `重复或缺失 id: ${item.id}`)
    ids.add(item.id)
    assert.ok(item.title && item.summary && item.grades && item.source, `元数据不完整: ${item.id}`)
    assert.ok(Array.isArray(item.points) && item.points.length >= 2, `要点不足: ${item.id}`)
    assert.ok(item.challenge && ['order', 'quiz', 'judge', 'match'].includes(item.challenge.type), `缺少互动挑战: ${item.id}`)
    if (item.challenge.type === 'order') {
      assert.ok(Array.isArray(item.challenge.items) && item.challenge.items.length >= 3, `排序题选项不足: ${item.id}`)
    } else if (item.challenge.type === 'judge') {
      assert.ok(Array.isArray(item.challenge.statements) && item.challenge.statements.length >= 2 && item.challenge.statements.every((s) => s?.text && typeof s.isTrue === 'boolean'), `判断题字段不合法: ${item.id}`)
    } else if (item.challenge.type === 'match') {
      assert.ok(Array.isArray(item.challenge.pairs) && item.challenge.pairs.length >= 2 && item.challenge.pairs.every((p) => p?.left && p?.right), `配对题字段不合法: ${item.id}`)
    } else {
      assert.ok(item.challenge.options.includes(item.challenge.answer), `选择题选项不含答案: ${item.id}`)
    }
  }
})

test('一年级数学互动试卷：8单元+期中期末生成、防超纲/重力校验、等价答案判分', async () => {
  const {
    PAPER_UNITS,
    PAPER_MODES,
    generatePaper,
    gradeQuestion,
    isValidCubeGrid,
    hasHiddenBaseCube,
    isValidStepSequence,
    sumCubeGrid,
    formatUserAnswer,
    formatCorrectAnswer,
  } = await import('../frontend/src/utils/mathPaper.js')

  assert.equal(PAPER_UNITS.length, 8, '应覆盖人教版一上 8 个单元')
  assert.deepEqual(PAPER_MODES.find((m) => m.id === 'midterm')?.units, [1, 2, 3, 4, 5], '期中卷应覆盖 U1~U5')

  // 校验防超纲序列函数
  assert.equal(isValidStepSequence(5, [{ op: '-', n: 3 }, { op: '+', n: 2 }], 0, 10), true)
  assert.equal(isValidStepSequence(2, [{ op: '-', n: 5 }, { op: '+', n: 4 }], 0, 10), false, '中间出现负数应判非法')

  // 校验 3D 积木重力规则与隐藏底层块
  assert.equal(isValidCubeGrid([[[1, 0], [0, 0]], [[1, 0], [0, 0]]]), true)
  assert.equal(hasHiddenBaseCube([[[1, 0], [0, 0]], [[1, 0], [0, 0]]]), true)
  assert.equal(isValidCubeGrid([[[0, 0], [0, 0]], [[1, 0], [0, 0]]]), false, '悬空积木应判非法')

  // 校验开放范围 draw_count 判分
  const openDraw = { interaction: { kind: 'draw_count' }, answer: { targetCount: { min: 2, max: 5 } } }
  assert.equal(gradeQuestion(openDraw, '3'), true)
  assert.equal(gradeQuestion(openDraw, '6'), false)

  // 生成全部 8 单元 + 期中卷 + 连续 5 套期末卷并逐题校验
  const modes = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8', 'midterm', 'final', 'final', 'final', 'final', 'final']
  for (const modeId of modes) {
    const paper = generatePaper(modeId)
    assert.ok(paper.questions.length >= 6, `${modeId} 题量应 >= 6`)
    for (const q of paper.questions) {
      assert.ok(q.id && q.title && q.ttsText && q.explanation, `题目元数据不完整: ${modeId}`)
      assert.ok(q.answer?.validSets?.length >= 1, `题目缺少标准答案集: ${q.type}`)

      if (q.type === 'position_grid') {
        assert.equal(q.visual.props.grid.length, 3, 'U2 位置网格应为 3x3')
        assert.equal(q.visual.props.grid[0].length, 3, 'U2 位置网格应为 3x3')
      }

      if (q.type === 'isometric_cubes') {
        assert.equal(isValidCubeGrid(q.visual.props.grid), true, '生成的 3D 积木绝不能悬空')
        assert.equal(hasHiddenBaseCube(q.visual.props.grid), true, '3D 积木应至少包含 1 块被压住的底层积木')
        const total = sumCubeGrid(q.visual.props.grid)
        assert.ok(total >= 4 && total <= 9, `3D 积木总数应在 4~9 之间，实际 ${total}`)
        assert.equal(Number(q.answer.validSets[0][0]), total, '答案必须与积木矩阵和一致')
      }

      if (q.type === 'make_ten') {
        const { a, b, need, rest, sum } = q.visual.props
        assert.ok(a >= b, '凑十法应遵循拆小数凑大数')
        assert.equal(a + need, 10)
        assert.equal(need + rest, b)
        assert.equal(a + b, sum)
      }

      // 校验每个 validSet 都能被判分器判对且格式化函数不报错
      for (const vs of q.answer.validSets) {
        let userVal
        if (q.interaction.kind === 'choice' || q.interaction.kind === 'draw_count' || q.interaction.kind === 'paint_ordinal') {
          userVal = vs[0]
        } else if (q.interaction.kind === 'counter_build') {
          userVal = [Number(vs[0]), Number(vs[1])]
        } else if (q.interaction.kind === 'match_pairs') {
          userVal = [...vs].reverse() // 乱序连线也必须判对
        } else {
          userVal = vs
        }
        assert.equal(gradeQuestion(q, userVal), true, `标准答案应判对: ${q.type} (${modeId})`)
        assert.ok(formatUserAnswer(q, userVal).length > 0)
        assert.ok(formatCorrectAnswer(q).length > 0)
      }
    }
  }
})

test('小学 1~6 年级（一下~六下）11 学期互动试卷：全部单元+期中期末生成与判分', async () => {
  const { gradeQuestion } = await import('../frontend/src/utils/mathPaper.js')
  const {
    ALL_PAPER_TERMS,
    getHigherTermUnits,
    getHigherTermModes,
    generateHigherPaper,
  } = await import('../frontend/src/utils/mathPaperHigher.js')

  assert.equal(ALL_PAPER_TERMS.length, 12, '应覆盖 1~6 年级共 12 个学期')
  for (const term of ALL_PAPER_TERMS) {
    if (term.id === 'g1_s1') continue
    const units = getHigherTermUnits(term.id)
    const modes = getHigherTermModes(term.id)
    assert.ok(units.length >= 4, `${term.id} 至少应有 4 个核心单元`)
    assert.equal(modes.length, 2, `${term.id} 应包含期中与期末模拟卷`)

    for (const target of [...units.map((u) => u.id), ...modes.map((m) => m.id)]) {
      const paper = generateHigherPaper(term.id, target)
      assert.ok(paper.questions.length >= 6, `${term.id}/${target} 题量应 >= 6`)
      for (const q of paper.questions) {
        assert.ok(q.id && q.title && q.explanation && q.answer?.validSets?.length >= 1, `题目不完整: ${term.id}/${q.type}`)
        const ans = q.answer.validSets[0]
        const userVal = q.interaction.kind === 'choice' ? ans[0] : ans
        assert.equal(gradeQuestion(q, userVal), true, `标准答案应判对: ${term.id}/${q.type}`)
      }
    }
  }
})

test('小步龙成长进化系统：跨级进化、心情衰减保底 40、1.2x 加成与旧档无损迁移', async () => {
  const {
    PET_STAGE_CONFIGS,
    getNextLevelExp,
    getStageByLevel,
    calculateMoodDecay,
    normalizePetState,
    applyExpGain,
  } = await import('../frontend/src/utils/petEngine.js')

  assert.equal(PET_STAGE_CONFIGS.length, 5, '应有 5 个进化阶段')
  assert.equal(getNextLevelExp(1), 50)
  assert.equal(getNextLevelExp(5), 130)
  assert.equal(getStageByLevel(1), 1)
  assert.equal(getStageByLevel(6), 2)
  assert.equal(getStageByLevel(16), 3)
  assert.equal(getStageByLevel(31), 4)
  assert.equal(getStageByLevel(51), 5)

  // 模拟 10 天未登录：心情最低保底 40，绝不变负数或 0
  const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
  assert.equal(calculateMoodDecay({ mood: 85, lastInteractAt: tenDaysAgo }), 40)

  // 老档案只有 { name, exp } 无损迁移
  const migrated = normalizePetState({ name: '小步龙', exp: 500 })
  assert.equal(migrated.totalExp, 500)
  assert.ok(migrated.level >= 6, '500 经验应已超过 Lv.6 进入学步幼龙阶段')
  assert.ok(migrated.unlockedStages.includes(2))

  // 一次性给予 500 经验 + 心情 >= 80 触发 1.2x 加成并准确触发 didEvolve
  const init = normalizePetState({ mood: 90, totalExp: 0 })
  const res = applyExpGain(init, 500, 5)
  assert.equal(res.moodBonusApplied, true)
  assert.equal(res.expGained, 600)
  assert.equal(res.didLevelUp, true)
  assert.equal(res.didEvolve, true)
  assert.equal(res.fromStage, 1)
  assert.ok(res.toStage >= 2)
})

test('常见英语单词图卡库：20 大主题 600+ 词、分级字段完整、同主题无重词', async () => {
  const { VOCAB_CATEGORIES, ENGLISH_VOCAB_BANK } = await import('../frontend/src/data/englishBank.js')
  assert.ok(VOCAB_CATEGORIES.length >= 21, '应包含全部 + 20 大新课标主题分类')
  const catIds = new Set(VOCAB_CATEGORIES.map((c) => c.id))
  const legacyIds = ['food', 'animals', 'colors', 'numbers', 'body', 'school', 'family', 'transport', 'nature']
  for (const id of legacyIds) {
    assert.ok(catIds.has(id), `缺少历史保留主题分类: ${id}`)
  }
  assert.ok(ENGLISH_VOCAB_BANK.length >= 600, '词库至少 600 词')
  const seen = new Set()
  const wordRe = /^[A-Za-z0-9'\- ]+$/
  const validPos = new Set(['n.', 'v.', 'adj.', 'adv.', 'num.', 'prep.', 'phr.'])
  for (const w of ENGLISH_VOCAB_BANK) {
    assert.ok(catIds.has(w.cat) && w.cat !== 'all', `未知分类: ${w.cat}`)
    assert.ok([1, 2, 3].includes(w.level), `非法难度等级: ${w.word} (${w.level})`)
    assert.ok(validPos.has(w.pos), `非法词性: ${w.word} (${w.pos})`)
    assert.ok(w.word && w.ipa && w.cn && w.emoji && w.ex && w.exCn, `字段不完整: ${w.word}`)
    assert.ok(w.ipa.startsWith('/') && w.ipa.endsWith('/'), `音标格式不合法: ${w.word} (${w.ipa})`)
    assert.ok(wordRe.test(w.word), `单词含非法字符: ${w.word}`)
    assert.ok(!/[A-Za-z]/.test(w.exCn), `中文例句含英文字母: ${w.word} (${w.exCn})`)
    const dedupeKey = `${w.cat}::${w.word.toLowerCase()}`
    assert.ok(!seen.has(dedupeKey), `同主题重复词条: ${dedupeKey}`)
    seen.add(dedupeKey)
  }
})

test('英语教材与自定义词库聚合层：mergeVocabWithCurriculum 标注与去重', async () => {
  const { mergeVocabWithCurriculum, normalizeEnglishAudioKey } = await import('../frontend/src/utils/englishVocabMerger.js')
  const staticBank = [
    { cat: 'animals', level: 1, pos: 'n.', word: 'cat', ipa: '/kæt/', cn: '猫', emoji: '🐱', ex: 'The cat is cute.', exCn: '小猫很可爱。' },
    { cat: 'festivals', level: 2, pos: 'phr.', word: 'New Year', ipa: '/ˌnjuː ˈjɪər/', cn: '新年', emoji: '🎆', ex: 'Happy New Year.', exCn: '新年快乐。' },
  ]
  const remoteTerms = {
    g1_s1: {
      englishUnits: [
        { title: 'Unit 1', words: [{ word: 'cat', cn: '猫', emoji: '🐱' }, { word: 'hello', cn: '你好', emoji: '👋' }, { word: 'new year', cn: '新年', emoji: '🧨' }] },
      ],
    },
    g3_s1: {
      english: [{ word: 'astronaut', cn: '宇航员', emoji: '🧑‍🚀' }],
    },
  }
  const customCurriculum = {
    g1_s1: {
      english: [
        { word: 'crayonbox', cn: '蜡笔盒', emoji: '🧰' },
        { word: 'Hello', cn: '你好', emoji: '👋' },
      ],
    },
  }
  const res = mergeVocabWithCurriculum(staticBank, {
    remoteTerms,
    customCurriculum,
    currentTermId: 'g1_s1',
  })

  assert.equal(res.stats.staticCount, 2)
  assert.equal(res.stats.textbookExtraCount, 3, '应新增 hello / astronaut / crayonbox 三个去重教材词')
  assert.equal(res.stats.total, 5)
  assert.equal(res.stats.currentTermCount, 4)

  const cat = res.words.find((w) => w.word === 'cat')
  assert.equal(cat.source, 'bank')
  assert.equal(cat.inTextbook, true)
  assert.equal(cat.inCurrentTerm, true)
  assert.equal(cat.ipa, '/kæt/')
  assert.equal(cat.ex, 'The cat is cute.')

  const ny = res.words.find((w) => w.word === 'New Year')
  assert.equal(ny.source, 'bank')
  assert.equal(ny.inTextbook, true)
  assert.equal(ny.inCurrentTerm, true)
  assert.equal(ny.audioKey, 'en_new year')

  const hello = res.words.find((w) => w.word.toLowerCase() === 'hello')
  assert.equal(hello.cat, 'textbook')
  assert.equal(hello.source, 'textbook')
  assert.equal(hello.level, 1)
  assert.equal(hello.inCurrentTerm, true)
  assert.equal(res.words.filter((w) => w.word.toLowerCase() === 'hello').length, 1, '家长自定义重复词不得重复追加')

  const astro = res.words.find((w) => w.word === 'astronaut')
  assert.equal(astro.level, 2, 'g3_s1 独有词应推断为 L2')
  assert.equal(astro.inCurrentTerm, false)

  const customWord = res.words.find((w) => w.word === 'crayonbox')
  assert.equal(customWord.source, 'textbook')
  assert.equal(customWord.inCurrentTerm, true)
  assert.equal(normalizeEnglishAudioKey(' New Year '), 'en_new year')
})

test('2下–6下内置学段懒加载与语文趣味拓展多音字/形近字', async () => {
  const { loadBuiltinTerm } = await import('../frontend/src/data/curriculum.js')
  for (const tid of ['g2_s2', 'g3_s1', 'g3_s2', 'g4_s1', 'g4_s2', 'g5_s1', 'g5_s2', 'g6_s1', 'g6_s2']) {
    const data = await loadBuiltinTerm(tid)
    assert.ok(data && data.chineseUnits.length >= 6, `${tid} 语文单元数不足`)
    assert.ok(data.englishUnits.length >= 4, `${tid} 英语单元数不足`)
    assert.ok(data.hanzi.length >= 120, `${tid} 写字表字数不足`)
  }
  const { CHINESE_FUN_BANK } = await import('../frontend/src/data/chineseFunBank.js')
  assert.ok(CHINESE_FUN_BANK.length >= 650, `chineseFunBank 题量应 >= 650，实际 ${CHINESE_FUN_BANK.length}`)
  assert.ok(CHINESE_FUN_BANK.filter((q) => q.cat === 'polyphone').length >= 80, '多音字题数应 >= 80')
  assert.ok(CHINESE_FUN_BANK.filter((q) => q.cat === 'similar_char').length >= 80, '形近字题数应 >= 80')
})

test('英语生词本 SRS 引擎与旧版 Profile 兼容性', async () => {
  const { applyVocabReview, isVocabDue, getVocabSrsSummary, addDays } = await import('../frontend/src/utils/vocabSrs.js')
  const today = '2026-12-25'
  const r1 = applyVocabReview(null, true, today)
  assert.equal(r1.stage, 1)
  assert.equal(r1.nextReview, addDays(today, 1))
  let cur = r1
  for (let i = 0; i < 10; i++) cur = applyVocabReview(cur, true, today)
  assert.equal(cur.stage, 5)
  assert.equal(cur.nextReview, addDays(today, 30))
  assert.equal(isVocabDue(cur, today), false)

  const dropped = applyVocabReview({ stage: 3, bookmarked: false, right: 3, wrong: 0, lastReview: '2026-12-20', nextReview: today }, false, today)
  assert.equal(dropped.stage, 1)
  assert.equal(dropped.bookmarked, true)
  assert.equal(dropped.nextReview, today)

  assert.equal(isVocabDue({ stage: 1, right: 1, wrong: 0, lastReview: '2026-12-20', nextReview: '2026-12-24' }, today), true)
  assert.equal(isVocabDue({ stage: 1, right: 1, wrong: 0, lastReview: '2026-12-20', nextReview: today }, today), true)
  assert.equal(isVocabDue({ stage: 1, right: 1, wrong: 0, lastReview: '2026-12-20', nextReview: '2026-12-26' }, today), false)

  const summary = getVocabSrsSummary([{ word: 'apple' }, { word: 'banana' }, { word: 'cat' }], { apple: cur, banana: dropped }, today)
  assert.equal(summary.total, 3)
  assert.equal(summary.mastered, 1)
  assert.equal(summary.dueCount, 1)
  assert.equal(summary.bookmarkedCount, 1)

  const { normalizeProfile, createEmptyProfile } = await import('../frontend/src/store/state.js')
  const legacy = { nickname: '乐乐', stars: 33 }
  const migrated = normalizeProfile(createEmptyProfile('u1'), legacy)
  assert.deepEqual(migrated.vocabMastery, {})
  assert.equal(migrated.stars, 33)
})

test('家长端薄弱点诊断引擎 buildLearningDiagnosis', async () => {
  const { buildLearningDiagnosis } = await import('../frontend/src/utils/learningDiagnosis.js')
  const empty = buildLearningDiagnosis({}, '2026-12-25')
  assert.deepEqual(empty.weakItems, [])
  assert.equal(empty.consolidationPack.totalCount, 0)

  const profile = {
    historyDates: ['2026-12-25', '2026-12-24', '2026-12-18'],
    dailyRecords: {
      '2026-12-25': { math: { correct_count: 8, wrong_count: 2 } },
      '2026-12-19': { math: { correct_count: 4, wrong_count: 1 } },
      '2026-12-18': { math: { correct_count: 5, wrong_count: 0 } },
    },
    mathPaperMastery: {
      'g1_s1::u3': { bestPct: 55, attempts: 2 },
    },
    wrongDictationWords: ['春天', '秋风'],
    vocabMastery: {
      apple: { stage: 1, bookmarked: true, right: 0, wrong: 2, lastReview: '2026-12-25', nextReview: '2026-12-25' },
    },
    wrongQuestions: [
      { id: 1, subject: 'math', type: '退位减法', prompt: '12-5=?', answer: '7', review: { mastered: false } },
      { id: 2, subject: 'math', type: '退位减法', prompt: '13-6=?', answer: '7', review: { mastered: false } },
      { id: 3, subject: 'english', type: '英语单词', prompt: '"banana" 的意思是？', answer: '🍌 香蕉', review: { mastered: false } },
      { id: 4, subject: 'english', type: '英语单词', prompt: '"grape" 的意思是？', answer: '🍇 葡萄', review: { mastered: false } },
    ],
  }
  const rep = buildLearningDiagnosis(profile, '2026-12-25')
  assert.equal(rep.weeklyTrend.thisWeekDays, 2)
  assert.equal(rep.weeklyTrend.lastWeekDays, 1)
  assert.equal(rep.weeklyTrend.thisWeekDone, 15)
  assert.ok(rep.moduleSnapshots, '应返回 moduleSnapshots 4 维度快照')
  assert.equal(rep.moduleSnapshots.reading.cnTotal, 60)
  assert.equal(rep.moduleSnapshots.reading.enTotal, 48)
  assert.equal(rep.moduleSnapshots.explore.totalCount, 160)

  const extRep = buildLearningDiagnosis({
    gradeTerm: 'g4_s1',
    counters: { pinyinConfuseRight: 1, pinyinConfuseWrong: 4, phonicsRight: 8, phonicsWrong: 2, mathBrainRight: 6, mathBrainWrong: 3 },
    wrongQuestions: [
      { subject: 'math', type: '数学思维·鸡兔同笼', wrongCount: 2, review: { mastered: false } },
      { subject: 'math', type: '数学思维·行程相遇', wrongCount: 1, review: { mastered: false } },
    ],
    exploreDone: ['science_1', 'science_2', 'science_3', 'science_4', 'science_5'],
    chineseReadingDone: [],
    englishReadingDone: [],
    writingWorks: [{ id: 'w1' }],
  }, '2026-12-25')
  assert.equal(extRep.moduleSnapshots.reading.writingWorks, 1)
  assert.equal(extRep.moduleSnapshots.phonicsAndPinyin.pinyinConfuseAccuracy, 20)
  assert.equal(extRep.moduleSnapshots.phonicsAndPinyin.phonicsAccuracy, 80)
  assert.equal(extRep.moduleSnapshots.mathBrain.weakCategories[0].name, '鸡兔同笼')
  assert.equal(extRep.moduleSnapshots.explore.categoryCounts.science, 5)
  const ids = extRep.weakItems.map((x) => x.id)
  assert.ok(ids.includes('chinese:pinyin_confuse'), '应生成易混音诊断建议')
  assert.ok(ids.includes('reading:not_started'), '三年级以上未读短文应生成阅读建议')
  assert.ok(ids.includes('math:brain_weak'), '应生成思维拓展薄弱题型建议')
  assert.ok(ids.includes('explore:unbalanced'), '探索偏科应生成拓展视野建议')
  assert.equal(rep.weeklyTrend.lastWeekDone, 5)
  assert.equal(rep.weeklyTrend.deltaDone, 10)
  assert.ok(rep.weakItems.length >= 3)
  assert.equal(rep.weakItems[0].severity, 'high')
  assert.equal(rep.consolidationPack.mathQuestions.length, 2)
  assert.equal(rep.consolidationPack.chineseWords.length, 2)
  assert.equal(rep.consolidationPack.englishWords.length, 3)
  assert.equal(rep.consolidationPack.totalCount, 7)
})

test('英语游戏统一词池 englishGamePool、84+ 情景对话与全词库安全 Emoji 门禁', async () => {
  const { buildGameWordPool, pickListenQuestion, pickMatchPairs } = await import('../frontend/src/utils/englishGamePool.js')
  const { ENGLISH_VOCAB_BANK } = await import('../frontend/src/data/englishBank.js')
  const { PHONICS_BANK } = await import('../frontend/src/data/phonicsBank.js')
  const { DIALOG_SCENES, DIALOG_SENTENCES, DIALOG_PAIRS } = await import('../frontend/src/data/englishDialogBank.js')
  const { readFileSync } = await import('node:fs')

  const termUnits = [
    {
      id: 'u1',
      title: 'Unit 1',
      words: [
        { word: 'is', cn: '是', emoji: '✨' },
        { word: 'are', cn: '是', emoji: '✨' },
        { word: 'apple', cn: '苹果', emoji: '🍎' },
        { word: 'banana', cn: '香蕉', emoji: '🍌' },
        { word: 'cat', cn: '猫', emoji: '🐱' },
        { word: 'dog', cn: '狗', emoji: '🐶' },
        { word: 'bird', cn: '小鸟', emoji: '🐦' },
      ],
    },
  ]
  const masteryMap = {
    apple: { stage: 1, bookmarked: true, right: 0, wrong: 1, lastReview: '2026-12-20', nextReview: '2026-12-20' },
    sweater: { stage: 1, bookmarked: false, right: 1, wrong: 0, lastReview: '2026-12-20', nextReview: '2026-12-25' },
  }

  // 4 种词源切换 + 抽象虚词过滤
  const listenTermPool = buildGameWordPool({ source: 'term', termUnits, vocabBank: ENGLISH_VOCAB_BANK, masteryMap, todayStr: '2026-12-25', mode: 'listen' })
  assert.ok(!listenTermPool.some((w) => w.word === 'is' || w.word === 'are'), '听音选图应优先过滤抽象虚词 is/are')
  const bankPool = buildGameWordPool({ source: 'bank', catId: 'food', level: 1, termUnits, vocabBank: ENGLISH_VOCAB_BANK, masteryMap, todayStr: '2026-12-25', mode: 'listen' })
  assert.ok(bankPool.length >= 10, '主题库 food L1 应有充足词条')
  const bmPool = buildGameWordPool({ source: 'bookmarked', termUnits, vocabBank: ENGLISH_VOCAB_BANK, masteryMap, todayStr: '2026-12-25', mode: 'match' })
  assert.deepEqual(bmPool.map((w) => w.word), ['apple'])
  const duePool = buildGameWordPool({ source: 'due', termUnits, vocabBank: ENGLISH_VOCAB_BANK, masteryMap, todayStr: '2026-12-25', mode: 'match' })
  assert.equal(duePool.length, 2)

  // pickListenQuestion 4 选项 word / emoji / cn 零重复
  for (let i = 0; i < 30; i++) {
    const q = pickListenQuestion(bankPool, ENGLISH_VOCAB_BANK, [])
    assert.ok(q && q.options.length === 4)
    assert.equal(new Set(q.options.map((o) => o.word.toLowerCase())).size, 4, '选项 word 不可重复')
    assert.equal(new Set(q.options.map((o) => o.cn)).size, 4, '选项 cn 不可重复')
    assert.equal(new Set(q.options.map((o) => o.emoji)).size, 4, '选项 emoji 不可重复')
  }

  // pickMatchPairs(pool, 8)
  const pairs8 = pickMatchPairs(ENGLISH_VOCAB_BANK, 8)
  assert.equal(pairs8.length, 8)
  assert.equal(new Set(pairs8.map((p) => p.word.toLowerCase())).size, 8)
  assert.equal(new Set(pairs8.map((p) => p.cn)).size, 8)

  // DIALOG_PAIRS >= 80，每场景 >= 6 组
  let totalPairs = 0
  for (const s of DIALOG_SCENES) {
    const ps = DIALOG_PAIRS[s.id] || []
    assert.ok(ps.length >= 6, `场景 ${s.id} 对话应 >= 6 组，实际 ${ps.length}`)
    totalPairs += ps.length
  }
  assert.ok(totalPairs >= 80, `总对话数应 >= 80，实际 ${totalPairs}`)

  // 全词库安全 Emoji 门禁（零 U+1F7F0 及 >= U+1FA70）
  const unsafeRe = /[\u{1F7F0}\u{1FA70}-\u{1FAFF}]/u
  for (const w of ENGLISH_VOCAB_BANK) assert.ok(!unsafeRe.test(String(w.emoji || '')), `图卡含高版本 Emoji: ${w.word} ${w.emoji}`)
  for (const p of PHONICS_BANK) assert.ok(!unsafeRe.test(String(p.emoji || '')), `拼读含高版本 Emoji: ${p.word} ${p.emoji}`)
  for (const list of Object.values(DIALOG_SENTENCES)) {
    for (const s of list) assert.ok(!unsafeRe.test(String(s.emoji || '')), `句型含高版本 Emoji: ${s.en} ${s.emoji}`)
  }
  const cur = JSON.parse(readFileSync('backend/data/curriculum.json', 'utf8'))
  for (const [tid, term] of Object.entries(cur.terms || {})) {
    for (const u of term.englishUnits || []) {
      for (const w of u.words || []) {
        assert.ok(!unsafeRe.test(String(w.emoji || '')), `curriculum.json ${tid} 含高版本 Emoji: ${w.word} ${w.emoji}`)
      }
    }
  }
})

test('P0/P1 回归：toWrongQuestionEntry、pet 跨多阶不漏中间阶段、daily 无泄题与变式', async () => {
  const { generatePaper, toWrongQuestionEntry } = await import('../frontend/src/utils/mathPaper.js')
  const { normalizePetState, applyExpGain } = await import('../frontend/src/utils/petEngine.js')
  const { buildDailyQuestionsLocal, buildReviewQuestions } = await import('../frontend/src/utils/daily.js')

  // 1. 所有一上题型转错题都必须有 prompt / answer / options
  for (const m of ['u1', 'u3', 'u5', 'u6', 'u7', 'u8']) {
    const p = generatePaper(m)
    for (const q of p.questions) {
      const entry = toWrongQuestionEntry(q)
      assert.ok(entry.prompt && entry.answer && Array.isArray(entry.options) && entry.options.length >= 1)
      if (entry.reviewMode !== 'self_check') {
        assert.ok(entry.options.includes(entry.answer), `选项应包含正确答案: ${q.type}`)
      }
    }
  }

  // 2. 小步龙从 Lv.1 直接升到 Lv.16+，unlockedStages 必须包含中间阶段 2
  const initPet = normalizePetState({ totalExp: 0, mood: 90 })
  const bigJump = applyExpGain(initPet, 3500, 5)
  assert.ok(bigJump.toStage >= 3)
  assert.ok(bigJump.nextState.unlockedStages.includes(1))
  assert.ok(bigJump.nextState.unlockedStages.includes(2), '跨多阶段进化不应漏掉阶段 2')
  assert.ok(bigJump.nextState.unlockedStages.includes(3))

  // 3. 每日一练无“的正确写法是”泄题模板、无 "·" 假选项
  const fakeCur = { dictation: ['天地', '山水'], hanzi: ['天', '地', '山', '水'], english: [{ word: 'cat', cn: '猫', emoji: '🐱' }, { word: 'dog', cn: '狗', emoji: '🐶' }], poems: [] }
  const dailyQs = buildDailyQuestionsLocal(fakeCur, '2026-12-23', 'g1_s1')
  for (const dq of dailyQs) {
    assert.ok(!String(dq.prompt).includes('的正确写法是'), `发现泄题模板: ${dq.prompt}`)
    for (const opt of dq.options || []) {
      assert.ok(!String(opt).includes('·'), `发现假选项: ${opt}`)
    }
  }

  // 4. 错题变式：填括号与混合运算都能正常生成
  const rv = buildReviewQuestions(
    [
      { id: 1, subject: 'math', type: '口算', prompt: '8 + ( ) = 15', answer: '7', options: ['7', '6', '8', '9'] },
      { id: 2, subject: 'math', type: '混合运算', prompt: '3 × 4 + 5 = ?', answer: '17', options: ['17', '12', '15', '19'] },
    ],
    fakeCur,
    5,
    '2026-12-23',
  )
  assert.equal(rv.length, 2)
  assert.equal(rv.some((x) => x.prompt.includes('( )')), true)
  assert.equal(rv.some((x) => x.prompt.includes('×')), true)
})

test('R2 回归：mergeChildState 不复活扣星且合并双端数据、小数负数等价判分、mastery 前缀键', async () => {
  const { mergeChildState } = await import('../frontend/src/api/pb.js')
  const { gradeQuestion } = await import('../frontend/src/utils/mathPaper.js')

  // 1. mergeChildState：设备 A 兑换扣星（50 -> 30），设备 B 仍是旧余额 50，合并后不得复活成 50
  const remote = {
    stateVersion: 10,
    updatedAt: '2026-12-23T10:00:00.000Z',
    stars: 50,
    starLedger: [{ id: 'l1', delta: 50, balanceAfter: 50, time: '2026-12-23T09:00:00.000Z' }],
    challengeProgress: { 'g1_s1::math::m0': { stars: 2, best: 4 } },
    mathPaperMastery: { 'g1_s1::u1': { bestPct: 80, bestStars: 2, attempts: 1 } },
    dailyRecords: { '2026-12-23': { math: { correct_count: 5, wrong_count: 1 } } },
    shopProgress: { gold: 20, customers: 3, unlocked: ['小蛋糕'] },
    wrongQuestions: [{ prompt: '3+5=?', answer: '8', wrongCount: 1 }],
  }
  const local = {
    stateVersion: 10, // 模拟同版本号并发
    updatedAt: '2026-12-23T10:05:00.000Z',
    stars: 30,
    starLedger: [
      { id: 'l1', delta: 50, balanceAfter: 50, time: '2026-12-23T09:00:00.000Z' },
      { id: 'l2', delta: -20, balanceAfter: 30, time: '2026-12-23T10:05:00.000Z' },
    ],
    challengeProgress: { 'g1_s1::math::m1': { stars: 3, best: 5 } },
    mathPaperMastery: { 'g2_s1::midterm': { bestPct: 90, bestStars: 3, attempts: 1 } },
    dailyRecords: { '2026-12-23': { math: { correct_count: 8, wrong_count: 2 }, english: { correct_count: 4, wrong_count: 0 } } },
    shopProgress: { gold: 35, customers: 2, unlocked: ['小熊'] },
    wrongQuestions: [{ prompt: '6+7=?', answer: '13', wrongCount: 1 }],
  }
  const merged = mergeChildState(local, remote)
  assert.equal(merged.stars, 30, '兑换扣星后合并不得复活已消费星星')
  assert.equal(merged.challengeProgress['g1_s1::math::m0'].stars, 2)
  assert.equal(merged.challengeProgress['g1_s1::math::m1'].stars, 3)
  assert.equal(merged.mathPaperMastery['g1_s1::u1'].bestPct, 80)
  assert.equal(merged.mathPaperMastery['g2_s1::midterm'].bestPct, 90)
  assert.equal(merged.dailyRecords['2026-12-23'].math.correct_count, 8)
  assert.equal(merged.dailyRecords['2026-12-23'].english.correct_count, 4)
  assert.equal(merged.shopProgress.gold, 35)
  assert.equal(merged.shopProgress.customers, 3)
  assert.deepEqual(new Set(merged.shopProgress.unlocked), new Set(['小蛋糕', '小熊']))
  assert.equal(merged.wrongQuestions.length, 2)
  assert.equal(merged.stateVersion, 11)

  // 2. 小数与负数等价判分
  const qInt = { interaction: { kind: 'slots', slots: [{}] }, answer: { validSets: [['2']] } }
  assert.equal(gradeQuestion(qInt, ['2.0']), true)
  assert.equal(gradeQuestion(qInt, ['02']), true)
  assert.equal(gradeQuestion(qInt, ['+2.00']), true)
  const qZero = { interaction: { kind: 'slots', slots: [{}] }, answer: { validSets: [['0']] } }
  assert.equal(gradeQuestion(qZero, ['-0']), true)
  assert.equal(gradeQuestion(qZero, ['0.0']), true)
  const qDec = { interaction: { kind: 'slots', slots: [{}] }, answer: { validSets: [['1.5']] } }
  assert.equal(gradeQuestion(qDec, ['1.50']), true)
  assert.equal(gradeQuestion(qDec, ['1.51']), false)
})

test('mathBrainGen 16 类无限算法出题器：200 次压力测试无 NaN/负数/重复选项', async () => {
  const { BRAIN_CATEGORIES, generateBrainQuestion } = await import('../frontend/src/utils/mathBrainGen.js')
  const cats = BRAIN_CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id)
  assert.ok(cats.length >= 16, `应包含至少 16 类思维拓展题型，实际 ${cats.length}`)

  for (const cat of cats) {
    for (const hard of [false, true]) {
      for (let i = 0; i < 200; i++) {
        const q = generateBrainQuestion(cat, hard)
        assert.ok(q && q.prompt && q.explain, `题目字段缺失: ${cat}/${hard}`)
        assert.ok(Array.isArray(q.options) && q.options.length === 4, `选项长度不为 4: ${cat}/${hard}`)
        assert.equal(new Set(q.options).size, 4, `选项存在重复: ${cat}/${hard} -> ${JSON.stringify(q.options)}`)
        assert.ok(q.options.includes(q.answer), `答案不在选项内: ${cat}/${hard}`)
        if (typeof q.answer === 'number') {
          assert.ok(Number.isFinite(q.answer) && q.answer >= 0, `数值答案非法: ${cat}/${hard} -> ${q.answer}`)
        }
      }
    }
  }
})

test('masteryEngine 统一掌握度引擎：时间衰减、薄弱点加权与五维雷达得分', async () => {
  const {
    computeMasteryScore,
    updateMasteryEntry,
    getWeakKnowledgeKeys,
    pickWeightedWeakKeys,
    buildRadarScores,
  } = await import('../frontend/src/utils/masteryEngine.js')

  const now = Date.now()
  let entry = updateMasteryEntry(null, true, now)
  entry = updateMasteryEntry(entry, true, now)
  assert.ok(entry.score >= 80, `连对2次分数应 >= 80，实际: ${entry.score}`)

  const stale = { ...entry, lastAt: new Date(now - 20 * 24 * 60 * 60 * 1000).toISOString() }
  assert.ok(computeMasteryScore(stale, now) < entry.score, '超过7天未复习分数应衰减')

  const map = {
    'math:make10': { right: 1, wrong: 4, streak: 0, lastAt: new Date(now).toISOString(), score: 14 },
    'english:u1': { right: 5, wrong: 0, streak: 5, lastAt: new Date(now).toISOString(), score: 100 },
  }
  const weak = getWeakKnowledgeKeys(map, 60)
  assert.equal(weak.length, 1)
  assert.equal(weak[0].key, 'math:make10')

  const picked = pickWeightedWeakKeys(map, 2, () => 0.1)
  assert.deepEqual(picked, ['math:make10'])

  const radar = buildRadarScores({ stats: { math: { right: 8, total: 10 } }, masteryMap: map })
  assert.equal(radar.length, 5)
  assert.ok(radar.every((r) => r.score >= 0 && r.score <= 100))
})

test('V2.4 T1 多端并发冲突全字段合并：0 字段丢失、较新端标量生效、宠物全资产无损', async () => {
  const { mergeChildState } = await import('../frontend/src/api/pb.js')

  const local = {
    stateVersion: 20,
    updatedAt: '2026-12-25T09:00:00.000Z',
    nickname: '旧本机昵称',
    gradeTerm: 'g1_s1',
    eyeLimitMin: 15,
    avatar: '🦕',
    shopItems: [{ name: '本机奖励', cost: 1 }],
    customCurriculum: { g1_s1: { dictation: ['本机词'] } },
    stars: 40,
    starLedger: [{ id: 'l1', delta: 40, time: '2026-12-25T08:00:00.000Z' }],
    paperHistory: {
      'g1_s1::math::final_a': { bestScore: 82, bestStars: 2, attempts: 1, lastAt: '2026-12-25T08:30:00.000Z' },
      'g1_s1::chinese::final_a': { bestScore: 96, bestStars: 3, attempts: 2, lastAt: '2026-12-25T08:40:00.000Z' },
    },
    chineseReadingDone: ['cn_local_1'],
    englishReadingDone: ['en_local_1'],
    exploreCatsDone: ['science'],
    wrongDictationWords: ['春天'],
    exploreDone: ['art_1'],
    writingWorks: [{ id: 'w_local', title: '本机作文', createdAt: '2026-12-25T08:00:00.000Z', updatedAt: '2026-12-25T08:00:00.000Z' }],
    retellRecords: [{ id: 'r_local', title: '本机复述', date: '2026-12-25' }],
    vocabMastery: {
      apple: { stage: 3, right: 5, wrong: 1, correctCount: 5, wrongCount: 1, reps: 6, lastReview: '2026-12-25', lastReviewAt: '2026-12-25T08:00:00.000Z' },
      banana: { stage: 2, right: 2, wrong: 0, lastReview: '2026-12-24' },
    },
    counters: { practiceDone: 7, monsters: 3, reviews: 2 },
    stats: { math: { right: 18, total: 25 }, chinese: { right: 9, total: 12 }, english: { right: 4, total: 6 } },
    focusSessions: {
      '2026-12-24': { minutes: 20, sessions: 2 },
      '2026-12-25': { minutes: 10, sessions: 1 },
    },
    claimedQuests: { date: '2026-12-25', ids: ['q1'], bonusClaimed: false },
    dailyExtra: { date: '2026-12-25', monsters: 4, practice: true, exploreCount: 3, engVocabCounts: { apple: 2, banana: 1 } },
    pet: {
      name: '小步龙',
      activeSpecies: 'dino',
      totalExp: 120,
      lastInteractAt: '2026-12-25T08:00:00.000Z',
      speciesExp: { dino: 120, lion: 40 },
      unlockedSpecies: ['dino'],
      unlockedDecor: ['meadow', 'starry'],
      unlockedAccessories: ['flower'],
      accessories: { dino: 'flower' },
      roomTheme: 'starry',
      mood: 75,
      inventory: { math_fruit: 3 },
    },
  }
  const remote = {
    stateVersion: 21,
    updatedAt: '2026-12-25T10:00:00.000Z',
    nickname: '云端新昵称',
    gradeTerm: 'g5_s1',
    eyeLimitMin: 25,
    avatar: '🦁',
    shopItems: [{ name: '云端奖励', cost: 9 }],
    customCurriculum: { g5_s1: { dictation: ['云端词'] } },
    stars: 40,
    starLedger: [{ id: 'l1', delta: 40, time: '2026-12-25T08:00:00.000Z' }],
    paperHistory: {
      'g1_s1::math::final_a': { bestScore: 91, bestStars: 3, attempts: 3, lastAt: '2026-12-25T09:30:00.000Z' },
      'g1_s1::english::final_a': { bestScore: 88, bestStars: 2, attempts: 1, lastAt: '2026-12-25T09:40:00.000Z' },
    },
    chineseReadingDone: ['cn_remote_1'],
    englishReadingDone: ['en_remote_1'],
    exploreCatsDone: ['history'],
    wrongDictationWords: ['秋风'],
    exploreDone: ['science_1'],
    writingWorks: [{ id: 'w_remote', title: '云端作文', createdAt: '2026-12-25T09:00:00.000Z', updatedAt: '2026-12-25T09:00:00.000Z' }],
    retellRecords: [{ id: 'r_remote', title: '云端复述', date: '2026-12-25' }],
    vocabMastery: {
      apple: { stage: 4, right: 7, wrong: 1, correctCount: 7, wrongCount: 1, reps: 8, lastReview: '2026-12-25', lastReviewAt: '2026-12-25T09:30:00.000Z' },
      cat: { stage: 1, right: 1, wrong: 0, lastReview: '2026-12-25' },
    },
    counters: { practiceDone: 12, monsters: 3, reviews: 5, totalStars: 60 },
    stats: { math: { right: 22, total: 30 }, chinese: { right: 9, total: 12 }, english: { right: 11, total: 15 } },
    focusSessions: {
      '2026-12-25': { minutes: 15, sessions: 1 },
      '2026-12-26': { minutes: 25, sessions: 2 },
    },
    claimedQuests: { date: '2026-12-25', ids: ['q2'], bonusClaimed: true },
    dailyExtra: { date: '2026-12-25', monsters: 6, practice: false, exploreCount: 5, engVocabCounts: { apple: 3, cat: 1 } },
    pet: {
      name: '阳光狮',
      activeSpecies: 'lion',
      totalExp: 260,
      lastInteractAt: '2026-12-25T09:30:00.000Z',
      speciesExp: { dino: 120, lion: 260 },
      unlockedSpecies: ['dino', 'lion', 'owl'],
      unlockedDecor: ['meadow', 'ocean'],
      unlockedAccessories: ['crown'],
      accessories: { lion: 'crown' },
      roomTheme: 'ocean',
      mood: 90,
      inventory: { math_fruit: 1, honey_cake: 2 },
    },
  }

  // 固定“当前时间”到样本时间同日，避免宠物心情按真实日期衰减导致断言随运行日期漂移
  const RealDate = globalThis.Date
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : ['2026-12-25T12:00:00.000Z']))
    }
    static now() {
      return new RealDate('2026-12-25T12:00:00.000Z').getTime()
    }
  }
  let m
  try {
    m = mergeChildState(local, remote)
  } finally {
    globalThis.Date = RealDate
  }
  // 较新云端标量生效，不被旧本机覆盖
  assert.equal(m.nickname, '云端新昵称')
  assert.equal(m.gradeTerm, 'g5_s1')
  assert.equal(m.eyeLimitMin, 25)
  assert.equal(m.avatar, '🦁')
  assert.equal(m.shopItems[0].name, '云端奖励')
  assert.ok(m.customCurriculum.g5_s1, '较新端自定义题库生效')
  assert.ok(m.customCurriculum.g1_s1, '旧端自定义题库不丢失')

  // 套卷历史取最高分/最大尝试次数，双端独有套卷全保留
  assert.equal(m.paperHistory['g1_s1::math::final_a'].bestScore, 91)
  assert.equal(m.paperHistory['g1_s1::math::final_a'].attempts, 3)
  assert.equal(m.paperHistory['g1_s1::chinese::final_a'].bestScore, 96)
  assert.equal(m.paperHistory['g1_s1::english::final_a'].bestScore, 88)

  // 集合、作品、复述、SRS 词汇无损
  assert.deepEqual(new Set(m.chineseReadingDone), new Set(['cn_local_1', 'cn_remote_1']))
  assert.deepEqual(new Set(m.englishReadingDone), new Set(['en_local_1', 'en_remote_1']))
  assert.deepEqual(new Set(m.exploreCatsDone), new Set(['science', 'history']))
  assert.deepEqual(new Set(m.wrongDictationWords), new Set(['春天', '秋风']))
  assert.deepEqual(new Set(m.exploreDone), new Set(['art_1', 'science_1']))
  assert.deepEqual(new Set(m.writingWorks.map((w) => w.id)), new Set(['w_local', 'w_remote']))
  assert.deepEqual(new Set(m.retellRecords.map((r) => r.id)), new Set(['r_local', 'r_remote']))
  assert.equal(m.vocabMastery.apple.stage, 4, '较新复习记录的 SRS 阶段生效')
  assert.equal(m.vocabMastery.apple.correctCount, 7)
  assert.ok(m.vocabMastery.banana && m.vocabMastery.cat, '单端独有词全部保留')

  // counters / stats / focusSessions 逐键取大
  assert.equal(m.counters.practiceDone, 12)
  assert.equal(m.counters.reviews, 5)
  assert.equal(m.counters.totalStars, 60)
  assert.equal(m.stats.math.right, 22)
  assert.equal(m.stats.math.total, 30)
  assert.equal(m.stats.english.right, 11)
  assert.equal(m.focusSessions['2026-12-24'].minutes, 20)
  assert.equal(m.focusSessions['2026-12-25'].minutes, 15)
  assert.equal(m.focusSessions['2026-12-26'].minutes, 25)

  // 当日任务与分项进度同日无损合并
  assert.deepEqual(new Set(m.claimedQuests.ids), new Set(['q1', 'q2']))
  assert.equal(m.claimedQuests.bonusClaimed, true)
  assert.equal(m.dailyExtra.monsters, 6)
  assert.equal(m.dailyExtra.practice, true)
  assert.equal(m.dailyExtra.engVocabCounts.apple, 3)
  assert.equal(m.dailyExtra.engVocabCounts.banana, 1)
  assert.equal(m.dailyExtra.engVocabCounts.cat, 1)

  // 宠物全资产无损 + 派生等级/阶段一致
  assert.equal(m.pet.activeSpecies, 'lion', '交互时间较新端物种生效')
  assert.equal(m.pet.roomTheme, 'ocean')
  assert.equal(m.pet.speciesExp.dino, 120)
  assert.equal(m.pet.speciesExp.lion, 260)
  assert.deepEqual(new Set(m.pet.unlockedSpecies), new Set(['dino', 'lion', 'owl']))
  assert.deepEqual(new Set(m.pet.unlockedDecor), new Set(['meadow', 'starry', 'ocean']))
  assert.deepEqual(new Set(m.pet.unlockedAccessories), new Set(['flower', 'crown']))
  assert.equal(m.pet.accessories.dino, 'flower')
  assert.equal(m.pet.accessories.lion, 'crown')
  assert.equal(m.pet.mood, 90)
  assert.equal(m.pet.inventory.math_fruit, 1)
  assert.equal(m.pet.inventory.honey_cake, 2)
  assert.equal(m.pet.level, 4, '260 经验应派生 Lv.4')
  assert.equal(m.pet.stage, 1)

  // 跨天时 claimedQuests / dailyExtra 直接取较新一天
  const cross = mergeChildState(
    { ...local, dailyExtra: { date: '2026-12-24', monsters: 9 }, claimedQuests: { date: '2026-12-24', ids: ['old'] } },
    { ...remote, dailyExtra: { date: '2026-12-25', monsters: 2 }, claimedQuests: { date: '2026-12-25', ids: ['new'] } },
  )
  assert.equal(cross.dailyExtra.date, '2026-12-25')
  assert.equal(cross.dailyExtra.monsters, 2)
  assert.deepEqual(cross.claimedQuests.ids, ['new'])

  // 兼容历史数组型 paperHistory
  const arrMerged = mergeChildState(
    { updatedAt: '2026-12-25T10:00:00.000Z', paperHistory: [{ id: 'p1', bestScore: 70, attempts: 1, lastAt: '2026-12-25T09:00:00.000Z' }] },
    { updatedAt: '2026-12-25T09:00:00.000Z', paperHistory: [{ id: 'p1', bestScore: 90, attempts: 2, lastAt: '2026-12-25T08:00:00.000Z' }, { id: 'p2', bestScore: 60, lastAt: '2026-12-25T08:10:00.000Z' }] },
  )
  assert.ok(Array.isArray(arrMerged.paperHistory))
  assert.equal(arrMerged.paperHistory.find((x) => x.id === 'p1').bestScore, 90)
  assert.equal(arrMerged.paperHistory.find((x) => x.id === 'p1').attempts, 2)
  assert.equal(arrMerged.paperHistory.length, 2)
})

test('shared/date-rng 公共日期与确定性随机工具', async () => {
  const { localDateStr, hashSeed, mulberry32, shuffle, randInt, pickN } = await import('../shared/date-rng.mjs')
  assert.equal(localDateStr(new Date(2026, 11, 24)), '2026-12-24')
  const r1 = mulberry32(hashSeed('xiaobu-2026-12-24'))
  const r2 = mulberry32(hashSeed('xiaobu-2026-12-24'))
  assert.equal(r1(), r2(), '相同种子应生成相同随机序列')
  const arr = [1, 2, 3, 4, 5]
  const s = shuffle(arr, r1)
  assert.equal(s.length, 5)
  assert.deepEqual([...s].sort(), arr)
  assert.equal(pickN(arr, r2, 3).length, 3)
  const v = randInt(r2, 2, 9)
  assert.ok(v >= 2 && v <= 9)
})

test('V2.5 全科按年级动态适配：学段分层、数学顶栏分流、玩算理过滤与语英导航', async () => {
  const { parseGradeNum, getGradeStage } = await import('../shared/grade-stage.mjs')
  const { getMathTabsForGrade, getChineseStepsForGrade, getEnglishTabsForGrade } = await import('../frontend/src/utils/gradeNavConfig.js')
  const { filterTopicsForGrade, filterTopicsForTerm } = await import('../frontend/src/components/math-interactive/topicsConfig.js')

  assert.equal(parseGradeNum('g1_s1'), 1)
  assert.equal(parseGradeNum('g6_s2'), 6)
  assert.equal(parseGradeNum(''), 1)
  assert.equal(getGradeStage(1), 'low')
  assert.equal(getGradeStage('g2_s2'), 'low')
  assert.equal(getGradeStage(3), 'mid')
  assert.equal(getGradeStage('g4_s2'), 'mid')
  assert.equal(getGradeStage(5), 'high')
  assert.equal(getGradeStage('g6_s2'), 'high')

  // 数学顶栏：低段直接展示小店与钟表；中高段收入低段复习
  const m1 = getMathTabsForGrade(1)
  assert.ok(m1.playTabs.some((t) => t.id === 'market'))
  assert.ok(m1.playTabs.some((t) => t.id === 'clock'))
  assert.equal(m1.reviewTabs.length, 0)

  const m3 = getMathTabsForGrade(3)
  assert.ok(!m3.playTabs.some((t) => t.id === 'market' || t.id === 'clock'))
  assert.deepEqual(m3.reviewTabs.map((t) => t.id), ['market', 'clock'])

  const m6 = getMathTabsForGrade(6)
  assert.ok(!m6.playTabs.some((t) => t.id === 'market' || t.id === 'clock'))
  assert.deepEqual(m6.reviewTabs.map((t) => t.id), ['market', 'clock'])
  assert.equal(m6.playTabs[1].id, 'brain')

  // 玩算理按年级/学期过滤与默认置顶（V2.9 15 玩法 + 12 学期精确联动）
  const t6 = filterTopicsForGrade(6, false)
  assert.equal(t6.length, 4)
  assert.deepEqual(t6.map((t) => t.id), ['percent_ratio', 'frac_area', 'solid_vol', 'eq_balance'])
  assert.ok(!t6.some((t) => ['make10', 'break10', 'cookie_div'].includes(t.id)))

  const t6All = filterTopicsForGrade(6, true)
  assert.equal(t6All.length, 15)
  assert.equal(t6All[0].id, 'percent_ratio')

  const t1 = filterTopicsForGrade(1, false)
  assert.ok(t1.some((t) => t.id === 'make10'))
  assert.ok(t1.some((t) => t.id === 'break10'))
  assert.ok(!t1.some((t) => t.id === 'eq_balance'))

  const t4 = filterTopicsForGrade(4, false)
  assert.ok(t4.length >= 3)
  assert.ok(t4.some((t) => t.id === 'decimal_shift'))
  assert.ok(t4.some((t) => t.id === 'geo_cut'))
  assert.ok(t4.some((t) => t.id === 'pizza_frac'))

  // 同年级上下册精确区分
  const g1s1 = filterTopicsForTerm('g1_s1', false).map((t) => t.id)
  const g1s2 = filterTopicsForTerm('g1_s2', false).map((t) => t.id)
  assert.equal(g1s1[0], 'bond')
  assert.ok(!g1s1.includes('break10') && !g1s1.includes('sticks'))
  assert.ok(g1s2.includes('break10') && g1s2.includes('sticks'))

  const g2s1 = filterTopicsForTerm('g2_s1', false).map((t) => t.id)
  const g2s2 = filterTopicsForTerm('g2_s2', false).map((t) => t.id)
  assert.equal(g2s1[0], 'mul')
  assert.ok(!g2s1.includes('cookie_div'))
  assert.equal(g2s2[0], 'cookie_div')

  const g6s1 = filterTopicsForTerm('g6_s1', false).map((t) => t.id)
  const g6s2 = filterTopicsForTerm('g6_s2', false).map((t) => t.id)
  assert.ok(g6s1.includes('geo_cut') && !g6s2.includes('geo_cut'))
  assert.ok(g6s1.includes('pizza_frac') && !g6s2.includes('pizza_frac'))
  assert.ok(g6s1.includes('solid_vol') && g6s2.includes('solid_vol'))
  assert.ok(g6s2.indexOf('solid_vol') < g6s1.indexOf('solid_vol'))
  assert.ok(g6s1.includes('percent_ratio') && g6s2.includes('percent_ratio'))

  // 语文 / 英语高段导航前置
  assert.equal(getChineseStepsForGrade(1)[0].key, 'know')
  assert.equal(getChineseStepsForGrade(6)[0].key, 'reading')
  assert.equal(getChineseStepsForGrade(6)[1].key, 'paper')

  const e1 = getEnglishTabsForGrade(1)
  assert.equal(e1.find((t) => t.id === 'dialog')?.label, '💬 日常句型')
  const e6 = getEnglishTabsForGrade(6)
  const e6Order = e6.map((t) => t.id)
  assert.equal(e6.find((t) => t.id === 'dialog')?.label, '💬 核心句型')
  assert.ok(e6Order.indexOf('dialog') < e6Order.indexOf('phonics'))
  assert.ok(e6Order.indexOf('reader') < e6Order.indexOf('phonics'))
  assert.ok(e6Order.indexOf('paper') < e6Order.indexOf('phonics'))
})

test('V2.6 T2 四馆年级映射：英语分级阅读 L1/L2/L3、探索馆、趣味语文、自然拼读与思维拓展', async () => {
  const {
    levelForGradeTerm,
    englishReaderLevelForTerm,
    exploreGradeForTerm,
    chineseFunGradeForTerm,
    phonicsLevelForTerm,
    mathBrainGroupForTerm,
  } = await import('../frontend/src/utils/gradeNavConfig.js')
  assert.equal(levelForGradeTerm('g1_s1'), 'L1')
  assert.equal(englishReaderLevelForTerm('g2_s2'), 'L1')
  assert.equal(levelForGradeTerm('g3_s1'), 'L2')
  assert.equal(englishReaderLevelForTerm('g4_s1'), 'L2')
  assert.equal(levelForGradeTerm('g5_s1'), 'L3')
  assert.equal(englishReaderLevelForTerm('g6_s2'), 'L3')

  assert.equal(exploreGradeForTerm('g1_s2'), 'low')
  assert.equal(exploreGradeForTerm('g3_s2'), 'mid')
  assert.equal(exploreGradeForTerm('g6_s1'), 'high')

  assert.equal(chineseFunGradeForTerm('g1_s1'), '1-2')
  assert.equal(chineseFunGradeForTerm('g3_s1'), '3-6')

  assert.equal(phonicsLevelForTerm('g1_s1'), 'cvc')
  assert.equal(phonicsLevelForTerm('g3_s2'), 'cvce')
  assert.equal(phonicsLevelForTerm('g5_s1'), 'digraph')

  assert.equal(mathBrainGroupForTerm('g3_s2'), 'basic')
  assert.equal(mathBrainGroupForTerm('g4_s1'), 'advanced')
})

test('V2.7 T1/T2/T5：分龄每日任务池、高年级每日一练与诊断降权加权', async () => {
  const { getDailyQuests } = await import('../frontend/src/utils/game.js')
  const { buildDailyQuestionsLocal } = await import('../frontend/src/utils/daily.js')
  const { buildLearningDiagnosis } = await import('../frontend/src/utils/learningDiagnosis.js')
  const { loadBuiltinTerm } = await import('../frontend/src/data/curriculum.js')
  const { loadTermPoems } = await import('../frontend/src/data/poems/builtin.js')

  // T1: 连续 30 天，六年级永不出现 pinyin_3，且每天返回 3 条有效任务
  for (let d = 1; d <= 30; d++) {
    const dateStr = `2026-11-${String(d).padStart(2, '0')}`
    const q6 = getDailyQuests({ gradeTerm: 'g6_s2', username: 'u', childId: 'c1' }, dateStr)
    assert.equal(q6.length, 3)
    assert.ok(!q6.some((q) => q.id === 'pinyin_3'), `${dateStr} 六年级不应抽到拼音任务`)
    const q1 = getDailyQuests({ gradeTerm: 'g1_s1', username: 'u', childId: 'c1' }, dateStr)
    assert.equal(q1.length, 3)
    assert.ok(!q1.some((q) => q.id === 'dialog_1'), `${dateStr} 一年级不应抽到高段句型任务`)
  }

  // T2: 四年级与六年级每日一练确定性 & 题型合法性（无 NaN、选项含答案）
  const g6Term = await loadBuiltinTerm('g6_s2')
  g6Term.poems = await loadTermPoems('g6_s2')
  const run1 = buildDailyQuestionsLocal(g6Term, '2026-12-26', 'g6_s2')
  const run2 = buildDailyQuestionsLocal(g6Term, '2026-12-26', 'g6_s2')
  assert.deepEqual(run1, run2, '同日同年级每日一练必须确定性一致')
  assert.ok(run1.length >= 7)
  for (const q of run1) {
    assert.ok(q.prompt && q.answer && Array.isArray(q.options) && q.options.length >= 2)
    assert.ok(q.options.includes(q.answer), `选项必须包含答案: ${q.prompt}`)
    assert.ok(!String(q.prompt).includes('NaN'), `题干出现 NaN: ${q.prompt}`)
  }
  const g6CnTypes = run1.filter((q) => q.subject === 'chinese').map((q) => q.type)
  assert.ok(g6CnTypes.includes('古诗接龙'), `六年级语文每日一练应含古诗接龙，实际 ${g6CnTypes}`)
  assert.ok(g6CnTypes.includes('语文园地'), `六年级语文每日一练应含语文园地，实际 ${g6CnTypes}`)

  // T5: 高年级诊断降权低段拼音历史薄弱并提升高段套卷/思维权重
  const rep = buildLearningDiagnosis({
    gradeTerm: 'g6_s2',
    counters: { pinyinConfuseRight: 1, pinyinConfuseWrong: 6, mathBrainRight: 2, mathBrainWrong: 5 },
    wrongQuestions: [
      { subject: 'math', type: '数学思维·行程相遇', wrongCount: 3, review: { mastered: false } },
    ],
    mathPaperMastery: {
      'g1_s1::u1': { bestPct: 60, attempts: 1 },
      'g6_s2::u2': { bestPct: 60, attempts: 1 },
    },
    paperHistory: [
      { id: 'p_g6', subject: 'math', termId: 'g6_s2', title: '六下期末模拟卷', bestScore: 72 },
    ],
  }, '2026-12-26')
  const pinyinItem = rep.weakItems.find((x) => x.id === 'chinese:pinyin_confuse')
  const brainItem = rep.weakItems.find((x) => x.id === 'math:brain_weak')
  const g1Paper = rep.weakItems.find((x) => x.id === 'math_paper:g1_s1::u1')
  const g6Paper = rep.weakItems.find((x) => x.id === 'math_paper:g6_s2::u2')
  assert.ok(pinyinItem && brainItem && g1Paper && g6Paper)
  assert.ok(pinyinItem.score < brainItem.score, '高年级拼音历史薄弱权重应低于思维拓展')
  assert.ok(pinyinItem.title.includes('低段历史薄弱'))
  assert.ok(g6Paper.score > g1Paper.score, '本学期互动卷权重应高于跨学期旧卷')
  assert.ok(rep.weakItems.some((x) => x.id === 'paper_hist:p_g6'))
})

test('V2.8 T0 错题配图持久化与历史无图看图题防盲猜兜底', async () => {
  const { isMissingRequiredVisual } = await import('../frontend/src/utils/wrongQuestionUtils.js')
  const { toWrongQuestionEntry } = await import('../frontend/src/utils/mathPaper.js')
  const { mergeChildState } = await import('../frontend/src/api/pb.js')

  // 无 visual 的看图错题必须触发兜底自查
  assert.equal(isMissingRequiredVisual({ prompt: '仔细观察积木，别忘了下面被挡住的小正方体，一共有几个？' }), true)
  assert.equal(isMissingRequiredVisual({ prompt: '看图列式计算' }), true)
  assert.equal(isMissingRequiredVisual({ prompt: '12 + 5 = ?' }), false)
  // 带 visual 时不触发兜底
  assert.equal(isMissingRequiredVisual({ prompt: '仔细观察积木，一共有几个？', visual: { component: 'IsometricCubesSVG', props: { grid: [[[1]]] } } }), false)

  // toWrongQuestionEntry 必须深拷贝保留 visual 与 visualSource
  const entry = toWrongQuestionEntry({
    title: '仔细观察积木',
    ttsText: '仔细观察积木，一共有几个？',
    visual: { component: 'IsometricCubesSVG', props: { grid: [[[1, 0], [0, 0]]] } },
    interaction: { kind: 'slots', slots: [{}] },
    answer: { validSets: [['1']] },
    explanation: '共有 1 块积木',
  })
  assert.equal(entry.visualSource, 'paper')
  assert.equal(entry.visual?.component, 'IsometricCubesSVG')
  assert.deepEqual(entry.visual?.props?.grid, [[[1, 0], [0, 0]]])

  // mergeChildState 合并同题时保留 visual / audioKey
  const merged = mergeChildState(
    { updatedAt: '2026-12-26T08:00:00Z', wrongQuestions: [{ prompt: '仔细观察积木', answer: '5', wrongCount: 2, visual: undefined }] },
    { updatedAt: '2026-12-25T08:00:00Z', wrongQuestions: [{ prompt: '仔细观察积木', answer: '5', wrongCount: 1, visual: { component: 'IsometricCubesSVG', props: { grid: [[[1]]] } }, visualSource: 'paper', audioKey: 'k1' }] },
  )
  assert.equal(merged.wrongQuestions[0].visual?.component, 'IsometricCubesSVG')
  assert.equal(merged.wrongQuestions[0].audioKey, 'k1')
})

test('V2.9.1 H1/H2/H3：旧积木正则扩充、复习队列透传 visual 与互动卷永不白屏防回归', async () => {
  const { readFileSync } = await import('node:fs')
  const { isMissingRequiredVisual } = await import('../frontend/src/utils/wrongQuestionUtils.js')
  const { collectDueReviewQueue } = await import('../frontend/src/utils/srsEngine.js')

  assert.equal(isMissingRequiredVisual({ prompt: '看一看这些积木图形，数一数一共有几个长方体？' }), true)
  assert.equal(isMissingRequiredVisual({ prompt: '仔细观察积木，别忘了下面被挡住的小正方体，一共有几个？' }), true)
  assert.equal(isMissingRequiredVisual({ prompt: '看一看这些积木图形，数一数一共有几个长方体？', visual: { component: 'IsometricCubesSVG', props: {} } }), false)
  assert.equal(isMissingRequiredVisual({ prompt: '8 + 7 = ?' }), false)

  const queue = collectDueReviewQueue({
    wrongQuestions: [
      {
        id: 'wq-vis-1',
        subject: 'math',
        prompt: '看一看这些积木图形，数一数一共有几个长方体？',
        answer: '4',
        options: ['3', '4', '5', '6'],
        visual: { component: 'IsometricCubesSVG', props: { grid: [[[1, 1]]] } },
        visualSource: 'paper',
        explanation: '共 4 个长方体',
        reviewMode: 'normal',
        srsStage: 0,
        nextReviewDate: '2026-12-01',
      },
    ],
  }, '2026-12-26')
  assert.equal(queue.length, 1)
  assert.deepEqual(queue[0].visual, { component: 'IsometricCubesSVG', props: { grid: [[[1, 1]]] } })
  assert.equal(queue[0].visualSource, 'paper')
  assert.equal(queue[0].explanation, '共 4 个长方体')

  const reviewTxt = readFileSync(new URL('../frontend/src/components/review/UnifiedReviewRunner.vue', import.meta.url), 'utf8')
  assert.ok(reviewTxt.includes('WrongVisualPreview') && reviewTxt.includes('isMissingRequiredVisual'))
  const paperTxt = readFileSync(new URL('../frontend/src/components/MathPaperModule.vue', import.meta.url), 'utf8')
  assert.ok(/<MathPaperHall[\s\S]*?v-else\b/.test(paperTxt))
})

test('V2.9.9 T1 & T3：AbortError 不拉黑健康 MP3，restoreProfile 兼容 V2 壳且保留 childId', async () => {
  // 1. 模拟快速连点触发 AbortError，再次播放同 audioKey 仍走 MP3 而非降级 TTS
  const origAudio = globalThis.Audio
  const origSpeech = globalThis.speechSynthesis
  let playCount = 0
  let ttsCount = 0
  globalThis.speechSynthesis = { cancel() {}, speak() { ttsCount++ } }
  globalThis.Audio = class AbortOnceAudio {
    constructor(url) {
      this.src = url
      this.paused = true
      this.currentTime = 0
      this.preload = ''
    }
    play() {
      playCount++
      if (playCount === 1) {
        const err = new Error('The play() request was interrupted')
        err.name = 'AbortError'
        return Promise.reject(err)
      }
      this.paused = false
      return Promise.resolve()
    }
    pause() { this.paused = true }
    removeAttribute(attr) { if (attr === 'src') this.src = '' }
    load() {}
  }
  try {
    speak('apple', 'en-US', 0.85, 'en_abort_test')
    await new Promise((r) => setTimeout(r, 20))
    speak('apple', 'en-US', 0.85, 'en_abort_test')
    await new Promise((r) => setTimeout(r, 20))
    assert.equal(playCount, 2, 'AbortError 后再次调用应继续尝试播放 MP3')
    assert.equal(ttsCount, 0, 'AbortError 不应触发降级 TTS')
  } finally {
    globalThis.Audio = origAudio
    globalThis.speechSynthesis = origSpeech
  }

  // 2. restoreProfile 兼容 V2 备份壳并保留当前 childId 与 username
  const { store } = await import('../frontend/src/store/state.js')
  const { restoreProfile } = await import('../frontend/src/store/parent.js')
  const prevSession = store.session
  const prevProfile = store.profile
  try {
    store.session = { username: 'curr_user', mode: 'local' }
    store.profile = { username: 'curr_user', childId: 'curr_child_2', stars: 5 }
    const ok = restoreProfile({
      schemaVersion: 2,
      profile: { username: 'old_user', childId: 'old_child_1', stars: 88, nickname: '小宝' },
    })
    assert.equal(ok, true)
    assert.equal(store.profile.stars, 88)
    assert.equal(store.profile.childId, 'curr_child_2')
    assert.equal(store.profile.username, 'curr_user')
  } finally {
    store.session = prevSession
    store.profile = prevProfile
  }
})

test('V2.9.10 T1：onMerged 与在途本地进度再合并时不回滚新增星星与做题记录', async () => {
  const { mergeChildState } = await import('../frontend/src/api/pb/mergeState.js')
  const serverMergedV10 = {
    childId: 'c1',
    stateVersion: 10,
    updatedAt: '2026-12-27T03:00:00.000Z',
    stars: 100,
    starLedger: [{ id: 'ev_10', delta: 2, balanceAfter: 100, time: '2026-12-27 11:00' }],
    wrongQuestions: [{ id: 'w1', prompt: '3+4=?', answer: '7', wrongCount: 1 }],
  }
  const liveLocalV11 = {
    childId: 'c1',
    stateVersion: 11,
    updatedAt: '2026-12-27T03:00:02.000Z',
    stars: 102,
    starLedger: [
      { id: 'ev_11', delta: 2, balanceAfter: 102, time: '2026-12-27 11:00' },
      { id: 'ev_10', delta: 2, balanceAfter: 100, time: '2026-12-27 11:00' },
    ],
    wrongQuestions: [
      { id: 'w1', prompt: '3+4=?', answer: '7', wrongCount: 1 },
      { id: 'w2', prompt: '9+6=?', answer: '15', wrongCount: 1 },
    ],
  }
  const combined = mergeChildState(serverMergedV10, liveLocalV11)
  assert.equal(combined.stars, 102, '在途本地新增的 2 颗星不得被旧合并快照回滚')
  assert.equal(combined.wrongQuestions.length, 2, '在途本地新增的错题记录应完整保留')
  assert.ok(combined.starLedger.some((e) => e.id === 'ev_11'))
})

test('V2.9.11 T1：互动卷填空归一化容错与 rewardStars 正确传参', async () => {
  const { readFileSync } = await import('node:fs')
  const { normalizeFill } = await import('../frontend/src/utils/papers/fillNormalize.js')
  const { store } = await import('../frontend/src/store/state.js')
  const { rewardStars } = await import('../frontend/src/store/ledger.js')

  // 全角空格、全角撇号/引号、多余空白均应归一化一致
  assert.equal(normalizeFill(' don’t '), "don't")
  assert.equal(normalizeFill('don\'t'), "don't")
  assert.equal(normalizeFill('hello\u3000  world'), 'hello world')
  assert.equal(normalizeFill('  Hello   World  '), 'hello world')
  assert.equal(normalizeFill('“Apple”'), '"apple"')
  const valid = ["don't", 'hello world'].map(normalizeFill)
  assert.ok(valid.includes(normalizeFill(' DOn’t ')))
  assert.ok(valid.includes(normalizeFill('hello\u3000world')))
  assert.ok(!valid.includes(normalizeFill('')))
  assert.ok(!valid.includes(normalizeFill('hello')))

  // 组件源码确认接入归一化函数与正确奖励参数
  const paperTxt = readFileSync(new URL('../frontend/src/components/papers/SubjectPaperRunner.vue', import.meta.url), 'utf8')
  assert.ok(paperTxt.includes('normalizeFill(val)') && paperTxt.includes('.map(normalizeFill)'))
  assert.ok(paperTxt.includes('rewardStars(saved.rewardStars, subj, {'))
  assert.ok(paperTxt.includes("skillTrack: subj === 'english' ? 'english' : 'language'"))

  // 奖励流水：打卡计数、技能点、文案均正确
  const prevProfile = store.profile
  const prevSession = store.session
  try {
    store.session = null
    store.profile = {
      stars: 0,
      dailyTasks: { math: 0, chinese: 0, english: 0 },
      rewardEventKeys: [],
      starLedger: [],
      skillPoints: { math: 0, language: 0, english: 0, science: 0, creative: 0 },
      counters: {},
      pet: { inventory: { math_fruit: 0, chinese_leaf: 0, english_candy: 0 } },
    }
    const okCn = rewardStars(2, 'chinese', { reason: '语文互动密卷 得分 95', skillTrack: 'language' })
    assert.equal(okCn, true)
    assert.equal(store.profile.dailyTasks.chinese, 1, '语文互动卷交卷应计入今日语文打卡')
    assert.equal(store.profile.skillPoints.language, 1)
    assert.equal(store.profile.starLedger[0].reason, '语文互动密卷 得分 95')
    assert.ok(!store.profile.starLedger[0].reason.includes('学习奖励'))
    assert.equal(store.profile.dailyTasks.math, 0)

    const okEn = rewardStars(1, 'english', { reason: '英语互动密卷 得分 90', skillTrack: 'english' })
    assert.equal(okEn, true)
    assert.equal(store.profile.dailyTasks.english, 1, '英语互动卷交卷应计入今日英语打卡')
    assert.equal(store.profile.skillPoints.english, 1)
    assert.equal(store.profile.dailyTasks.chinese, 1)
  } finally {
    store.profile = prevProfile
    store.session = prevSession
  }
})

test('V2.9.11 T2：每日一练 refKey 幂等防重刷与弹窗停音收口', async () => {
  const { readFileSync } = await import('node:fs')
  const { store } = await import('../frontend/src/store/state.js')
  const { rewardStars } = await import('../frontend/src/store/ledger.js')

  const prevProfile = store.profile
  const prevSession = store.session
  try {
    store.session = null
    store.profile = {
      stars: 0,
      dailyTasks: { math: 0, chinese: 0, english: 0 },
      rewardEventKeys: [],
      starLedger: [],
      counters: {},
    }
    const meta = { refKey: 'daily_practice:2026-12-27', reason: '每日一练完成奖励' }
    const first = rewardStars(15, null, meta)
    const second = rewardStars(15, null, meta)
    assert.equal(first, true, '当日首次完成每日一练应发星')
    assert.equal(second, false, '同日重复完成每日一练不应重复发星')
    assert.equal(store.profile.stars, 15)
    assert.equal(store.profile.starLedger.length, 1)
    assert.ok(store.profile.rewardEventKeys.includes('daily_practice:2026-12-27'))
    // 次日新 refKey 可正常再次发星
    const nextDay = rewardStars(10, null, { refKey: 'daily_practice:2026-12-28', reason: '每日一练完成奖励' })
    assert.equal(nextDay, true)
    assert.equal(store.profile.stars, 25)
  } finally {
    store.profile = prevProfile
    store.session = prevSession
  }

  const hubTxt = readFileSync(new URL('../frontend/src/components/DailyHub.vue', import.meta.url), 'utf8')
  assert.ok(hubTxt.includes('refKey: `daily_practice:${todayStr()}`'))
  assert.ok(hubTxt.includes('qz.reward = granted ? reward : 0'))
  assert.ok(hubTxt.includes('qz.alreadyClaimed = reward > 0 && !granted'))
  assert.ok(hubTxt.includes('今日奖励已领取'))
  assert.ok(/function closeQuiz\(\)\s*\{\s*stopSpeaking\(\)\s*quiz\.value = null\s*\}/.test(hubTxt))
  assert.ok(hubTxt.includes('useDialogA11y(computed(() => Boolean(quiz.value)), () => { closeQuiz() })'))
  assert.ok(hubTxt.includes('watch(() => store.profile?.childId, () => { closeQuiz() })'))
})

test('V2.9.11 T3 & T4：语文趣味/英语情景问答分级给星与 dialog 维度统计', async () => {
  const { readFileSync } = await import('node:fs')
  const funTxt = readFileSync(new URL('../frontend/src/components/ChineseFunModule.vue', import.meta.url), 'utf8')
  assert.ok(funTxt.includes('const wrongAttempts = ref(0)') && funTxt.includes("const rewardHint = ref('')"))
  assert.ok(/wrongAttempts\.value = 0\s*\n\s*rewardHint\.value = ''/.test(funTxt))
  assert.ok(funTxt.includes('wrongAttempts.value += 1'))
  assert.ok(funTxt.includes('if (wrongAttempts.value === 0)'))
  assert.ok(funTxt.includes('rewardStars(2, \'chinese\', { reason: `语文趣味：${q.value.tag}`'))
  assert.ok(funTxt.includes('} else if (wrongAttempts.value === 1)'))
  assert.ok(funTxt.includes("rewardStars(1, 'chinese', { reason: `语文趣味订正：${q.value.tag}`"))
  assert.ok(funTxt.includes("rewardHint.value = '已订正（错超过1次不给星，已入错题本）'"))
  assert.ok(funTxt.includes('${rewardHint}'))

  const dlgTxt = readFileSync(new URL('../frontend/src/components/EnglishDialogModule.vue', import.meta.url), 'utf8')
  const wrongDialogStats = dlgTxt.match(/recordStat\('english', false, 'dialog'\)/g) || []
  assert.ok(wrongDialogStats.length >= 2, '连词成句与情景问答答错均应计入 dialog 维度')
  assert.ok(!/recordStat\('english', false\)/.test(dlgTxt), '英语对话模块答错不得遗漏 dialog 维度')
  assert.ok(dlgTxt.includes('const pairWrongAttempts = ref(0)'))
  assert.ok(/pairLocked\.value = false\s*\n\s*pairWrongAttempts\.value = 0/.test(dlgTxt))
  assert.ok(dlgTxt.includes('pairWrongAttempts.value += 1'))
  assert.ok(dlgTxt.includes('if (pairWrongAttempts.value === 0)'))
  assert.ok(dlgTxt.includes("rewardStars(2, 'english', { reason: '英语情景问答测验'"))
  assert.ok(dlgTxt.includes('} else if (pairWrongAttempts.value === 1)'))
  assert.ok(dlgTxt.includes("rewardStars(1, 'english', { reason: '英语情景问答订正'"))
  assert.ok(dlgTxt.includes('错超过1次不给星'))
})

test('V2.9.12 T1：古诗与汉字描红按日 refKey 幂等防连点刷星', async () => {
  const { readFileSync } = await import('node:fs')
  const { store } = await import('../frontend/src/store/state.js')
  const { rewardStars } = await import('../frontend/src/store/ledger.js')

  const prevProfile = store.profile
  const prevSession = store.session
  try {
    store.session = null
    store.profile = {
      stars: 0,
      dailyTasks: { math: 0, chinese: 0, english: 0 },
      rewardEventKeys: [],
      starLedger: [],
      skillPoints: { math: 0, language: 0, english: 0, science: 0, creative: 0 },
      counters: {},
      pet: { inventory: { math_fruit: 0, chinese_leaf: 0, english_candy: 0 } },
    }

    // 同一首诗同一天连点 3 次只发一次星、只记一次打卡
    const poemKey = 'poem_checkin:2026-12-27:静夜思'
    assert.equal(rewardStars(2, 'chinese', { refKey: poemKey, reason: '古诗打卡：静夜思', skillTrack: 'language' }), true)
    assert.equal(rewardStars(2, 'chinese', { refKey: poemKey, reason: '古诗打卡：静夜思', skillTrack: 'language' }), false)
    assert.equal(rewardStars(2, 'chinese', { refKey: poemKey, reason: '古诗打卡：静夜思', skillTrack: 'language' }), false)
    assert.equal(store.profile.stars, 2)
    assert.equal(store.profile.dailyTasks.chinese, 1)
    assert.equal(store.profile.starLedger.length, 1)
    assert.equal(store.profile.starLedger[0].reason, '古诗打卡：静夜思')

    // 换一首诗可正常再次发星
    assert.equal(rewardStars(2, 'chinese', {
      refKey: 'poem_checkin:2026-12-27:春晓',
      reason: '古诗打卡：春晓',
      skillTrack: 'language',
    }), true)
    assert.equal(store.profile.stars, 4)
    assert.equal(store.profile.dailyTasks.chinese, 2)

    // 同一个字同日重复描红不重复发星，换字可发星
    const hanziKey = 'hanzi_checkin:2026-12-27:天'
    assert.equal(rewardStars(2, 'chinese', { refKey: hanziKey, reason: '汉字描红：天', skillTrack: 'language' }), true)
    assert.equal(rewardStars(2, 'chinese', { refKey: hanziKey, reason: '汉字描红：天', skillTrack: 'language' }), false)
    assert.equal(store.profile.stars, 6)
    assert.equal(rewardStars(2, 'chinese', { refKey: 'hanzi_checkin:2026-12-27:地', reason: '汉字描红：地', skillTrack: 'language' }), true)
    assert.equal(store.profile.stars, 8)
    assert.equal(store.profile.dailyTasks.chinese, 4)
  } finally {
    store.profile = prevProfile
    store.session = prevSession
  }

  const poemTxt = readFileSync(new URL('../frontend/src/components/chinese/ChinesePoemVault.vue', import.meta.url), 'utf8')
  assert.ok(poemTxt.includes("todayStr, recordStat, rewardStars"))
  assert.ok(poemTxt.includes('const title = poem.value?.title || \'unknown\''))
  assert.ok(poemTxt.includes('const refKey = `poem_checkin:${todayStr()}:${title}`'))
  assert.ok(poemTxt.includes('const granted = rewardStars(2, \'chinese\', { refKey, reason: `古诗打卡：${title}`, skillTrack: \'language\' })'))
  assert.ok(poemTxt.includes('if (granted)') && poemTxt.includes("recordStat('chinese', true, 'poem')"))
  assert.ok(poemTxt.includes('这首诗今天已经打过卡啦'))

  const hanziTxt = readFileSync(new URL('../frontend/src/components/chinese/ChineseHanziWriter.vue', import.meta.url), 'utf8')
  assert.ok(hanziTxt.includes("gradeLabel, todayStr, recordStat, rewardStars"))
  assert.ok(hanziTxt.includes('function grantHanziCheckin(char, successMsg)'))
  assert.ok(hanziTxt.includes('refKey: `hanzi_checkin:${todayStr()}:${target}`'))
  assert.ok(hanziTxt.includes('reason: `汉字描红：${target}`'))
  assert.ok(hanziTxt.includes('if (granted)') && hanziTxt.includes("recordStat('chinese', true)"))
  assert.ok(hanziTxt.includes('今天已经拿过描红奖励啦'))
  assert.ok(hanziTxt.includes('grantHanziCheckin(ch, `🎉 太棒了！“${ch}”写完啦！+2⭐`)'))
  assert.ok(hanziTxt.includes('grantHanziCheckin(ch, `🎉 太棒了！“${ch}”打卡成功！+2⭐`)'))
  assert.ok(!/rewardStars\(2, 'chinese'\)/.test(hanziTxt), '汉字描红不得存在无 refKey 的发星调用')
})

test('V2.9.12 T2：复习结算零分不发星、二刷不虚假展示与第 5 阶征服判断', async () => {
  const { readFileSync } = await import('node:fs')
  const { store } = await import('../frontend/src/store/state.js')
  const { rewardStars } = await import('../frontend/src/store/ledger.js')
  const { applyReviewResult } = await import('../frontend/src/utils/srsEngine.js')
  const { normalizeFill } = await import('../frontend/src/utils/papers/fillNormalize.js')

  // 归一化行为：全角空格/撇号/引号/空白均容错
  assert.equal(normalizeFill(' DON’T '), "don't")
  assert.equal(normalizeFill('hello\u3000  world'), 'hello world')
  assert.equal(normalizeFill('“Apple”'), '"apple"')

  // 同日二刷奖励：首次发放 rawStars，第二次被 refKey 拦截返回 false
  const prevProfile = store.profile
  const prevSession = store.session
  try {
    store.session = null
    store.profile = {
      stars: 0,
      dailyTasks: { math: 0, chinese: 0, english: 0 },
      rewardEventKeys: [],
      starLedger: [],
      counters: {},
    }
    const refKey = 'srs-review:2026-12-27'
    const rawStars = Math.min(6, Math.ceil(3 / 2))
    const first = rewardStars(rawStars, null, { refKey, reason: '跨学科艾宾浩斯复习奖励' })
    const second = rewardStars(rawStars, null, { refKey, reason: '跨学科艾宾浩斯复习奖励' })
    assert.equal(first, true)
    assert.equal(second, false)
    assert.equal(store.profile.stars, 2, '同日二刷不得重复加星')
    assert.equal(store.profile.starLedger.length, 1)
  } finally {
    store.profile = prevProfile
    store.session = prevSession
  }

  // 4 阶条目答对推进到 5 阶并标记 mastered
  const profile = {
    wrongQuestions: [
      { id: 'wq-stage4', subject: 'math', prompt: '8+9=?', answer: '17', srsStage: 4, nextReviewDate: '2026-12-27' },
    ],
  }
  const next = applyReviewResult(profile, { kind: 'wrong', refKey: 'wq-stage4', id: 'wq:wq-stage4', srsStage: 4 }, true, '2026-12-27')
  assert.equal(next.srsStage, 5)
  assert.equal(next.mastered, true)
  assert.equal(profile.wrongQuestions[0].srsStage, 5)

  const reviewTxt = readFileSync(new URL('../frontend/src/components/review/UnifiedReviewRunner.vue', import.meta.url), 'utf8')
  assert.ok(reviewTxt.includes('function normalizeAnswer(text)'))
  assert.ok(reviewTxt.includes('normalizeAnswer(current.value.answer) === normalizeAnswer(answer)'))
  assert.ok(reviewTxt.includes('if (current.value.subject) recordStat(current.value.subject, ok)'))
  assert.ok(reviewTxt.includes('const nextStage = Math.min(5, (Number(current.value.srsStage) || 0) + 1)'))
  assert.ok(reviewTxt.includes("已征服归档"))
  assert.ok(reviewTxt.includes('const rawStars = correct.value > 0 ? Math.min(6, Math.ceil(correct.value / 2)) : 0'))
  assert.ok(reviewTxt.includes('earnedStars.value = granted ? rawStars : 0'))
  assert.ok(reviewTxt.includes('alreadyClaimed.value = rawStars > 0 && !granted'))
  assert.ok(reviewTxt.includes('今日复习奖励已领取，多复习一遍记得更牢！'))
  assert.ok(!reviewTxt.includes('Math.max(1, Math.min(6'))
  assert.ok(reviewTxt.includes('const alreadyClaimed = ref(false)'))
  assert.ok(reviewTxt.includes('alreadyClaimed.value = false'))
})

test('V2.9.12 T3：作文删除二次确认、编辑态清空与 parts 浅拷贝', async () => {
  const { readFileSync } = await import('node:fs')
  const coachTxt = readFileSync(new URL('../frontend/src/components/chinese/ChineseWritingCoach.vue', import.meta.url), 'utf8')
  assert.ok(coachTxt.includes('@click="confirmDeleteWork(w)"'))
  assert.ok(!coachTxt.includes('@click="deleteWritingWork(w.id)"'), '删除按钮不得直接永久删除作品')
  assert.ok(coachTxt.includes("import { showToast, showModal } from '../../store/ui.js'"))
  assert.ok(coachTxt.includes('function confirmDeleteWork(w)'))
  assert.ok(coachTxt.includes('showModal({'))
  assert.ok(coachTxt.includes('charCount') && coachTxt.includes('字）将被永久删除'))
  assert.ok(coachTxt.includes("text: '确认删除'"))
  assert.ok(coachTxt.includes('deleteWritingWork(w.id)'))
  assert.ok(coachTxt.includes("if (editingId.value === w.id) editingId.value = ''"))
  assert.ok(coachTxt.includes("showToast('已删除该篇作品')"))
  assert.ok(coachTxt.includes('parts: { ...parts }'))
})

test('V2.9.13 T1：讲题录音保存防重入、refKey 幂等与孤儿回调清理', async () => {
  const { readFileSync } = await import('node:fs')
  const { store } = await import('../frontend/src/store/state.js')
  const { rewardStars } = await import('../frontend/src/store/ledger.js')

  const vaultTxt = readFileSync(new URL('../frontend/src/components/VaultModule.vue', import.meta.url), 'utf8')
  assert.ok(vaultTxt.includes('const savingRetell = ref(false)'))
  assert.ok(vaultTxt.includes(':disabled="savingRetell"'))
  assert.ok(vaultTxt.includes("{{ savingRetell ? '保存中…' : '✅ 保存 (+3⭐)' }}"))
  assert.ok(vaultTxt.includes('if (savingRetell.value || !retellBlob || !retelling.value) return'))
  assert.ok(vaultTxt.includes('savingRetell.value = true'))
  assert.ok(/finally\s*{\s*savingRetell\.value = false\s*}/.test(vaultTxt))
  assert.ok(vaultTxt.includes('rewardStars(3, q.subject || null, {'))
  assert.ok(vaultTxt.includes('refKey: `retell:${q.id}`'))
  assert.ok(vaultTxt.includes("reason: '错题讲题录音'"))
  assert.ok(vaultTxt.includes('本题讲题奖励已领过'))
  assert.ok(!vaultTxt.includes('rewardStars(3)\n'), '不得存在无 refKey 的裸发星')
  assert.ok(vaultTxt.includes('function stopRetellStream(discard = false)'))
  assert.ok(vaultTxt.includes('retellRec.ondataavailable = null'))
  assert.ok(vaultTxt.includes('retellRec.onstop = null'))
  assert.ok(vaultTxt.includes('retellChunks = []'))

  // openRetell / closeRetell / onDeactivated / onBeforeUnmount 统一 discard 清理孤儿回调
  const openBlock = vaultTxt.slice(vaultTxt.indexOf('function openRetell(q)'), vaultTxt.indexOf('function closeRetell()'))
  assert.ok(openBlock.includes('if (retellUrl.value) URL.revokeObjectURL(retellUrl.value)'))
  assert.ok(openBlock.includes('stopRetellStream(true)'))
  const closeBlock = vaultTxt.slice(vaultTxt.indexOf('function closeRetell()'), vaultTxt.indexOf('function stopRetellStream'))
  assert.ok(closeBlock.includes('stopRetellStream(true)'))
  const deactBlock = vaultTxt.slice(vaultTxt.indexOf('onDeactivated(() =>'), vaultTxt.indexOf('onBeforeUnmount(() =>'))
  assert.ok(deactBlock.includes('stopRetellStream(true)'))
  const unmountBlock = vaultTxt.slice(vaultTxt.indexOf('onBeforeUnmount(() =>'), vaultTxt.indexOf('function resolveMonster'))
  assert.ok(unmountBlock.includes('stopRetellStream(true)'))
  assert.ok(vaultTxt.includes('stopRetellStream(false)'), '主动停止录音仍走 discard=false 生成试听')

  // refKey 幂等行为：同题二次保存不重复发星，换题可发
  const prevProfile = store.profile
  const prevSession = store.session
  try {
    store.session = null
    store.profile = {
      stars: 0,
      dailyTasks: { math: 0, chinese: 0, english: 0 },
      rewardEventKeys: [],
      starLedger: [],
      skillPoints: { math: 0, language: 0, english: 0, science: 0, creative: 0 },
      counters: {},
      pet: { inventory: { math_fruit: 0, chinese_leaf: 0, english_candy: 0 } },
    }
    assert.equal(rewardStars(3, 'math', { refKey: 'retell:wq-1', reason: '错题讲题录音' }), true)
    assert.equal(rewardStars(3, 'math', { refKey: 'retell:wq-1', reason: '错题讲题录音' }), false)
    assert.equal(store.profile.stars, 3)
    assert.equal(store.profile.starLedger.length, 1)
    assert.equal(store.profile.starLedger[0].reason, '错题讲题录音')
    assert.equal(rewardStars(3, 'chinese', { refKey: 'retell:wq-2', reason: '错题讲题录音' }), true)
    assert.equal(store.profile.stars, 6)
  } finally {
    store.profile = prevProfile
    store.session = prevSession
  }
})

test('V2.9.13 T2：喂食失败/闯关 0 星不污染每日任务计数', async () => {
  const { readFileSync } = await import('node:fs')
  const { store, todayStr } = await import('../frontend/src/store/state.js')
  const { feedPet } = await import('../frontend/src/store/gamification.js')
  const { recordChallengeResult } = await import('../frontend/src/store/learning.js')

  const prevProfile = store.profile
  const prevSession = store.session
  const prevDoc = globalThis.document
  globalThis.document = {
    createElement: () => ({ style: {}, remove() {}, className: '' }),
    body: { appendChild() {} },
  }
  try {
    store.session = null
    const today = todayStr()
    store.profile = {
      childId: 'c1',
      stars: 0,
      dailyTasks: { math: 0, chinese: 0, english: 0 },
      rewardEventKeys: [],
      starLedger: [],
      counters: {},
      badges: [],
      historyDates: [today],
      pet: { lastFedDate: today, inventory: { math_fruit: 0, chinese_leaf: 0, english_candy: 0 } },
      dailyExtra: { date: today, petFeedCount: 0, challengeCount: 2 },
      challengeProgress: {
        'g1_s1::math::l1': { stars: 3, best: 10, total: 10, attempts: 2, clearedAt: today },
      },
    }

    // 指定食物库存为 0：喂养失败且不得累加 petFeedCount
    assert.equal(feedPet('math_fruit').ok, false)
    assert.equal(store.profile.dailyExtra.petFeedCount, 0, '库存不足喂养失败不得累计每日喂食任务')
    // 无参喂食但今日免费喂食已用完：失败且不得累加
    assert.equal(feedPet().ok, false)
    assert.equal(store.profile.dailyExtra.petFeedCount, 0, '免费喂食失败不得累计每日喂食任务')
    // 真正喂食成功 +1
    store.profile.pet.inventory.math_fruit = 1
    assert.equal(feedPet('math_fruit').ok, true)
    assert.equal(store.profile.dailyExtra.petFeedCount, 1)
    // 库存用尽后再喂失败，计数不变
    assert.equal(feedPet('math_fruit').ok, false)
    assert.equal(store.profile.dailyExtra.petFeedCount, 1, '失败分支不得再次累加')
    // 跨天免费喂食成功 +1（新的一天重置为 1）
    store.profile.dailyExtra.date = '2000-01-01'
    store.profile.pet.lastFedDate = '2000-01-01'
    assert.equal(feedPet().ok, true)
    assert.equal(store.profile.dailyExtra.petFeedCount, 1, '新的一天首次成功喂食计数为 1')

    // 已通关关卡（prevStars=3）本次 0 星失败：challengeCount 不增加
    const before = store.profile.dailyExtra.challengeCount
    const r0 = recordChallengeResult('g1_s1::math::l1', { stars: 0, correct: 0, total: 5 })
    assert.equal(r0.stars, 3, '历史最高星数仍应保留')
    assert.equal(store.profile.dailyExtra.challengeCount, before, '0 星失败不得累计今日闯关任务')
    // 本次 >=1 星：+1
    recordChallengeResult('g1_s1::math::l1', { stars: 1, correct: 5, total: 5 })
    assert.equal(store.profile.dailyExtra.challengeCount, before + 1, '本次达 1 星应累计今日闯关任务')
  } finally {
    store.profile = prevProfile
    store.session = prevSession
    globalThis.document = prevDoc
  }

  const gamTxt = readFileSync(new URL('../frontend/src/store/gamification.js', import.meta.url), 'utf8')
  const feedBody = gamTxt.slice(gamTxt.indexOf('export function feedPet'), gamTxt.indexOf('export function getFamilyLeaderboard'))
  const incCount = (feedBody.match(/petFeedCount = \(extra\.petFeedCount \|\| 0\) \+ 1/g) || []).length
  assert.equal(incCount, 2, '仅两条成功分支可递增 petFeedCount')
  assert.ok(!feedBody.slice(0, feedBody.indexOf('const avail')).includes('petFeedCount'), '库存校验前不得递增 petFeedCount')

  const learnTxt = readFileSync(new URL('../frontend/src/store/learning.js', import.meta.url), 'utf8')
  assert.ok(learnTxt.includes('const curStars = Math.max(0, Math.min(3, Number(stars) || 0))'))
  assert.ok(learnTxt.includes('if (curStars >= 1) extra.challengeCount = (extra.challengeCount || 0) + 1'))
  assert.ok(!learnTxt.includes('if (nextStars >= 1) extra.challengeCount'))
})

test('V2.9.13 T3：试卷诊断保留 paperHistory 键名且无 extra 二次写入保留元字段', async () => {
  const { readFileSync } = await import('node:fs')
  const { savePaperRecord, getPaperRecord } = await import('../frontend/src/utils/papers/paperHistory.js')
  const { buildLearningDiagnosis } = await import('../frontend/src/utils/learningDiagnosis.js')

  const profile = { gradeTerm: 'g1_s1', paperHistory: {} }
  const paperId = 'g1_s1::chinese::final_a'
  savePaperRecord(profile, paperId, 70, { subject: 'chinese', termId: 'g1_s1', title: '语文期末模拟卷' })
  // 无 extra 二次写入：原有 subject/termId/title 必须保留
  savePaperRecord(profile, paperId, 92)
  const rec = getPaperRecord(profile, paperId)
  assert.equal(rec.bestScore, 92)
  assert.equal(rec.attempts, 2)
  assert.equal(profile.paperHistory[paperId].subject, 'chinese')
  assert.equal(profile.paperHistory[paperId].termId, 'g1_s1')
  assert.equal(profile.paperHistory[paperId].title, '语文期末模拟卷')

  // 同科两套低于 85 分试卷 → id 唯一且 payload.paperId 正确
  const diag = buildLearningDiagnosis({
    gradeTerm: 'g1_s1',
    paperHistory: {
      'g1_s1::chinese::final_a': { subject: 'chinese', termId: 'g1_s1', title: '语文第一套', bestScore: 62, attempts: 1 },
      'g1_s1::chinese::final_b': { subject: 'chinese', termId: 'g1_s1', title: '语文第二套', bestScore: 74, attempts: 1 },
    },
  }, '2026-12-27')
  const paperItems = diag.weakItems.filter((x) => String(x.id).startsWith('paper_hist:'))
  assert.equal(paperItems.length, 2)
  const ids = paperItems.map((x) => x.id)
  assert.equal(new Set(ids).size, 2, '同科多套试卷诊断 id 不得撞车')
  assert.ok(ids.includes('paper_hist:g1_s1::chinese::final_a'))
  assert.ok(ids.includes('paper_hist:g1_s1::chinese::final_b'))
  assert.equal(
    paperItems.find((x) => x.id === 'paper_hist:g1_s1::chinese::final_a').payload.paperId,
    'g1_s1::chinese::final_a',
  )
  assert.equal(
    paperItems.find((x) => x.id === 'paper_hist:g1_s1::chinese::final_b').payload.paperId,
    'g1_s1::chinese::final_b',
  )

  const diagTxt = readFileSync(new URL('../frontend/src/utils/learningDiagnosis.js', import.meta.url), 'utf8')
  assert.ok(diagTxt.includes('.map(([id, rec]) => ({ id, ...rec }))'))
  const histTxt = readFileSync(new URL('../frontend/src/utils/papers/paperHistory.js', import.meta.url), 'utf8')
  assert.ok(histTxt.includes('const rawPrev = profile.paperHistory[paperId] || {}'))
  assert.ok(histTxt.includes('subject: extra.subject || rawPrev.subject'))
  assert.ok(histTxt.includes('termId: extra.termId || rawPrev.termId'))
  assert.ok(histTxt.includes('title: extra.title || rawPrev.title'))
})

test('V2.9.14 T1：5 个练习组件答对过渡期加锁防连点且切题重置', async () => {
  const { readFileSync } = await import('node:fs')

  const pinyinTxt = readFileSync(new URL('../frontend/src/components/chinese/ChinesePinyinQuiz.vue', import.meta.url), 'utf8')
  assert.ok(/if \(opt === cur\.answer\) \{\s*pinyinLocked\.value = true/.test(pinyinTxt), '拼音答对分支必须立即加锁')
  assert.ok(pinyinTxt.includes('if (pinyinLocked.value || !pinyinQ.value) return'))
  const nextPinyinBlock = pinyinTxt.slice(pinyinTxt.indexOf('function nextPinyinQuestion()'), pinyinTxt.indexOf('function playPinyinAudio'))
  assert.ok(nextPinyinBlock.includes('pinyinLocked.value = false'), '切题必须重置拼音锁')

  const wordTxt = readFileSync(new URL('../frontend/src/components/english/WordListenGame.vue', import.meta.url), 'utf8')
  assert.ok(/if \(opt\.word === q\.word\) \{\s*engLocked\.value = true/.test(wordTxt), '听音选图答对分支必须立即加锁')
  assert.ok(wordTxt.includes('if (engLocked.value || !currentEngQ.value) return'))
  const nextWordBlock = wordTxt.slice(wordTxt.indexOf('function nextEnglishQuestion()'), wordTxt.indexOf('function playEnglishAudio'))
  assert.ok(nextWordBlock.includes('engLocked.value = false'), '切题必须重置听音选图锁')

  const clockTxt = readFileSync(new URL('../frontend/src/components/math/MathClockLab.vue', import.meta.url), 'utf8')
  assert.ok(clockTxt.includes('const clockLocked = ref(false)'))
  const genClockBlock = clockTxt.slice(clockTxt.indexOf('function generateClockQuiz()'), clockTxt.indexOf('function answerClock(opt)'))
  assert.ok(genClockBlock.includes('clearTimeout(clockNextTimer)'))
  assert.ok(genClockBlock.includes('clockLocked.value = false'), '生成新题必须重置时钟锁')
  assert.ok(/function answerClock\(opt\) \{\s*if \(clockLocked\.value\) return/.test(clockTxt))
  assert.ok(/if \(opt === ans\) \{\s*clockLocked\.value = true/.test(clockTxt), '时钟答对分支必须立即加锁')

  const marketTxt = readFileSync(new URL('../frontend/src/components/math/MathMarketGame.vue', import.meta.url), 'utf8')
  assert.ok(marketTxt.includes('const marketLocked = ref(false)'))
  const nextMarketBlock = marketTxt.slice(marketTxt.indexOf('function nextMarketItem()'), marketTxt.indexOf('function addMoney('))
  assert.ok(nextMarketBlock.includes('clearTimeout(marketNextTimer)'))
  assert.ok(nextMarketBlock.includes('marketLocked.value = false'), '切换/切换题目必须重置超市锁')
  assert.ok(/function payMarket\(\) \{\s*if \(marketLocked\.value\) return/.test(marketTxt))
  assert.ok(/if \(paidJiao\.value === target\) \{\s*marketLocked\.value = true/.test(marketTxt), '结账成功分支必须立即加锁')

  const phonicsTxt = readFileSync(new URL('../frontend/src/components/PhonicsLab.vue', import.meta.url), 'utf8')
  assert.ok(phonicsTxt.includes('const { setTimeoutSafe, clearAll: clearManagedTimers } = useManagedTimers()'))
  assert.ok(phonicsTxt.includes('const quizLocked = ref(false)'))
  assert.ok(/function switchMode\(next\) \{\s*clearManagedTimers\(\)\s*quizLocked\.value = false/.test(phonicsTxt))
  assert.ok(/function nextQuiz\(\) \{\s*clearManagedTimers\(\)\s*quizLocked\.value = false/.test(phonicsTxt))
  assert.ok(phonicsTxt.includes('if (!target.value || quizLocked.value) return'))
  assert.ok(/if \(ok\) \{\s*quizLocked\.value = true/.test(phonicsTxt), '拼读答对分支必须立即加锁')
})

test('V2.9.14 T2：useVoiceRecorder 停止时解绑孤儿回调并拦截 getUserMedia 竞态', async () => {
  const { readFileSync } = await import('node:fs')
  const recTxt = readFileSync(new URL('../frontend/src/composables/useVoiceRecorder.js', import.meta.url), 'utf8')

  assert.ok(recTxt.includes('let sessionSeq = 0'))
  assert.ok(recTxt.includes('let starting = false'))
  assert.ok(recTxt.includes('if (starting) return'))
  assert.ok(recTxt.includes('starting = true'))
  assert.ok(recTxt.includes('const mySeq = ++sessionSeq'))
  assert.ok(recTxt.includes('const nextStream = await navigator.mediaDevices.getUserMedia({ audio: true })'))
  assert.ok(recTxt.includes('if (mySeq !== sessionSeq) {'))
  assert.ok(recTxt.includes('nextStream.getTracks().forEach((t) => t.stop())'))
  assert.ok(/finally\s*{\s*starting = false\s*}/.test(recTxt))

  const stopBlock = recTxt.slice(recTxt.indexOf('function stop() {'), recTxt.indexOf('onDeactivated(() =>'))
  assert.ok(stopBlock.includes('sessionSeq++'), 'stop 必须递增 sessionSeq 使在途授权失效')
  assert.ok(stopBlock.includes('rec.ondataavailable = null'))
  assert.ok(stopBlock.includes('rec.onstop = null'))
  assert.ok(stopBlock.includes('chunks = []'))
  assert.ok(stopBlock.includes('state.recording = false'))
  assert.ok(stopBlock.includes('rec = null'))
  assert.ok(stopBlock.includes('releaseStream()'))
  assert.ok(stopBlock.indexOf('rec.onstop = null') < stopBlock.indexOf('rec.stop()'), '必须先解绑 onstop 再 stop 录音器')
  assert.ok(stopBlock.indexOf('rec.ondataavailable = null') < stopBlock.indexOf('rec.stop()'))

  // 主动停止录音仍保留 onstop 回调以生成试听音频
  const toggleStart = recTxt.indexOf('async function toggle()')
  const toggleStopBlock = recTxt.slice(toggleStart, recTxt.indexOf('stopPlayback()', toggleStart))
  assert.ok(/if \(rec && rec\.state === 'recording'\) \{\s*rec\.stop\(\)\s*return\s*\}/.test(toggleStopBlock))
  assert.ok(!toggleStopBlock.includes('rec.onstop = null'))
})

test('V2.9.14 T3：听写完成奖励 refKey 幂等与播放中切词重置定时器', async () => {
  const { readFileSync } = await import('node:fs')
  const { store } = await import('../frontend/src/store/state.js')
  const { rewardStars } = await import('../frontend/src/store/ledger.js')

  const dictTxt = readFileSync(new URL('../frontend/src/components/chinese/ChineseDictation.vue', import.meta.url), 'utf8')
  assert.ok(dictTxt.includes('activeTerm, todayStr, recordStat, rewardStars'))
  const refKeyLine = 'const refKey = `cn_dictation:${activeTerm.value}:${scopeKey}:${dictationMode.value}:${dictationPageIdx.value}:${todayStr()}`'
  assert.ok(dictTxt.includes(refKeyLine), '听写完成 refKey 必须包含学期/范围/模式/页码/日期')
  assert.ok(dictTxt.includes("const granted = rewardStars(2, 'chinese', {"))
  assert.ok(dictTxt.includes('reason: `听写完成：${dictationBadge.value}`'))
  assert.ok(dictTxt.includes("skillTrack: 'language'"))
  assert.ok(dictTxt.includes("showToast(granted ? '听写完成！奖励 +2⭐' : '听写完成！（本组今日奖励已领过）')"))
  assert.ok(!dictTxt.includes("rewardStars(2, 'chinese')\n"), '不得存在无 refKey 的裸发星')
  const stepBlock = dictTxt.slice(dictTxt.indexOf('function stepDictationWord(d)'), dictTxt.indexOf('function markDictationWord'))
  assert.ok(stepBlock.includes('if (dictationPlaying.value) scheduleNextDictation()'), '播放中手动切词必须重置定时器')

  // refKey 幂等行为：同一组当日二次完成不发星，换页/换模式可再发
  const prevProfile = store.profile
  const prevSession = store.session
  try {
    store.session = null
    store.profile = {
      stars: 0,
      dailyTasks: { math: 0, chinese: 0, english: 0 },
      rewardEventKeys: [],
      starLedger: [],
      skillPoints: { math: 0, language: 0, english: 0, science: 0, creative: 0 },
      counters: {},
      pet: { inventory: { math_fruit: 0, chinese_leaf: 0, english_candy: 0 } },
    }
    const mkKey = (page, mode) => `cn_dictation:g1_s1:all:${mode}:${page}:2026-12-27`
    assert.equal(rewardStars(2, 'chinese', { refKey: mkKey(0, 'char'), reason: '听写完成：全部', skillTrack: 'language' }), true)
    assert.equal(rewardStars(2, 'chinese', { refKey: mkKey(0, 'char'), reason: '听写完成：全部', skillTrack: 'language' }), false)
    assert.equal(store.profile.stars, 2)
    assert.equal(store.profile.starLedger.length, 1)
    assert.equal(rewardStars(2, 'chinese', { refKey: mkKey(1, 'char'), reason: '听写完成：全部', skillTrack: 'language' }), true)
    assert.equal(rewardStars(2, 'chinese', { refKey: mkKey(0, 'word'), reason: '听写完成：全部', skillTrack: 'language' }), true)
    assert.equal(store.profile.stars, 6)
  } finally {
    store.profile = prevProfile
    store.session = prevSession
  }
})
