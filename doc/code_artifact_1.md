# 小步龙（XiaoBuLong）成长进化系统开发规范

## 1. 模块定位与核心设计原则

本规范定义了一套面向低龄儿童学习应用的**伴学宠物成长进化模块**，可直接嵌入现有学习卡片（如首页顶部状态卡）并与做题/打卡系统联动。

### 1.1 核心设计铁律
1. **儿童友好（正向激励，绝不惩罚）**：经验值只增不减；未登录时心情值温和衰减，**最低保底 40**，绝不出现“生病、饿死、掉级”等负面机制。
2. **轻量化动效**：严禁引入重型骨骼动画引擎（如 Spine/Live2D）。全部采用**透明背景静态图（WebP/PNG）+ CSS `@keyframes` 关键帧 + 轻量粒子**实现灵动反馈。
3. **未解锁自动剪影**：无需为未解锁阶段单独准备灰图，前端统一通过 CSS `filter: brightness(0) opacity(0.25)` 自动生成剪影。
4. **平滑扩展**：数据模型预留 `petCode` 与多宠物数组结构，支持未来满级后领养第二颗龙蛋或扩展装扮挂件。

---

## 2. 目录结构建议

```text
src/
├── pet/
│   ├── types.ts                  # 宠物状态、进化阶段、事件日志 TS 类型定义
│   ├── config.ts                 # 5 阶段静态进化配置与食物配置
│   ├── engine.ts                 # 纯函数数值引擎（升级公式、跨级循环、心情衰减）
│   ├── storage.ts                # 本地持久化（localStorage）或 API 适配器
│   ├── petAnimations.css         # 呼吸、跳跃、摇摆、光环旋转 CSS 动效
│   └── components/
│       ├── PetStatusCard.tsx     # 首页成长主卡片（升级现有卡片）
│       ├── EvolutionGalleryModal.tsx    # 5 阶段成长进化图鉴弹窗
│       └── EvolutionCelebrationModal.tsx # 进化庆典全屏/半屏弹窗
```

---

## 3. 数据类型与静态配置

### 3.1 TypeScript 类型定义 (`src/pet/types.ts`)

```typescript
export type PetStageId = 1 | 2 | 3 | 4 | 5;

export type FoodItemCode = 'math_fruit' | 'chinese_leaf' | 'english_candy' | 'daily_free';

export interface PetStageConfig {
  stage: PetStageId;
  title: string;          // 阶段名称，如 "破壳龙宝"
  periodLabel: string;    // 阶段标签，如 "破壳萌芽期"
  minLevel: number;
  maxLevel: number;
  tagline: string;        // 四字短评，如 "初生萌动"
  description: string;    // 阶段描述
  quote: string;          // 默认鼓励语
  assetUrl: string;       // 透明底主形象图路径
}

export interface PetState {
  petCode: string;              // 默认 'xiaobulong'
  nickname: string;             // 默认 '小步龙'
  level: number;                // 当前等级，起始 1
  currentExp: number;           // 当前等级已积累经验
  totalExp: number;             // 历史累计总经验
  stage: PetStageId;            // 当前进化阶段 1~5
  mood: number;                 // 心情值 40~100
  lastFedDate: string | null;   // YYYY-MM-DD，用于判断今日免费喂食
  lastPettedDate: string | null;// YYYY-MM-DD，用于判断今日摸头加心情
  lastInteractAt: string;       // ISO 时间戳，用于计算心情惰性衰减
  unlockedStages: PetStageId[]; // 已解锁图鉴，如 [1, 2]
  inventory: Record<Exclude<FoodItemCode, 'daily_free'>, number>; // 食物背包
}

export interface RewardResult {
  expGained: number;            // 实际获得经验（含心情加成）
  moodBonusApplied: boolean;    // 是否触发了心情 >= 80 的 1.2x 加成
  didLevelUp: boolean;
  fromLevel: number;
  toLevel: number;
  didEvolve: boolean;
  fromStage: PetStageId;
  toStage: PetStageId;
  nextState: PetState;
}
```

### 3.2 五阶段进化配置 (`src/pet/config.ts`)

