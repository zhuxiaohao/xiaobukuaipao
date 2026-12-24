#!/usr/bin/env node
// =========================================================================
// T1-02｜语文听写双字词语补全脚本
// 读取 backend/data/curriculum.json，为每一课生成仅由已学生字组成的双字词 `words: string[]`
// （优先使用 scripts/.cache/xinhua/ci.json；无缓存时使用内置小学常用双字词表）
// 用法：node scripts/enrich_dictation_words.mjs [--dry-run]
// =========================================================================
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const CURRICULUM_PATH = path.join(ROOT, 'backend', 'data', 'curriculum.json')
const CI_CACHE = path.join(ROOT, 'scripts', '.cache', 'xinhua', 'ci.json')
const DRY_RUN = process.argv.includes('--dry-run')

const BUILTIN_WORDS = [
  // 一上/一下/二上/二下高频双字词
  '天地', '日光', '月儿', '山水', '水田', '火苗', '耳目', '手足', '人口', '大门',
  '开口', '白云', '火山', '虫子', '上山', '下山', '大小', '多少', '黄牛', '小猫',
  '苹果', '桃子', '开心', '太阳', '小鸟', '冬天', '雪花', '春风', '下雨', '秋天',
  '树叶', '竹子', '月亮', '同学', '明天', '今天', '我们', '你们', '他们', '朋友',
  '快乐', '阳光', '青草', '花朵', '红花', '绿叶', '西瓜', '书本', '老师', '学校',
  '上学', '放学', '东西', '南北', '左右', '上下', '前后', '里面', '外面', '中间',
  '冬天', '春天', '夏天', '秋天', '冬雪', '春雨', '秋风', '大风', '大雨', '小河',
  '河水', '大海', '蓝天', '大地', '白云', '乌云', '红日', '青蛙', '蝴蝶', '蜜蜂',
  '兔子', '公鸡', '小鸡', '小鸭', '山羊', '小牛', '小马', '小狗', '大象', '熊猫',
  '吃饭', '喝水', '睡觉', '起床', '洗手', '刷牙', '唱歌', '跳舞', '画画', '写字',
  '读书', '看书', '听歌', '说话', '笑脸', '眼泪', '眉毛', '鼻子', '嘴巴', '耳朵',
  '双手', '双脚', '身体', '心脏', '头脑', '声音', '光亮', '黑夜', '白天', '早晨',
  '中午', '晚上', '昨天', '明年', '今年', '去年', '时间', '分钟', '小时', '星期',
  '生日', '新年', '春节', '节日', '快乐', '健康', '平安', '安全', '认真', '努力',
  '进步', '加油', '帮忙', '谢谢', '请问', '欢迎', '再见', '回家', '家人', '爸爸',
  '妈妈', '爷爷', '奶奶', '哥哥', '姐姐', '弟弟', '妹妹', '孩子', '宝宝', '名字',
  '北京', '中国', '国旗', '五星', '爱国', '家乡', '城市', '农村', '公园', '花园',
  '操场', '教室', '黑板', '课桌', '椅子', '铅笔', '橡皮', '尺子', '书包', '作业',
  '故事', '儿歌', '古诗', '诗歌', '童话', '笑话', '新闻', '电影', '音乐', '美术',
  '体育', '运动', '足球', '篮球', '跳绳', '跑步', '游泳', '爬山', '游戏', '玩具',
  '汽车', '火车', '飞机', '轮船', '骑车', '马路', '红灯', '绿灯', '斑马', '桥梁',
  '大桥', '高楼', '房子', '房间', '窗户', '大门', '桌子', '椅子', '沙发', '床头',
  '星星', '宇宙', '地球', '彩虹', '闪电', '打雷', '刮风', '下雪', '晴天', '阴天',
  '春天', '柳树', '桃花', '杏花', '荷花', '桂花', '菊花', '梅花', '森林', '草原',
  '沙漠', '高山', '长江', '黄河', '湖水', '瀑布', '小溪', '泉水', '石头', '沙子',
  '泥土', '种子', '发芽', '成长', '开花', '结果', '丰收', '农民', '医生', '工人',
  '司机', '警察', '消防', '老师', '学生', '科学', '发明', '创造', '梦想', '希望',
  '尾巴', '翅膀', '羽毛', '爪子', '牙齿', '胡须', '贝壳', '珊瑚', '珍珠', '宝石',
  '金子', '银子', '铜钱', '铁锤', '木头', '竹林', '纸张', '布料', '衣服', '裤子',
  '裙子', '帽子', '鞋子', '袜子', '手套', '围巾', '书桌', '电话', '电脑', '电视',
  '空调', '冰箱', '台灯', '钟表', '闹钟', '雨伞', '雨衣', '水杯', '碗筷', '勺子',
]

function loadWordPool() {
  const set = new Set(BUILTIN_WORDS)
  if (existsSync(CI_CACHE)) {
    try {
      const raw = JSON.parse(readFileSync(CI_CACHE, 'utf8'))
      for (const item of raw) {
        const w = String(item?.ci || '').trim()
        if (/^[\u4e00-\u9fa5]{2}$/.test(w)) set.add(w)
      }
      console.log(`[cache] 已加载 ci.json，词池共 ${set.size} 个双字词`)
    } catch {}
  }
  return [...set]
}

function main() {
  const data = JSON.parse(readFileSync(CURRICULUM_PATH, 'utf8'))
  const wordPool = loadWordPool()
  let totalAdded = 0

  for (const [termId, term] of Object.entries(data.terms || {})) {
    const learned = new Set()
    let termWords = 0
    for (const unit of term.chineseUnits || []) {
      for (const lesson of unit.lessons || []) {
        const lessonChars = new Set(lesson.chars || [])
        for (const ch of lessonChars) learned.add(ch)
        const matched = wordPool
          .filter((w) => {
            const [a, b] = [...w]
            return learned.has(a) && learned.has(b) && (lessonChars.has(a) || lessonChars.has(b))
          })
          .slice(0, 6)
        if (matched.length) {
          lesson.words = [...new Set([...(lesson.words || []), ...matched])]
          termWords += lesson.words.length
          totalAdded += lesson.words.length
        }
      }
    }
    console.log(`[${termId}] 已匹配双字词 ${termWords} 个`)
  }

  if (!DRY_RUN) {
    writeFileSync(CURRICULUM_PATH, JSON.stringify(data, null, 2), 'utf8')
    console.log(`[ok] 已更新 ${CURRICULUM_PATH}（共 ${totalAdded} 条课程词条）`)
  } else {
    console.log(`[dry-run] 共匹配 ${totalAdded} 条课程词条，未写入磁盘`)
  }
}

main()
