<template>
  <section class="space-y-4">
    <!-- 顶部说明 + 分类筛选 -->
    <div class="bg-white border-4 border-rose-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
      <div>
        <h3 class="text-lg sm:text-xl font-extrabold text-rose-900">🎯 语文趣味拓展</h3>
        <p class="text-xs text-stone-500 mt-1">课外积累：反义词、量词搭配、成语填空、歇后语小猜谜</p>
      </div>
      <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          v-for="cat in CATEGORIES"
          :key="cat.id"
          type="button"
          class="btn-bounce shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2"
          :class="
            category === cat.id
              ? 'bg-rose-500 border-rose-500 text-white shadow-2xs'
              : 'bg-white border-rose-100 text-rose-800 hover:bg-rose-50'
          "
          @click="setCategory(cat.id)"
        >
          {{ cat.icon }} {{ cat.label }}
        </button>
      </div>
    </div>

    <!-- 主答题区 -->
    <div v-if="q" class="bg-white border-4 border-rose-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
      <div class="flex items-center justify-between text-xs font-extrabold">
        <span class="bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1 rounded-full">{{ q.tag }}</span>
        <span class="text-amber-600">已答对 {{ solved }} 题 · 答对 +2⭐</span>
      </div>

      <div class="bg-rose-50/60 border-2 border-rose-100 rounded-2xl p-5 text-center space-y-2">
        <div class="text-xl sm:text-2xl font-extrabold text-stone-800 leading-relaxed">{{ q.prompt }}</div>
        <button type="button" class="text-xs font-bold text-rose-600 hover:underline" @click="speakPrompt">
          🔊 听一听题目
        </button>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <button
          v-for="opt in q.options"
          :key="opt"
          type="button"
          class="btn-bounce py-4 px-2 rounded-2xl border-2 text-lg sm:text-xl font-extrabold transition"
          :class="optionClass(opt)"
          :disabled="answered && isRight"
          @click="pickOption(opt)"
        >
          {{ opt }}
        </button>
      </div>

      <div
        v-if="answered"
        class="rounded-2xl border-2 p-4 space-y-1"
        :class="isRight ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'"
      >
        <div class="text-sm font-extrabold">{{ isRight ? '🎉 答对啦！+2⭐' : '💡 再试试看，小提示：' }}</div>
        <div class="text-xs sm:text-sm font-bold leading-relaxed">{{ q.explain }}</div>
      </div>

      <div class="flex justify-center pt-1">
        <button
          type="button"
          class="btn-bounce bg-rose-500 text-white font-extrabold px-6 py-3 rounded-2xl text-sm shadow-sm"
          @click="nextQuestion"
        >
          {{ isRight ? '🚀 下一题' : '🎲 换一题' }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { recordStat, rewardStars, addWrongQuestion } from '../store/app.js'
import { speak, playMagicMergeSound, playWrongSound } from '../utils/audio.js'

const CATEGORIES = [
  { id: 'all', icon: '🎲', label: '综合随机' },
  { id: 'antonym', icon: '↔️', label: '反义词' },
  { id: 'measure', icon: '📏', label: '量词搭配' },
  { id: 'idiom', icon: '📜', label: '成语填空' },
  { id: 'riddle', icon: '😄', label: '歇后语' },
]

const BANK = [
  // 反义词
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“宽” 的反义词是？', options: ['窄', '大', '长', '高'], answer: '窄', explain: '马路很宽，小巷很窄。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“冷” 的反义词是？', options: ['热', '冰', '凉', '雪'], answer: '热', explain: '冬天很冷，夏天很热。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“早” 的反义词是？', options: ['晚', '快', '慢', '近'], answer: '晚', explain: '早睡早起，晚上天黑得早。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“深” 的反义词是？', options: ['浅', '远', '轻', '重'], answer: '浅', explain: '大海很深，小溪很浅。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“高” 的反义词是？', options: ['低', '胖', '瘦', '多'], answer: '低', explain: '山很高，山脚很低。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“前” 的反义词是？', options: ['后', '左', '右', '上'], answer: '后', explain: '前门进，后门出。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“轻” 的反义词是？', options: ['重', '软', '硬', '新'], answer: '重', explain: '羽毛很轻，石头很重。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“粗” 的反义词是？', options: ['细', '短', '直', '弯'], answer: '细', explain: '大树很粗，小草很细。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“真” 的反义词是？', options: ['假', '好', '坏', '黑'], answer: '假', explain: '真金不怕火炼，真心不假。' },
  { cat: 'antonym', tag: '↔️ 反义词', prompt: '“新” 的反义词是？', options: ['旧', '老', '小', '少'], answer: '旧', explain: '新衣服和旧衣服是一对反义词。' },

  // 量词搭配
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 马', options: ['匹', '头', '只', '条'], answer: '匹', explain: '马常用的量词是“匹”：一匹白马！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 牛', options: ['头', '匹', '朵', '把'], answer: '头', explain: '大型动物常常用“头”：一头黄牛！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 雨伞', options: ['把', '本', '座', '双'], answer: '把', explain: '有把手能握住的东西常常用“把”：一把伞！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 小河', options: ['条', '颗', '面', '张'], answer: '条', explain: '细细长长的东西常常用“条”：一条小河！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 红花', options: ['朵', '棵', '只', '片'], answer: '朵', explain: '花儿用“朵”：一朵红花！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 大树', options: ['棵', '颗', '朵', '条'], answer: '棵', explain: '植物用木字旁的“棵”：一棵大树！（小珠子用“颗”）' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 星星', options: ['颗', '棵', '辆', '座'], answer: '颗', explain: '小小圆圆的东西用页字旁的“颗”：一颗星星！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 大桥', options: ['座', '间', '辆', '把'], answer: '座', explain: '高大稳固的建筑常常用“座”：一座大桥！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 鞋子', options: ['双', '条', '支', '台'], answer: '双', explain: '成对出现的物品用“双”：一双鞋子！' },
  { cat: 'measure', tag: '📏 量词搭配', prompt: '一 ( ? ) 汽车', options: ['辆', '艘', '架', '匹'], answer: '辆', explain: '有轮子的车用“辆”，船用“艘”，飞机用“架”！' },

  // 成语填空
  { cat: 'idiom', tag: '📜 成语填空', prompt: '画龙点 ( ? )', options: ['睛', '心', '尾', '脚'], answer: '睛', explain: '画龙点睛：比喻在关键处加上一笔，使内容更生动！' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '守株待 ( ? )', options: ['兔', '鸟', '鱼', '羊'], answer: '兔', explain: '守株待兔：不要指望不劳而获的偶然幸运。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '亡羊补 ( ? )', options: ['牢', '门', '墙', '草'], answer: '牢', explain: '亡羊补牢：发现错误及时改正，还不算晚。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '井底之 ( ? )', options: ['蛙', '鱼', '虫', '蛇'], answer: '蛙', explain: '井底之蛙：比喻见识短浅的人。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '一举两 ( ? )', options: ['得', '全', '美', '空'], answer: '得', explain: '一举两得：做一件事同时得到两样好处！' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '自相矛 ( ? )', options: ['盾', '枪', '剑', '弓'], answer: '盾', explain: '自相矛盾：说话做事前后对不上。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '对牛弹 ( ? )', options: ['琴', '歌', '鼓', '笛'], answer: '琴', explain: '对牛弹琴：对听不懂的人讲道理没有用。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '狐假虎 ( ? )', options: ['威', '皮', '牙', '胆'], answer: '威', explain: '狐假虎威：借着别人的势力来吓唬人。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '水落石 ( ? )', options: ['出', '下', '飞', '沉'], answer: '出', explain: '水落石出：比喻事情的真相全部弄清楚了。' },
  { cat: 'idiom', tag: '📜 成语填空', prompt: '百发百 ( ? )', options: ['中', '好', '赢', '对'], answer: '中', explain: '百发百中：每次都打中，形容本领非常高强！' },

  // 歇后语
  { cat: 'riddle', tag: '😄 歇后语', prompt: '芝麻开花 —— ( ? )', options: ['节节高', '香喷喷', '白茫茫', '圆滚滚'], answer: '节节高', explain: '祝小朋友学习像芝麻开花一样节节高！' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '竹篮打水 —— ( ? )', options: ['一场空', '满满当当', '清凉解渴', '越打越多'], answer: '一场空', explain: '竹篮有缝隙，水全漏光了，形容白忙活一场。' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '小葱拌豆腐 —— ( ? )', options: ['一清二白', '又酸又甜', '五颜六色', '热气腾腾'], answer: '一清二白', explain: '青葱配白豆腐，比喻非常清楚明白、清白。' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '十五个吊桶打水 —— ( ? )', options: ['七上八下', '平平稳稳', '哗啦哗啦', '干干净净'], answer: '七上八下', explain: '形容心里非常紧张、不安。' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '泥菩萨过河 —— ( ? )', options: ['自身难保', '勇往直前', '顺风顺水', '乘风破浪'], answer: '自身难保', explain: '泥做的碰到水就化了，自己都顾不上自己。' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '姜太公钓鱼 —— ( ? )', options: ['愿者上钩', '满载而归', '无功而返', '顺水推舟'], answer: '愿者上钩', explain: '姜太公直钩无饵钓鱼，愿意的鱼儿自己上钩。' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '肉包子打狗 —— ( ? )', options: ['有去无回', '礼尚往来', '喜出望外', '一箭双雕'], answer: '有去无回', explain: '狗狗把肉包子吃掉啦，当然不会还回来！' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '哑巴吃黄连 —— ( ? )', options: ['有苦说不出', '甜甜蜜蜜', '笑口常开', '大声喊叫'], answer: '有苦说不出', explain: '黄连很苦，哑巴又说不出来，形容心里有委屈没法讲。' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '铁杵磨成针 —— ( ? )', options: ['功到自然成', '白费力气', '半途而废', '一蹴而就'], answer: '功到自然成', explain: '只要坚持下功夫，再难的事也能做成！' },
  { cat: 'riddle', tag: '😄 歇后语', prompt: '兔子尾巴 —— ( ? )', options: ['长不了', '甩不停', '软绵绵', '毛茸茸'], answer: '长不了', explain: '兔子尾巴天生短，形容某个情况持续不了多久。' },
]

