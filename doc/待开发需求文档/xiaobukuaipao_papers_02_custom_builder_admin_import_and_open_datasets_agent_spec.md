# 试卷中心升级（文档 2/2）：自定义组卷器、后端真题卷库与开源数据集清洗导入 Agent 开发文档

> **基线提交**：`0f152c403dd3b4d32f582a2b6b15006639ec7e4c`  
> **路由前缀约定**：严格沿用 `backend/server/index.mjs` 的 `/manage-api/` 规范（公开 `/manage-api/papers*`，管理鉴权 `/manage-api/admin/papers*`）。  
> **核心目标**：在文档 1 的三科自动组卷基础上，补齐**自定义组卷器（在线考 / A4 打印双用）**、**后端固定真题卷存储与管理后台 JSON 批量导入**，并提供针对公开开源题库（`Ape210K`、`GSM8K_zh`、`chinese-poetry`）的**合规离线清洗转换脚本规范**，实现“外部好题随手导入、家长按需定制组卷”。

---

## 1. 前端自定义组卷器（`CustomPaperBuilderModal.vue`）

### 1.1 入口位置
- 在数学「互动卷」、语文「8 卷」、英语「模拟卷」三个大厅的右上角，以及家长端 `ParentDashboard.vue` 均放置大触控按钮 **“🎛️ 自定义组卷”**（`tablet-touch-btn`）。

### 1.2 配置项与交互流程
1. **选择学科**：数学 / 语文 / 英语（从哪个学科入口点开就默认选中该学科）。
2. **选择范围**：
   - 多选当前学期单元（默认全选，可单选薄弱单元如“第 5 单元 + 第 7 单元钟表”）。
   - 语文/英语支持勾选包含哪些大题板块（拼音字词 / 趣味语文 / 古诗 / 阅读理解；听音 / 拼读 / 句型 / 阅读）。
3. **难度与题量**：
   - 难度：`基础巩固` / `标准均衡` / `培优冲刺`
   - 题量：`10 题（约 10 分钟）` / `15 题（约 15 分钟）` / `20 题（约 25 分钟）`
   - 开关：**“☑️ 优先混入近期未消灭的错题（最多占 40%）”**
4. **双输出按钮**：
   - **“✍️ 立即在平板开考”**：直接把生成的自定义卷传入 `MathPaperModule` 或 `SubjectPaperRunner` 作答与判分。
   - **“🖨️ 直接打印 A4 纸质卷”**：传入 `PrintWorksheetModal` 生成标准 A4 卷（可选勾选“附带参考答案页”）。

---

## 2. 后端真题卷库与 REST API（`backend/server/`）

### 2.1 数据存储：`backend/data/papers.json` + `backend/server/lib/papers-store.mjs`
完全复刻 `explore-store.mjs` 的原子写入（`.tmp` + `renameSync`）、版本递增（`revision`）与审计日志（`audit.append`）机制。

**统一真题卷 JSON Schema**：
```json
{
  "id": "ext_math_g1_s1_2025_haidian_01",
  "subject": "math",                    // "math" | "chinese" | "english"
  "termId": "g1_s1",                    // g1_s1 ~ g6_s2
  "paperType": "final",                 // "unit" | "monthly" | "midterm" | "final" | "special"
  "title": "一年级上册数学期末真题精选卷（一）",
  "source": "公开教研精选 / 家长录入",
  "difficulty": "标准",                  // "基础" | "标准" | "培优"
  "durationMin": 40,
  "status": "published",                // "draft" | "published"
  "pinned": false,
  "sections": [
    {
      "title": "一、仔细选一选",
      "pointsEach": 5,
      "questions": [
        {
          "type": "choice",             // "choice" | "judge" | "fill" | "reading"
          "prompt": "比 9 大 5 的数是（ ）。",
          "passage": "",                // 可选：阅读理解短文正文
          "audioText": "",              // 可选：英语听力朗读文本
          "options": ["12", "13", "14", "15"],
          "answer": 2,                  // choice 为索引；judge 为 true/false；fill 为字符串或可接受答案数组
          "explain": "9 + 5 = 14，用凑十法把 5 分成 1 和 4，9+1=10，10+4=14。"
        }
      ]
    }
  ]
}
```

