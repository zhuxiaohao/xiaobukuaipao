# 宠物视觉细节、迷你头像胶囊、物种主题色卡与资源兜底 Agent 开发文档

> **基线提交**：`b221cd2ec7cab630134690958dd9a3ddd869687b`（及已合入的多宠物切换胶囊）  
> **配套文档**：与《宠物立绘全套 20 张美术规范文档》配合使用，负责把新立绘与精细交互完美落地到前端组件。  
> **核心目标**：消除宠物切换胶囊中的“小号 Emoji 模糊感”，升级为**真实迷你宠物头像 + 物种专属主题色卡 + 未解锁剪影与进度气泡 + 三级图片容错兜底 + 丰富微动效**，全面适配手机与平板触屏。

---

## 1. 物种主题色卡与资产路由表（`frontend/src/utils/petEngine.js`）

### 1.1 标准化 20 张图片路径与三级兜底链
在 `petEngine.js` 中为每个物种配置标准化资产解析函数 `getPetAssetUrl(speciesId, stage)`：
- **主路径**：`/assets/pets/${speciesId}_stage_${clamp(stage, 1, 5)}.png`
- **二级降级（某高阶图暂未产出时）**：`/assets/pets/${speciesId}_stage_1.png`
- **三级兜底（离线或极端异常时）**：内置轻量内联 SVG 徽章或物种 Emoji，**绝对不出现浏览器默认裂图图标**。

在 `PetStatusCard.vue` 与 `EvolutionGalleryModal.vue` 的 `<img>` 标签上统一挂载 `@error="onPetImgError($event, speciesId)"`：
```js
function onPetImgError(e, speciesId) {
  const img = e.target
  if (!img.dataset.fallbackStage1) {
    img.dataset.fallbackStage1 = '1'
    img.src = `/assets/pets/${speciesId}_stage_1.png`
  } else {
    img.style.display = 'none'
    // 切换显示紧邻的 Emoji 兜底占位
  }
}
```

### 1.2 4 物种专属主题色卡（`PET_SPECIES_THEMES`）
让孩子切换宠物时，整张宠物卡与出战胶囊的氛围色同步切换，强化个性与收集欲：

| 物种 ID | 主题名 | 卡片边框 & 底色渐变 | 出战胶囊高亮色 | 经验条渐变 |
| :--- | :--- | :--- | :--- | :--- |
| `dino` | 薄荷森林 | `border-emerald-200 bg-gradient-to-br from-white via-emerald-50/40 to-teal-50/50` | `bg-emerald-500 text-white border-emerald-500` | `from-emerald-400 to-teal-500` |
| `lion` | 暖阳金辉 | `border-amber-200 bg-gradient-to-br from-white via-amber-50/50 to-orange-50/50` | `bg-amber-500 text-white border-amber-500` | `from-amber-400 to-orange-500` |
| `owl` | 书卷奶茶 | `border-stone-300 bg-gradient-to-br from-white via-amber-50/30 to-stone-100/60` | `bg-amber-800 text-amber-50 border-amber-800` | `from-amber-600 to-stone-700` |
| `unicorn` | 星云幻彩 | `border-fuchsia-200 bg-gradient-to-br from-white via-fuchsia-50/40 to-violet-50/50` | `bg-gradient-to-r from-fuchsia-500 to-violet-500 text-white border-fuchsia-400` | `from-pink-400 via-fuchsia-400 to-violet-500` |

> 注意：Tailwind v4 会静态扫描类名，所有上述主题类必须以**完整字面量字符串**写在 `PET_SPECIES_THEMES` 常量对象中，严禁使用 `border-${color}-200` 动态拼接。

---

## 2. 宠物切换胶囊精细改造（替代模糊 Emoji 胶囊）

针对 `DailyHub.vue` / `PetStatusCard.vue` 顶部的宠物切换条：

