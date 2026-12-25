# 宠物立绘全套 20 张（4 物种×5 阶）美术规范、Prompt 清单与压缩流水线 Agent 开发文档

> **基线提交**：`b221cd2ec7cab630134690958dd9a3ddd869687b`  
> **目标目录**：`frontend/public/assets/pets/`  
> **核心目标**：彻底修复旧版 `dino_stage_1.png` 像“小鸡”的问题，并为 **小步龙 (`dino`)、阳光狮 (`lion`)、墨水猫头鹰 (`owl`)、彩虹独角兽 (`unicorn`)** 4 大宠物建立统一画风的 **1–5 阶（共 20 张）透明底 PNG 立绘**与自动化裁剪压缩流水线。

---

## 1. 统一画风与文件命名规范

### 1.1 视觉一致性基线（锚定现有 `dino_stage_2.png`）
- **画风**：暖色儿童绘本手绘贴纸风（Warm hand-drawn children's picture-book illustration sticker style）
- **描边**：柔和深棕色手绘勾线（`#5A3E2B` 附近，禁止纯黑生硬矢量描边）
- **着色**：柔和粉彩水彩渐变 + 桃粉色圆润腮红 + 明亮深棕高光大眼
- **画布与输出规范**：
  - 分辨率：`512×512px`（1:1 正方形），角色居中且四周留白 `8%–12%`（避免在圆角容器或动效缩放时被裁切）。
  - 格式：**透明背景 PNG**（Alpha 通道干净，无白边/棋盘格杂点），经 `pngquant` / `sharp` 压缩后单图 `<= 80KB`。
  - 命名规范（严格小写）：`<species>_stage_<1..5>.png`
    - `dino_stage_1.png` ~ `dino_stage_5.png`
    - `lion_stage_1.png` ~ `lion_stage_5.png`
    - `owl_stage_1.png` ~ `owl_stage_5.png`
    - `unicorn_stage_1.png` ~ `unicorn_stage_5.png`
  - 可选图鉴合图：`evolution_chart_<species>.jpg`（由脚本将 1–5 阶横向拼接为 `1200×320px` 概览图）。

### 1.2 全局通用前缀与负面约束（所有 Prompt 必须复用）
- **Style Prefix**：
  `Warm hand-drawn children's picture-book illustration sticker style, clean soft dark-brown ink outlines, gentle pastel watercolor shading, adorable chibi proportions, rosy peach cheeks, big sparkling dark-brown eyes, centered full character, transparent background, no text, no watermark.`
- **防跑偏铁律**：
  - `dino` 系列**严禁出现尖鸟嘴（no bird beak, rounded dinosaur snout with two tiny nostrils）**，必须具备标志性的**绿色圆润背棘**与**短小恐龙爪**。
  - `lion` 系列必须保留**太阳花状暖橙鬃毛**与**圆耳+尾尖毛球**。
  - `owl` 系列必须保留**耳羽簇 + 标志性圆眼镜/书卷道具**。
  - `unicorn` 系列必须保留**螺旋金色独角 + 马卡龙彩虹鬃毛与尾羽**。

---

## 2. 4 物种 × 5 阶进化成长道具设计表

| 物种 | 1 阶（启蒙幼体） | 2 阶（好奇萌芽） | 3 阶（勤学少年） | 4 阶（进阶勇者） | 5 阶（荣耀满阶） |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **小步龙 (`dino`)** | 破壳小恐龙（头顶小碎蛋壳、绿背棘、圆恐龙鼻孔） | 戴半顶蛋壳帽、手拿画本（保留现有 `dino_stage_2.png`） | 背小绿书包、戴探险小围巾、手拿放大镜 | 戴飞行护目镜、展开小恐龙翼、星星徽章 | 荣耀星辰恐龙王：披星光小披风、戴金色迷你王冠、脚踏星云 |
| **阳光狮 (`lion`)** | 坐姿奶萌小狮、怀抱发光小金星 | 站姿活力幼狮、戴太阳花领结、背小铅笔袋 | 探险阳光狮：戴探险小草帽、手拿指南针 | 星辰守护狮：披暖橙斗篷、鬃毛带微光星点 | 荣耀黄金狮王：戴精致太阳金冠、披星河披风、手捧大星杖 |
| **墨水猫头鹰 (`owl`)** | 胖乎乎小猫头鹰、戴圆金眼镜、捧迷你绘本 | 羽翼渐丰、脖子系红色小领结、拿羽毛笔 | 博学小书生：戴小圆贝雷帽、怀抱一摞彩色课本 | 星空吟诗枭：披深蓝星图小披风、手提小星灯 | 图书馆大贤者：戴博士学士帽、悬浮魔法星图与羽毛笔 |
| **彩虹独角兽 (`unicorn`)** | 坐姿奶白独角兽宝宝、短彩虹鬃毛、小绒翅 | 欢快小跑、戴花环、彩虹尾巴微微发光 | 云朵独角兽：展开柔和羽翼、佩戴星星胸针 | 极光飞马：双翼绽放柔和彩虹羽光、佩戴星月颈环 | 银河守护神兽：头戴星光桂冠、流光彩虹长鬃、身畔环绕迷你星环 |