### 2.2 强校验器 `validatePaper(paper)`
- 校验 `id`（`^[a-z0-9_-]{3,64}$`）、`subject`、`termId`（12 学期枚举）、`sections.length >= 1`、总题数 `1 ~ 50`。
- 逐题校验：`choice` 必须有 2–4 个不重复选项且 `answer` 为有效索引；`fill` 必须有非空标准答案；拒绝 `<script` / `javascript:` 等 XSS 片段。
- 自动计算每套卷的总分 `totalScore` 与总题数 `questionCount`。

### 2.3 挂载路由（`backend/server/index.mjs`）
- **公开接口（学生端）**：
  - `GET /manage-api/papers?subject=&termId=&sinceRevision=`：返回 `status === 'published'` 的固定真题卷列表（支持 `localStorage` 缓存与离线降级，与内置自动卷合并展示，真题卷带 `🏛️ 真题精选` 徽标）。
- **管理接口（位于管理员鉴权中间件之后）**：
  - `GET /manage-api/admin/papers`（列表 + 统计）
  - `POST /manage-api/admin/papers`（新建单套卷）
  - `PUT /manage-api/admin/papers/:id`（编辑 / 发布 / 置顶）
  - `DELETE /manage-api/admin/papers/:id`（删除）
  - `POST /manage-api/admin/papers/import`（支持 `{ papers: [...], mode: 'merge'|'skip', dryRun: true|false }` 批量导入校验）

---

## 3. 管理后台「📝 试卷管理」面板（`frontend/admin/src/`）

1. 在 `frontend/admin/src/App.vue` 侧边栏（`资源与数据`）与平板竖屏 `<select>` 新增 `📝 试卷管理`（`activeView === 'papers'`）。
2. 新增 `frontend/admin/src/components/PapersPanel.vue` + `PaperImportModal.vue`：
   - 支持按学科（语/数/英）、学段（1上–6下）、状态筛选。
   - **JSON 批量导入 + Dry Run 校验预览**：一键检验导入套数、每套题量与非法字段定位。
   - **内置“📋 复制拍照转试卷 Prompt”按钮**：家长拍下学校纸质试卷或下载公开试卷后，直接把该 Prompt + 试卷内容发给任意大模型，即可产出严格符合 `papers.json` Schema 的 JSON，复制粘贴导入秒变平板互动卷！

---

## 4. 开源/公开小学题库合规清洗转换脚本规范（`scripts/import-open-datasets.mjs`）

> **合规原则**：外部学术开源数据集（如 `Ape210K`、`GSM8K_zh`、`chinese-poetry`）严禁在运行时直连抓取或未经清洗全量塞给孩子，必须通过**本地离线脚本**筛选、分级、抽样并人工复核后，导出为标准 JSON 再走后台导入。

### 4.1 推荐可对接的公开开源数据源与清洗策略

| 数据源 | 适用学科与年级 | 原始格式与字段 | 离线清洗转换规则 |
| :--- | :--- | :--- | :--- |
| **Ape210K**（21 万道中国小学数学应用题） | 数学 2–6 年级应用题与期末压轴 | JSONL：`original_text`, `equation`, `ans` | 1) 过滤掉含乱码、分数格式损坏或超纲方程（如含 `^`、多未知数）的题目；2) 按数字量级与运算符（`+-`→1–2 年级、`×÷`→2–3 年级、小数/百分数/分数→4–6 年级）自动打 `termId` 标签；3) 自动基于 `ans` 生成 3 个接近干扰项转为 `choice` 题或保留 `fill` 题；4) 按每套 10–15 题打包为标准 `papers.json` 导入包 |
| **GSM8K_zh**（8.79K 中文小学奥数/多步应用题） | 数学 4–6 年级思维冲刺卷（C 卷） | Parquet/JSON：`question_zh`, `answer_zh` | 1) 过滤长度 `> 160` 字或含美制单位（英尺/美元）的题目，优先保留人民币/米/千克等本土生活场景；2) 提取 `#### <数值>` 为标准答案、完整推导段作为 `explain`；3) 转为 4–6 年级「培优冲刺真题卷」 |
| **chinese-poetry**（GitHub 开源中华古诗词库） | 语文 1–6 年级古诗拓展卷 | JSON：`title`, `author`, `paragraphs` | 仅与小学必背古诗 75+80 首白名单取交集，自动生成“补全上下句 / 作者朝代配对”补充题，杜绝冷僻生字诗进入小学卷 |