```typescript
import { PetStageConfig } from './types';

export const PET_STAGE_CONFIGS: PetStageConfig[] = [
  {
    stage: 1,
    title: '破壳龙宝',
    periodLabel: '破壳萌芽期',
    minLevel: 1,
    maxLevel: 5,
    tagline: '初生萌动',
    description: '破壳而出，对世界充满好奇',
    quote: '龙宝出生啦！继续学习帮它长大',
    assetUrl: '/assets/pets/dino_stage_1.webp',
  },
  {
    stage: 2,
    title: '学步幼龙',
    periodLabel: '学步探索期',
    minLevel: 6,
    maxLevel: 15,
    tagline: '步步为营',
    description: '迈出第一步，开始学习新知识',
    quote: '迈出第一步，每天进步一点点！',
    assetUrl: '/assets/pets/dino_stage_2.webp',
  },
  {
    stage: 3,
    title: '探索少年龙',
    periodLabel: '活力少年期',
    minLevel: 16,
    maxLevel: 30,
    tagline: '智慧初显',
    description: '求知若渴，探索广阔天地',
    quote: '拿上放大镜，一起去解开难题吧！',
    assetUrl: '/assets/pets/dino_stage_3.webp',
  },
  {
    stage: 4,
    title: '博学青年龙',
    periodLabel: '博学进阶期',
    minLevel: 31,
    maxLevel: 50,
    tagline: '博学笃行',
    description: '才思敏捷，成为学习小能手',
    quote: '戴上小眼镜，今天也要认真学习哦！',
    assetUrl: '/assets/pets/dino_stage_4.webp',
  },
  {
    stage: 5,
    title: '星光守护神龙',
    periodLabel: '终极守护期',
    minLevel: 51,
    maxLevel: 999,
    tagline: '终极形态',
    description: '智慧守护，见证知识奇迹',
    quote: '太厉害啦！我会一直守护你的成长！',
    assetUrl: '/assets/pets/dino_stage_5.webp',
  },
];

export const PET_TOUCH_QUOTES = [
  '今天做题太棒啦！',
  '摸摸头，充满能量啦！',
  '我们一起冲刺 100 分吧！',
  '你是我最喜欢的学习伙伴！',
];
```

---

## 4. 核心数值引擎 (`src/pet/engine.ts`)

所有数值计算必须封装为**无副作用纯函数**，确保前后端（若后续上后端）逻辑完全一致。

### 4.1 升级所需经验公式
采用分段线性递增，确保前 5 级（破壳期）在 1~2 周内即可完成首次进化：

$$
\text{needExp}(lv) = \begin{cases} 50 + (lv - 1) \times 20, & 1 \le lv \le 5 \\ 150 + (lv - 6) \times 15, & 6 \le lv \le 30 \\ 550 + (lv - 31) \times 25, & lv \ge 31 \end{cases}
$$

### 4.2 核心纯函数代码参考

```typescript
import { PET_STAGE_CONFIGS } from './config';
import { PetStageId, PetState, RewardResult } from './types';

export function getNextLevelExp(level: number): number {
  if (level <= 5) return 50 + (level - 1) * 20;
  if (level <= 30) return 150 + (level - 6) * 15;
  return 550 + (level - 31) * 25;
}

export function getStageByLevel(level: number): PetStageId {
  const found = PET_STAGE_CONFIGS.find(
    (s) => level >= s.minLevel && level <= s.maxLevel
  );
  return found ? found.stage : 5;
}

/** 惰性计算心情衰减：超过 24 小时未互动，每天 -10，最低保底 40 */
export function calculateMoodDecay(state: PetState, now = new Date()): number {
  const last = new Date(state.lastInteractAt).getTime();
  const diffDays = Math.floor((now.getTime() - last) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return state.mood;
  return Math.max(40, state.mood - diffDays * 10);
}

/** 发放经验并处理跨级升级与阶段进化 */
export function applyExpGain(
  state: PetState,
  rawExp: number,
  moodDelta = 0
): RewardResult {
  const moodBonusApplied = state.mood >= 80;
  const expGained = moodBonusApplied ? Math.round(rawExp * 1.2) : rawExp;

  let level = state.level;
  let currentExp = state.currentExp + expGained;
  const totalExp = state.totalExp + expGained;
  const fromLevel = state.level;
  const fromStage = state.stage;

  // 循环处理可能的一次性跨多级情况
  while (currentExp >= getNextLevelExp(level)) {
    currentExp -= getNextLevelExp(level);
    level += 1;
  }

  const toStage = getStageByLevel(level);
  const unlockedStages = Array.from(
    new Set([...state.unlockedStages, toStage])
  ).sort() as PetStageId[];

  const nextState: PetState = {
    ...state,
    level,
    currentExp,
    totalExp,
    stage: toStage,
    mood: Math.min(100, Math.max(40, state.mood + moodDelta)),
    lastInteractAt: new Date().toISOString(),
    unlockedStages,
  };

  return {
    expGained,
    moodBonusApplied,
    didLevelUp: level > fromLevel,
    fromLevel,
    toLevel: level,
    didEvolve: toStage > fromStage,
    fromStage,
    toStage,
    nextState,
  };
}
```

---

## 5. 前端 UI 组件与交互规范

### 5.1 首页成长主卡片 (`PetStatusCard`)
在保留原有清新绿白卡片风格的基础上，增加以下交互细节：
* **左侧头像区**：
  * 渲染当前 `stage` 对应的透明底小步龙，默认挂载 `.pet-idle-float` 呼吸动画。
  * **点击摸摸头**：触发 `.pet-wiggle` 摇摆动画，头像上方弹出随机鼓励气泡（2 秒后淡出）；若当日首次摸头，心情 `+5`。
* **中间信息区**：
  * 标题：`小步龙 · {stageConfig.title}`。
  * 经验条：平滑过渡（`transition: width 0.6s ease-out`），下方文案显示 `还差 {needExp - currentExp} 经验升级`。
  * 底部状态栏：`{动态提示语} · 心情 {mood}`（若心情 $\ge 80$，显示绿色小标签 `经验×1.2`）。