---

## 3. 20 张立绘可直接调用的完整 Prompt 清单

> 建议：同物种的 2–5 阶生成时，优先将该物种已定稿的 **1 阶图**作为风格与角色参考图（`image_references`），可大幅提升跨阶脸型与配色一致性。

### 3.1 小步龙 (`dino`)
1. **`dino_stage_1.png`**（替换旧版“小鸡图”）：
   `[Style Prefix] A chubby baby dinosaur hatching out of a cracked cream-white spotted dinosaur eggshell. Unmistakably a baby dinosaur (NOT a chick, NO bird beak): rounded dinosaur snout with two tiny nostrils and happy open smile, butter-yellow body with soft mint-green belly and small rounded leafy-green dorsal spikes along its head and neck, tiny dinosaur claws gripping the eggshell rim.`
2. **`dino_stage_2.png`**：沿用仓库现有 `dino_stage_2.png`（确认与 1 阶画风、色温一致）。
3. **`dino_stage_3.png`**：
   `[Style Prefix] Same cute chubby butter-yellow baby dinosaur with leafy-green dorsal spikes from stage 2, slightly taller, wearing a cozy mint scarf and a mini explorer backpack, happily holding a wooden magnifying glass, cheerful curious pose.`
4. **`dino_stage_4.png`**：
   `[Style Prefix] Same cute butter-yellow dinosaur with leafy-green dorsal spikes, grown into a brave young explorer dinosaur wearing retro aviator goggles on its forehead, small cute leafy-green wings on its back, and a golden star badge on its chest, confident heroic pose.`
5. **`dino_stage_5.png`**：
   `[Style Prefix] Same cute butter-yellow dinosaur evolved into the Starlight Dino King, wearing a tiny gleaming golden crown and a flowing starry teal cape, cute glowing star emblems floating gently around its leafy-green wings and tail, proud joyful expression.`

### 3.2 阳光狮 (`lion`)
6. **`lion_stage_1.png`**：
   `[Style Prefix] An adorable chubby baby lion cub sitting happily, fluffy warm-orange scalloped sun-like mane, creamy golden fur, tiny cute nose and cheerful smile, curled tufted tail, holding a tiny glowing golden star.`
7. **`lion_stage_2.png`**：
   `[Style Prefix] Same cute baby lion cub standing playfully, wearing a cheerful sunflower bowtie and carrying a tiny pencil pouch slung across its shoulder, energetic happy wave.`
8. **`lion_stage_3.png`**：
   `[Style Prefix] Same cute young Sunshine Lion wearing a cute explorer straw hat and holding a golden pocket compass, fluffy warm-orange mane, adventurous smiling pose.`
9. **`lion_stage_4.png`**：
   `[Style Prefix] Same cute Sunshine Lion wearing a flowing warm-amber hero cape with tiny embroidered stars, fuller fluffy sun-shaped mane softly sparkling with warm light, brave friendly pose.`
10. **`lion_stage_5.png`**：
    `[Style Prefix] Same cute Sunshine Lion evolved into the Radiant Golden Lion King, wearing an ornate mini sun-gold crown and a starry royal orange cape, holding a cute golden star wand, glowing warm aura, joyful majestic chibi pose.`