### 4.2 离线转换脚本接口约定
新增 `scripts/convert-open-dataset.mjs`，支持命令行参数：
```bash
node scripts/convert-open-dataset.mjs \
  --source ape210k \
  --input ./raw/ape210k_train.jsonl \
  --grade 3 \
  --limit 150 \
  --per-paper 15 \
  --out ./out/ape210k_g3_papers.json
```
输出文件可直接上传到管理后台 `PaperImportModal` 执行 `dryRun` 校验后一键入库。

---

## 5. 验收与质量门禁

1. **后端单测**（`backend/server/test/papers-api.test.mjs`）：
   - 未鉴权访问 `/manage-api/admin/papers` 返回 `401`。
   - 导入合法试卷 → `GET /manage-api/papers?subject=math&termId=g1_s1` 可见；非法题型/越界答案被拦截返回 `400`。
   - `dryRun: true` 不修改 `backend/data/papers.json`。
2. **前端与转换脚本验收**：
   - 自定义组卷器分别生成 10 题在线卷与 A4 打印卷，确认在线可答可判分、打印预览无截断。
   - 模拟 20 条样例 JSONL 运行 `convert-open-dataset.mjs`，断言输出 JSON 通过 `validatePaper()` 100% 校验。
   - 手机 `390×844` 与平板 `768×1024` / `1024×768` 下 `CustomPaperBuilderModal` 与 `PapersPanel` 无横向溢出，按钮 `>= 44px`。

---

## 6. 实施状态回填（2026-12-25）

- **代码提交**：`1bc85fc`（`1bc85fcdd62bb18c355642356407be842cfbabe9`，已推送 `origin/main`）
- **线上部署**：`https://xbkp.21weixiao.com/`，镜像 `sha256:5d449954841aa006e8dbed7b1c3c0d698c5518b05a13d04025921c4910bc3182`（回滚镜像 `sha256:8a3ea78c23d5c04899791f52c28fb1e87bd05cbe9093d3d6feeb73da75e0b3ca`）

| 任务项 | 状态 | 产物与验证结果 |
| :--- | :--- | :--- |
| 前端自定义组卷器（在线考 / A4 打印双用） | 已完成 | `frontend/src/components/papers/CustomPaperBuilderModal.vue`，挂载于数/语/英三大厅与 `ParentDashboard.vue`；Playwright 4 视口零溢出 |
| 后端 `papers.json` 存储与 `validatePaper` 强校验 | 已完成 | `backend/server/lib/papers-store.mjs`（原子写入、XSS/越界/重项拦截、自动算分） |
| 公开与管理鉴权路由 `/manage-api/papers*` | 已完成 | `backend/server/index.mjs`；`scripts/test_papers_api.mjs` 全部通过（401/dryRun/导入/ETag/400 拦截） |
| 前端公开 API 客户端（带离线缓存） | 已完成 | `frontend/src/api/papers.js`；与三大厅合并展示 `🏛️ 真题精选` 徽标，Playwright 实测合并显示 |
| 管理后台「📝 试卷管理」与 JSON 批量导入（含 Prompt 复制） | 已完成 | `frontend/admin/src/components/PapersPanel.vue`、`PaperImportModal.vue`、`App.vue`；`build:admin` 通过，390/768/1024 零溢出 |
| 开源题库离线清洗转换脚本 | 已完成 | `scripts/convert-open-dataset.mjs`（支持 `ape210k` / `gsm8k_zh` / `chinese_poetry` 白名单）；20 条样例与 CLI 端到端通过 `validatePaper()` |
| 真实外部大规模数据集导入（Ape210K / GSM8K_zh 原文件） | 未完成 | 仓库内无原始数据集文件且按合规规则不在运行时抓取；待用户下载离线 JSONL 后执行脚本导入 |

### 仓库差异处理记录（按推荐模式）
1. 单测路径 `backend/server/test/papers-api.test.mjs` → 按仓库约定落在 `scripts/test_papers_api.mjs` 并接入 `npm run test`（44/44 全通过）。
2. 转换脚本标题与命令名不一致 → 按 CLI 示例命名为 `scripts/convert-open-dataset.mjs`。