const category = ref('all')
const q = ref(null)
const answered = ref(false)
const picked = ref('')
const isRight = ref(false)
const solved = ref(0)

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5)

function nextQuestion() {
  const pool = category.value === 'all' ? BANK : BANK.filter((it) => it.cat === category.value)
  const item = pool[Math.floor(Math.random() * pool.length)]
  q.value = { ...item, options: shuffle(item.options) }
  answered.value = false
  picked.value = ''
  isRight.value = false
}

function setCategory(id) {
  category.value = id
  nextQuestion()
}

function speakPrompt() {
  if (!q.value) return
  speak(q.value.prompt.replace(/\(\s*\?\s*\)/g, '什么'), 'zh-CN', 0.9)
}

function optionClass(opt) {
  if (!answered.value) return 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-900'
  if (opt === q.value.answer && isRight.value) return 'bg-emerald-100 border-emerald-400 text-emerald-800'
  if (opt === picked.value && !isRight.value) return 'bg-rose-100 border-rose-400 text-rose-700 animate-shake'
  return 'bg-stone-50 border-stone-200 text-stone-400'
}

function pickOption(opt) {
  if (!q.value || (answered.value && isRight.value)) return
  picked.value = opt
  answered.value = true
  if (opt === q.value.answer) {
    isRight.value = true
    solved.value += 1
    playMagicMergeSound()
    recordStat('chinese', true)
    rewardStars(2, 'chinese', { reason: `语文趣味：${q.value.tag}`, skillTrack: 'language' })
  } else {
    isRight.value = false
    playWrongSound()
    recordStat('chinese', false)
    addWrongQuestion({
      type: '语文趣味',
      subject: 'chinese',
      prompt: q.value.prompt,
      answer: q.value.answer,
      options: q.value.options,
    })
  }
}

onMounted(() => {
  nextQuestion()
})
</script>