### 3.3 墨水猫头鹰 (`owl`)
11. **`owl_stage_1.png`**：
    `[Style Prefix] An adorable chubby little scholarly owl sitting happily, soft cocoa-brown and warm cream feathers, oversized round golden spectacles, tiny feathered ear tufts, holding a tiny open storybook under one wing.`
12. **`owl_stage_2.png`**：
    `[Style Prefix] Same cute scholarly little owl with round golden glasses, wearing a neat crimson bowtie and holding a tiny white feather quill pen, curious bright eyes.`
13. **`owl_stage_3.png`**：
    `[Style Prefix] Same cute scholarly owl with round golden glasses, wearing a cozy navy beret hat and hugging a neat stack of colorful little schoolbooks, cheerful proud smile.`
14. **`owl_stage_4.png`**：
    `[Style Prefix] Same cute scholarly owl with round golden glasses, wearing a midnight-blue starry scholar cape and holding a tiny glowing star lantern, wings slightly spread.`
15. **`owl_stage_5.png`**：
    `[Style Prefix] Same cute scholarly owl evolved into the Grand Library Sage, wearing a cute graduation mortarboard cap with a golden tassel and starry scholar robe, an open glowing star-map book floating beside a golden quill, wise warm smile.`

### 3.4 彩虹独角兽 (`unicorn`)
16. **`unicorn_stage_1.png`**：
    `[Style Prefix] An adorable chubby baby unicorn sitting playfully, milky-white coat, pastel rainbow-striped fluffy mane and tail (peach, butter yellow, mint, sky blue, lavender), small pearly golden spiral horn, tiny pastel wings.`
17. **`unicorn_stage_2.png`**：
    `[Style Prefix] Same cute baby unicorn trotting happily, wearing a delicate pastel flower crown around its golden spiral horn, rainbow mane bouncing playfully.`
18. **`unicorn_stage_3.png`**：
    `[Style Prefix] Same cute young Cloud Unicorn with fuller pastel wings, wearing a sparkling star brooch on a sky-blue ribbon around its neck, standing lightly on a tiny fluffy cream cloud.`
19. **`unicorn_stage_4.png`**：
    `[Style Prefix] Same cute Aurora Pegasus Unicorn with graceful pastel-feathered wings tipped with soft rainbow glow, wearing a delicate crescent-moon and star collar, joyful prancing pose.`
20. **`unicorn_stage_5.png`**：
    `[Style Prefix] Same cute Rainbow Unicorn evolved into the Galaxy Guardian Unicorn, wearing a delicate pearly star diadem around its shimmering golden horn, flowing pastel rainbow mane and tail dotted with tiny stars, luminous pastel wings and a soft halo of mini stars.`

---

## 4. 自动化图片后处理与验收脚本（`scripts/process-pet-assets.mjs`）

在仓库 `scripts/` 新增图片批处理脚本（或用 Python Pillow，零额外云依赖）：
1. **自动裁切与统一居中**：检测 Alpha 通道边界框（Bounding Box），等比缩放至 `440×440px` 后居中贴入 `512×512px` 透明画布（确保 4 只宠物在卡片里视觉大小完全一致，不会有的显得特别小）。
2. **体积压缩与质量门禁**：量化调色板或无损优化，断言每张 PNG `<= 80KB`、尺寸严格 `512×512`、四角像素 `alpha === 0`（防止误入白底图）。
3. **自动拼图预览**：生成 `evolution_chart_<species>.jpg` 方便人工一眼对比 1→5 阶进化连贯性。

---

## 5. 执行与回填状态（2026-12-25）

- **代码与资源提交**：`3ded147`（`3ded147f6a113ccd787bdb061eb24b050ffb464f`，已推送 `origin/main`）
- **线上部署镜像**：`sha256:8ad7466c07622c9ab85a07f30177912fc636266f752875a25562453e00ee6921`（回滚镜像：`sha256:c1cc2880f413df519d0a4563610e6cbcd0e24540c7f48e9a28dfe6f8bed407b8`）
- **本地原图归档**：4 张用户提供的 5MB 原始 `Gemini_Generated_Image_*.png` 已移出 `frontend/public/assets/pets/` 至 `.local-backup/pet-originals/`（已写入 `.gitignore`），线上请求确认返回 `404`。

