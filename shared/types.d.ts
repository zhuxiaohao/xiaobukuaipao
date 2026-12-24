/**
 * @fileoverview 小步成长乐园跨端共享数据契约（JSDoc + TypeScript 类型定义）
 */

export interface PetState {
  name?: string
  xp: number
  level: number
  hunger?: number
  mood?: number
  lastFedAt?: string
  lastPetAt?: string
}

export interface WrongQuestion {
  id: string
  subject: 'math' | 'chinese' | 'english' | string
  type?: string
  q: string
  a: string
  choices?: string[]
  createdAt?: string
  review?: {
    stage: number
    interval: number
    dueDate: string
    mastered?: boolean
  }
}

export interface StarLedgerEntry {
  id: string
  delta: number
  reason: string
  at: string
  key?: string
}

export interface MasteryEntry {
  right: number
  wrong: number
  streak: number
  lastAt: string
  score: number
}

export interface Profile {
  nickname: string
  gradeTerm: string
  stars: number
  eyeLimitMin: number
  stats: Record<string, { right: number; wrong: number }>
  dailyLog: Record<string, { stars?: number; practiced?: boolean; correct?: number; total?: number; focusMin?: number }>
  wrongQuestions: WrongQuestion[]
  starLedger?: StarLedgerEntry[]
  pet?: PetState
  badges?: string[]
  masteryMap?: Record<string, MasteryEntry>
  redeemHistory?: Array<{ id: string; name: string; cost: number; status: string; at: string }>
  customCurriculum?: Record<string, Partial<TermData>>
}

export interface TermData {
  id?: string
  grade?: number
  semester?: number
  label?: string
  shortLabel?: string
  chineseUnits: Array<{ id: string; title: string; lessons: Array<{ title: string; chars: string[]; words?: string[] }> }>
  englishUnits: Array<{ id: string; title: string; words: Array<{ word: string; cn: string; emoji?: string }> }>
  poems: Array<{ title: string; author: string; lines: Array<Array<[string, string]>>; fullText?: string }>
  phonics: Array<{ word: string; cn: string; emoji?: string; letters?: string[] }>
  pinyin?: Array<any>
  dictation?: string[]
  hanzi?: string[]
  english?: Array<{ word: string; cn: string; emoji?: string }>
}

export interface CurriculumPayload {
  format?: string
  version?: number
  revision: number
  updatedAt: string
  order?: string[]
  terms: Record<string, TermData>
}

export interface ContentPack {
  id: string
  kind: 'daily' | 'weekly' | string
  termId: string
  date: string
  title: string
  subtitle?: string
  status: 'draft' | 'published' | 'rejected'
  items?: Array<Record<string, any>>
  questions?: Array<Record<string, any>>
}
