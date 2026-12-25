// =========================================================================
// 英语单词图卡库聚合入口（由 4 个分片组成，Vite 打包为独立 english-vocab-bank chunk）
// =========================================================================
import { PACK_CORE_LIFE } from './packCoreLife.js'
import { PACK_SCHOOL_HOME } from './packSchoolHome.js'
import { PACK_ACTIONS_DESC } from './packActionsDesc.js'
import { PACK_TIME_WORLD } from './packTimeWorld.js'

export const ENGLISH_VOCAB_BANK = [
  ...PACK_CORE_LIFE,
  ...PACK_SCHOOL_HOME,
  ...PACK_ACTIONS_DESC,
  ...PACK_TIME_WORLD,
]
