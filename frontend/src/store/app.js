// =========================================================================
// store/app.js —— 兼容门面层（Facade Barrel）
// 对外保持 100% 原导出签名不变，全项目 25 个调用方无需任何改动。
// 依赖顺序（严格 DAG 无环）：
//   state.js -> sync.js -> ledger.js -> gamification.js -> learning.js / auth.js / parent.js
// =========================================================================
export {
  localDateStr,
  todayStr,
  createEmptyProfile,
  ensureDailyExtra,
  store,
  activeTerm,
  termOptions,
  activeTermMeta,
  activeCapabilities,
  gradeLabel,
  isCloudMode,
  curriculum,
  getActiveCurriculum,
  ensureTermLoaded,
} from './state.js'

export {
  saveProfile,
  syncNow,
  loadRemoteCurriculum,
  checkContentSync,
  refreshPacks,
  checkDayRollover,
  installCrossTabStorageSync,
} from './sync.js'

export {
  rewardStars,
  redeemStarItem,
  approveRedeem,
  rejectRedeem,
} from './ledger.js'

export {
  streakDays,
  petState,
  dailyQuests,
  allDailyQuestsDone,
  allDailyQuestsBonusClaimed,
  rewardPetFromActivity,
  clearPetEvolutionCelebration,
  switchPetSpecies,
  buyPetFood,
  buyOrEquipRoomTheme,
  buyOrEquipAccessory,
  checkPetSpeciesUnlocks,
  petTouchHead,
  addPetExp,
  checkBadges,
  noteMonsterDefeated,
  applyReviewResult,
  recordDailyPractice,
  claimQuest,
  claimAllQuestsBonus,
  feedPet,
  getFamilyLeaderboard,
} from './gamification.js'

export {
  recordStat,
  recordChallengeResult,
  completeExploreItem,
  toggleExploreFavorite,
  recordMathPaperResult,
  addWrongQuestion,
  toggleVocabBookmark,
  toggleVocabKnown,
  recordVocabReview,
  completeEnglishReading,
  completeChineseReading,
  saveWritingWork,
  deleteWritingWork,
  noteMathSprintScore,
  noteFocusComplete,
} from './learning.js'

export {
  submitAuth,
  guestLogin,
  switchChildProfile,
  addChildProfile,
  completeOnboarding,
  handleLogout,
  initStore,
} from './auth.js'

export {
  saveParentSettings,
  archiveMasteredWrongQuestions,
  parentAdjustStars,
  addCustomDictation,
  addCustomEnglish,
  saveServerSettings,
  restoreProfile,
  backupProfileJson,
} from './parent.js'