1. **用 `ScrollPillBar` 包裹**，手机端横向丝滑滚动，平板端自然居中展开。
2. **迷你真实头像替代系统 Emoji**：
   - 每个胶囊左侧渲染 `<span class="w-7 h-7 rounded-full bg-white/90 border border-black/5 overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">` + `<img :src="getPetAssetUrl(sp.id, sp.currentStage)" class="w-6 h-6 object-contain" />`。
   - **已解锁且出战中**：应用物种专属高亮色 + 右侧半透明徽章 `出战中` + 头像轻微呼吸缩放。
   - **已解锁未出战**：白底 + 物种浅色边框 + 真实彩色迷你头像，点击立即切换出战宠物并播放 `playClickSfx()` + 弹出该宠物的专属打招呼气泡（如“阳光狮报到！今天一起拿星星！”）。
   - **未解锁（如彩虹独角兽）**：
     - 迷你头像应用 `grayscale brightness-90 opacity-65` 剪影效果 + 右上角迷你锁标 🔒。
     - **点击未解锁胶囊时不再静默无反应**：弹出清晰、儿童可读的解锁条件气泡或轻量 Modal（带进度条），例如：`🦄 彩虹独角兽解锁进度：连续打卡 4/7 天 或 累计星星 115/180⭐`。
3. **触控热区**：每枚胶囊强制挂载 `tablet-touch-btn`（`min-h-[44px]`，`px-3 py-1.5`）。

---

## 3. `PetStatusCard.vue` 头像舞台与微动效细节升级

### 3.1 放大宠物展示舞台（从 `64px` 升级至 `84px–96px`）
- 当前 `PetStatusCard.vue:23` 头像容器仅 `w-16 h-16 sm:w-[72px] sm:h-[72px]`，手绘立绘的眼镜、书本、恐龙背棘等细节在平板上偏小看不清。
- 升级为 `w-20 h-20 sm:w-24 sm:h-24 rounded-3xl`，并叠加**小屋背景主题微缩底纹**（如草地微渐变、星空小光点、海底气泡），与已解锁的 `roomTheme` 联动。
- **配饰叠加层**：若孩子在宝库给宠物戴上了配饰（如学士帽/星星皇冠），在头像容器右上角 `absolute -top-1.5 -right-1.5` 渲染精致配饰徽章。

### 3.2 四种互动微动效（`frontend/src/components/pet/petAnimations.css`）
1. **常驻待机呼吸 (`pet-idle-breathe`)**：3.2 秒周期轻微上下浮动 `translateY(0 → -3px)` + `scaleY(1 → 1.02)`，让宠物像活的一样（遵循 `prefers-reduced-motion: reduce` 自动关闭）。
2. **摸头开心跳 (`pet-happy-hop`)**：点击宠物头像触发 0.45 秒 Q 弹跳跃 + 冒出 2–3 颗飘浮小爱心 `💛✨`，同时播该物种专属台词。
3. **喂食咀嚼 (`pet-eat-chomp`)**：喂食按钮点击后触发 0.55 秒左右轻摇 + 弹出食物 Emoji 飞向宠物的抛物线微动效 + `+EXP` 绿色飘字。
4. **物种切换登场 (`pet-switch-pop`)**：切换出战宠物时触发弹性缩放登场动画，配合主题色卡 `transition-colors duration-300` 平滑过渡。

---

## 4. `EvolutionGalleryModal.vue` 进化图鉴弹窗升级

1. **顶部增加 4 物种迷你头像切换 Tab**（支持在图鉴内自由浏览 4 只宠物各自的 1–5 阶成长路线，而不只是当前出战那一只）。
2. **1–5 阶卡片网格**：平板端 `sm:grid-cols-3 lg:grid-cols-5 gap-3`，每张卡片显示：
   - `96×96px` 清晰立绘（未达到的阶段显示 `grayscale opacity-45 blur-[0.5px]` 神秘剪影 + `Lv.X 解锁` 标签，激发孩子升级好奇心）。
   - 阶段称号 + 专属成长故事一句（如“戴上圆眼镜，开始自己读绘本啦！”）。
3. **点击已解锁任意阶段可试看/互动**，点击当前最高阶可触发庆祝礼花预览。

---

## 5. 验收与回归门禁

1. **视觉与图片零裂图检查**：
   - 4 只宠物均在 `PetStatusCard`、切换胶囊、`EvolutionGalleryModal` 中正常渲染，DevTools Network 无未处理的 404 裂图；人为删掉某张高阶图时自动平滑降级到 `*_stage_1.png`。
2. **交互与主题切换检查**：
   - 依次点击切换 4 个胶囊：已解锁物种正确切换背景色卡、经验条颜色与专属台词；未解锁物种点击弹出准确进度提示。
   - 摸头、免费喂食、零食投喂均触发对应微动效且不阻塞连续点击。
3. **平板 4 视口验收**：
   - `768×1024`、`820×1180`、`1024×768`、`1280×800` 下宠物卡与图鉴弹窗零横向溢出，切换胶囊与喂食按钮均 `>= 44px`。