* **右侧操作区**：
  * 顶部：`Lv.{level}` + 可点击的「图鉴」小徽章按钮（打开 `EvolutionGalleryModal`）。
  * 底部：「喂食」按钮：
    * 若背包有答题掉落的食物（如 `math_fruit > 0`），显示 `喂小果 (x3)`，点击消耗 1 个食物，`EXP +20`，`心情 +15`，触发跳跃动画并飘字 `+20 EXP`。
    * 若背包为空但今日未免费喂食，显示 `每日喂食`，点击 `EXP +15`，`心情 +10`。
    * 均不可用时置灰显示 `今日已喂`。

### 5.2 进化图鉴弹窗 (`EvolutionGalleryModal`)
* 横向（平板横屏）或 2 列网格（竖屏）展示 5 个进化阶段卡片。
* **已解锁阶段**（`unlockedStages.includes(stage)`）：
  * 显示彩色高清形象、阶段名称、四字短评与描述；当前所处阶段加亮绿色边框与“当前形态”角标。
* **未解锁阶段**：
  * 形象叠加 `filter: brightness(0) opacity(0.25)` 剪影效果。
  * 标题隐藏或显示为 `???`，底部标注解锁条件 `Lv.{minLevel} 解锁`。

### 5.3 进化庆典弹窗 (`EvolutionCelebrationModal`)
当任意操作返回的 `RewardResult.didEvolve === true` 时立即触发：
1. **视觉**：半透明深色遮罩 + 居中旋转金色光环 + 新阶段小步龙放大弹入（`scale(0.5) -> scale(1.1) -> scale(1)`）。
2. **礼花**：触发轻量粒子特效（可用 `canvas-confetti` 或纯 CSS 彩色纸屑）。
3. **语音播报**：调用 `window.speechSynthesis`（`lang: 'zh-CN'`）播报：`"太棒啦！你的小步龙进化成【{newStageTitle}】啦！"`（无语音支持时静默跳过）。
4. **按钮**：超大圆角按钮「开心收下！」，点击关闭弹窗。

### 5.4 核心 CSS 动效 (`src/pet/petAnimations.css`)

```css
/* 待机呼吸浮动 */
@keyframes petFloat {
  0%, 100% { transform: translateY(0) scaleY(1); }
  50% { transform: translateY(-4px) scaleY(1.03); }
}
.pet-idle-float {
  animation: petFloat 2.6s ease-in-out infinite;
}

/* 喂食开心跳跃 */
@keyframes petBounce {
  0%, 100% { transform: translateY(0) scale(1); }
  35% { transform: translateY(-14px) scale(1.08); }
  65% { transform: translateY(-2px) scale(0.96); }
}
.pet-bounce {
  animation: petBounce 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);
}

/* 摸头摇摆 */
@keyframes petWiggle {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(-7deg); }
  75% { transform: rotate(7deg); }
}
.pet-wiggle {
  animation: petWiggle 0.4s ease-in-out;
}
```

---

## 6. 与做题系统的业务对接（Hooks）

在现有学习网站/做题系统完成交卷时，只需调用统一入口函数 `rewardFromQuiz`：

```typescript
// 示例：数学试卷交卷后调用
const expReward = Math.max(10, Math.round(score * 0.4)); // 100分得40经验，保底10经验
const result = applyExpGain(currentPetState, expReward, 10);

// 掉落 1 个数学小果放入背包
result.nextState.inventory.math_fruit += 1;
savePetState(result.nextState);

if (result.didEvolve) {
  openEvolutionCelebrationModal(result.toStage);
} else if (result.didLevelUp) {
  showToast(`小步龙升到 Lv.${result.toLevel} 啦！`);
}
```

---

## 7. 存储与后端扩展约定

* **纯前端 MVP 模式**：使用 `localStorage` 存储，Key 统一为 `xiaobulong_pet_state_v1`。
* **后端接入模式（可选）**：若需跨设备同步，将 `storage.ts` 替换为 REST API 调用：
  * `GET /api/pet/status`：拉取并执行服务端心情衰减。
  * `POST /api/pet/reward`：答题结算发放经验与食物。
  * `POST /api/pet/feed`：消耗食物喂养。

---

## 8. 交付验收清单（Acceptance Checklist）

开发 Agent 完成编码后，必须逐项自检：
- [ ] **升级与跨级准确**：测试一次性给予 200 经验，能正确从 Lv.1 连升多级并准确触发 `didEvolve = true`。
- [ ] **心情保底机制**：模拟 10 天未登录，心情值最低停留在 `40`，不会变为负数或 0。
- [ ] **图鉴剪影正确**：Lv.2 时打开图鉴，仅 Stage 1 为彩色，Stage 2~5 均为清晰剪影并显示对应解锁等级。
- [ ] **进化弹窗闭环**：升至 Lv.6 时自动弹出进化庆典，关闭后首页卡片头像与称号已同步更新为「学步幼龙」。
- [ ] **平板触控友好**：头像点击、喂食按钮、图鉴按钮热区均 $\ge 44\text{px}$，无文字选中闪烁。