### 5.1 逐项交付清单

| 项目 | 状态 | 产物 / 体积 / 校验结果 | Commit |
| :--- | :--- | :--- | :--- |
| 抠图压缩流水线脚本（`scripts/process_pet_assets.py`） | 已完成 | Python Pillow（零云依赖），含白底泛洪抠图、杂点清理、`440px` 等比缩放居中于 `512×512` 透明画布、调色板量化压缩 `<= 80KB`、进化拼图与 `--check` 门禁 | `3ded147` |
| `dino_stage_1.png`（替换旧版“小鸡图”） | 已完成 | `512×512`，`alpha=[0,0,0,0]`，`33.4 KB`，线上 HTTP `200`（`34198` bytes） | `3ded147` |
| `dino_stage_2.png` ~ `dino_stage_5.png` | 已完成 | 全部归一化至 `512×512`，`alpha=[0,0,0,0]`：`36.3 / 43.9 / 47.1 / 50.4 KB`（原 `stage_5` `81.2KB` 已压至 `<= 80KB`），线上全 HTTP `200` | `3ded147` |
| `lion_stage_1.png` ~ `lion_stage_4.png` | 已完成 | 全部 `512×512`，`alpha=[0,0,0,0]`：`39.3 / 38.6 / 39.2 / 40.6 KB`，线上全 HTTP `200` | `3ded147` |
| `lion_stage_5.png` | 受阻 | 生成失败：模型配额耗尽（`HTTP 429 RESOURCE_EXHAUSTED`，预计 4 小时 52 分 31 秒后重置）；前端已通过三级 `@error` 兜底平滑降级至 `lion_stage_1.png`，线上 HTTP `404` 符合预期（`process_pet_assets.py --check` 返回退出码 `1`，仅缺此文件） | 未生成 |
| `owl_stage_1.png` ~ `owl_stage_5.png` | 已完成 | 全部 `512×512`，`alpha=[0,0,0,0]`：`53.3 / 52.0 / 55.7 / 60.6 / 60.1 KB`，线上全 HTTP `200` | `3ded147` |
| `unicorn_stage_1.png` ~ `unicorn_stage_5.png` | 已完成 | 全部 `512×512`，`alpha=[0,0,0,0]`：`35.6 / 32.9 / 38.4 / 37.3 / 43.2 KB`，线上全 HTTP `200` | `3ded147` |
| `evolution_chart_dino.jpg` / `owl.jpg` / `unicorn.jpg` | 已完成 | `1200×320px` 横向拼图：`49.2 / 61.3 / 47.4 KB`，线上全 HTTP `200` | `3ded147` |
| `evolution_chart_lion.jpg` | 受阻 | 因 `lion_stage_5.png` 缺失，脚本按规则自动跳过，待 `lion_stage_5.png` 补齐后执行 `python scripts/process_pet_assets.py --charts` 生成 | 未生成 |

### 5.2 质量校验与验证结果

- **已产出 19 张立绘严格检查**：19/20 满足 `512×512`、四角 `alpha=0`、单图 `<= 80KB`（区间 `32.9–60.6 KB`，总计 `837.9 KB`）。
- **`python scripts/process_pet_assets.py --check`**：未弱化门禁，真实退出码 `1`，仅报 `缺失文件: lion_stage_5.png`。
- **线上公网抽检（`https://xbkp.21weixiao.com`）**：24 项期望 `200`（首页、健康检查、19 张立绘、3 张进化拼图）全部返回 `200` 且字节长度与本地构建完全一致；`lion_stage_5.png` 与原 5MB `Gemini_Generated_Image_cc037f9f7c6bc56d.png` 均返回 `404`。
- **补充说明**：补生成 `lion_stage_5.png` 时直接复用第 3.2 节 Prompt #10（以 `.local-backup/pet-originals/Gemini_Generated_Image_cc037f9f7c6bc56d_1.png` 为参考图），随后执行 `python scripts/process_pet_assets.py --src <in> --dst frontend/public/assets/pets/lion_stage_5.png --remove-bg --charts --check` 即可达到 20/20 门禁全绿。