---

## 6. 执行与回填状态（2026-12-25）

- **代码提交**：`3ded147`（`3ded147f6a113ccd787bdb061eb24b050ffb464f`，已推送 `origin/main`）
- **线上部署镜像**：`sha256:8ad7466c07622c9ab85a07f30177912fc636266f752875a25562453e00ee6921`（回滚镜像：`sha256:c1cc2880f413df519d0a4563610e6cbcd0e24540c7f48e9a28dfe6f8bed407b8`）

### 6.1 逐项交付清单

| 任务模块 | 状态 | 实现位置与验证结果 | Commit |
| :--- | :--- | :--- | :--- |
| 资产路由与三级兜底 + 4 物种主题色卡 + 解锁进度计算 | 已完成 | `frontend/src/utils/petEngine.js`：`PET_SPECIES_THEMES`（全量 Tailwind v4 字面量类名）、`getPetAssetUrl`、`getSpeciesTheme`、`getSpeciesUnlockProgress`；20 阶段均绑定 `/assets/pets/<sp>_stage_<1..5>.png` | `3ded147` |
| 4 物种迷你真实头像胶囊 + 未解锁进度提示卡 | 已完成 | `frontend/src/components/pet/PetStatusCard.vue`：`ScrollPillBar` 包裹、真实 `24px` 迷你头像、`出战中` 高亮、`grayscale + 🔒` 剪影、点击未解锁物种（如彩虹独角兽）弹出解锁进度条卡片、强制 `tablet-touch-btn` | `3ded147` |
| 放大头像舞台（`80/96px`）+ 配饰叠加 + 4 种微动效 | 已完成 | `PetStatusCard.vue`、`petAnimations.css`：`pet-idle-breathe`、`pet-happy-hop`、`pet-eat-chomp`、`pet-switch-pop`、`pet-heart-float`、`prefers-reduced-motion: reduce`；并在截图核验中修复鼓励气泡、`🍎` 与 `+EXP` 飘字重叠问题（`petFloatUp` 改用 `translate(0, 0)` 并分离位置） | `3ded147` |
| 进化图鉴弹窗多物种 Tab 与 5 阶网格 | 已完成 | `frontend/src/components/pet/EvolutionGalleryModal.vue`：`ScrollPillBar` 4 物种迷你头像 Tab、`sm:grid-cols-3 lg:grid-cols-5`、`96×96px` 清晰立绘、未解锁神秘剪影与 `Lv.X 解锁`、点击已解锁弹跳（5 阶放礼花） | `3ded147` |
| 进化庆典与成长中心多物种容错兜底 | 已完成 | `EvolutionCelebrationModal.vue`（动态物种名与台词 + 三级 `@error`）、`GrowthCenter.vue`（补齐 `pet.assetUrl` 三级 `@error` 兜底，避免高阶图缺失出现裂图） | `3ded147` |

### 6.2 验证与回归结果

- **单元测试**：`npm run test:gamification` 通过；`npm run test` **40/40 通过**。
- **构建与包体门禁**：`npm run build:all` 通过（PWA `128 entries / 3499.56 KiB`，无 5MB 原图打入）；`npm run check:bundle` 通过（最终主入口 `index-COpAd-td.js raw=218.46 kB / gzip=72.49 kB`）。
- **平板布局回归**：`npm run test:tablet` **24/24 通过**；`npm run test:tablet:v2` **68/68 通过**（4 视口零溢出、零报错）。
- **宠物专项 4 视口 Playwright 验收**（`768×1024`、`820×1180`、`1024×768`、`1280×800`）：全部 `overflow=0.0`、`smallBtns=0`、`modalImgs=9` 零裂图、`lion_stage_5.png` 返回 `404` 并自动触发 `@error` 降级至 `lion_stage_1.png`（`naturalWidth > 0`）、未解锁独角兽进度卡弹出正常、摸头与免费喂食气泡/飘字截图人工复核无重叠。
- **线上验证**：`https://xbkp.21weixiao.com/` 健康检查 `{"ok":true,"revision":5}`，19 张立绘 + 3 张拼图 HTTP `200`，`lion_stage_5.png` HTTP `404`。
- **说明**：`EvolutionCelebrationModal.vue` 进化弹窗动画已做代码级接入并通过构建，未单独构造触发跨阶升级的 E2E 弹窗截图（低风险：与图鉴共用相同 `getStageConfig` / `onImgError`）。
