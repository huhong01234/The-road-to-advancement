# AGENTS.md · 「兼职避雷针」校园 AI 防骗兼职平台

> TRAE AI 全国大学生创造力大赛 · 校园生活赛道 · 个人参赛
> v9（2026-12-01）｜架构口径：Vue 3 移动端 Web + 轻量后端（Node.js + Express + SQLite）｜产品口径：学生与校园周边发布者双边撮合｜当前 UI 稿：仅首页
> 本文件是 Agent 入口索引：高频速查信息自足，低频细节以 `docs/` 原文为唯一事实来源（见 §2 路由表）。

## 0. 项目一句话

联通本校学生与校园周边可信发布者、用 AI 识别兼职真假的校园兼职撮合平台。

- 产品形态：Vue 3 移动端 Web（手机竖屏，390×844 基准）+ REST API + SQLite 持久化；桌面浏览器仅居中显示 430px 手机画布
- 核心差异：把「AI 风险体检」放进产品主流程——红/黄/绿评级 + 一句说人话的理由
- 双边关系：学生求职；商家、家长、场地方和已认证学生发布订单
- 赛道：校园生活（个人参赛）；目标：TOP20 决赛 / 赛道奖，保底 TOP300
- 评分权重：应用价值 30% + 创新性 30% + 技术实现 20% + 交互审美 20%（决赛另有展示表达 10%）

## 1. 硬约束（违反即出局）

1. 作品必须在 2026-11-18 之后从 0 到 1、**完全由 TRAE 创作**；其他工具仅限构思与文档辅助
2. 提交截止 **2026-12-25 23:59**，作品帖 12/24 前提交留缓冲
3. 技术口径：前端 **Vue 3 + Vite 5 + Vue Router 4（hash 模式）**（纯 JS，不引入 TS/Pinia）；后端 **Node.js 20 + Express 4 + better-sqlite3**；不引入计划外依赖，避免微服务/缓存/消息队列
4. 双轨交付：主 = Node 服务公开部署链接；静态降级包仅作官方通道强制纯静态时的备用
5. 演示稳定：风险体检的**定级（红/黄/绿）与标签由后端确定性规则引擎产出**，同一输入结果恒定；LLM（DeepSeek）仅可选润色「说人话的理由」文案，`LLM_API_KEY` 缺失/超时/失败一律自动回退规则预置文案，不配置 key 也能完整运行
6. TRAE 与官方社区同账号全程一致；赛道标签不可改
7. 可核验：截图 ≥3 张 + TRAE Session ID ≥3 个

## 2. 文档路由表（做什么 → 读哪里）

| 任务 | 必读 |
| --- | --- |
| 写任何代码前 | `docs/技术文档.md` §1 架构与选型、§2 目录结构 |
| 设计/改数据库表、写 SQL | `docs/技术文档.md` §3 数据模型（完整字段与 DDL） |
| 实现后端接口 | `docs/技术文档.md` §4 API 设计（请求/响应示例）、§8 安全与输入校验 |
| 改风险规则 / 引擎 | `docs/需求文档.md` §5.2 规则关键词清单 + `docs/技术文档.md` §5 引擎设计；改完跑本文件 §9 回归用例 |
| 写页面组件 | `docs/UI设计文档.md` §4 组件规格、§5 页面规格（Job Card 结构、Risk Verdict Panel、按钮规则、空态文案） |
| 写样式 / 设计 token | `docs/UI设计文档.md` §2 设计系统（完整 token/字号/间距）、§6 可访问性 |
| 查功能验收标准 | `docs/需求文档.md` §4（P0/P1/P2 完整验收表） |
| 部署细节 | `docs/技术文档.md` §9（托管要求、HTTPS、故障重建） |
| 比赛规则、排期、评分打法 | `docs/参赛方案.md` |
| 提交前核查 | `docs/参赛方案.md` §6 提交物清单与核查表 |
| 看高保真设计稿 / 截图素材 | OpenDesign 本地项目：`C:\Users\34014\AppData\Roaming\Open Design\namespaces\release-stable-win\data\projects\91ccc3cf-29df-4d59-92ac-48a5f18868ee\jianzhi-bileizhen-ui.html`（同目录含 `components.html`、`variables.html`、`design-tokens.css`）。**当前仅显示首页接单台；其他页面源码保留但必须隐藏。仅作视觉参考与截图素材，不作为可运行产品架构** |

**文档冲突时以 `docs/` 原文为准；不要修改 `docs/` 除非规则变更（须同步需求文档与技术文档）。**

## 3. 技术栈速查与关键决策

| 层 | 选型 |
| --- | --- |
| 前端框架 | Vue 3（Composition API，`<script setup>`） |
| 前端构建 | Vite 5（开发代理 `/api` → localhost:3000；产物 `frontend/dist` 由 Express 托管） |
| 前端路由 | Vue Router 4（createWebHashHistory，保持 `#/`、`#/job/:id` 约定） |
| 前端状态 | 组合式函数 composables（不引入 Pinia） |
| 后端 | Node.js 20 LTS + Express 4 + better-sqlite3（SQLite） |
| 测试 | node:test + supertest |

**关键决策（选型依据）**

- 轻量优先：一个 Node 服务、一个 SQLite 文件、一个 `frontend/` Vue 工程
- 规则引擎优先：定级确定性，演示不依赖外部 LLM；LLM（DeepSeek，key 存 `.env` 不入 Git）只润色体检理由文案，失败回退预置文案
- 状态以服务端为准：浏览器只留 HttpOnly Cookie 匿名用户 ID，角色、联系电话、身份认证、发布/收藏/投递/举报/评价全落库
- 发布先验身份：所有操作类接口先验登录（游客只读）；发布前必须有联系电话；学生需学生认证，商家/家长/场地方等校外人员需实名认证
- 设计稿边界：OpenDesign 当前只显示首页，顶部目录和其他 `.doc-section` 必须隐藏；不得用 `display:block!important` 解除隐藏。运行产品仍保留完整路由与接口
- 前端组件化但保持轻：纯 JS、组合式函数，控制复杂度与构建风险

```
jianzhi-bileizhen/
├── package.json            # 服务端依赖与脚本（seed / start / test）
├── .env                    # 本地敏感配置（LLM key 等，不入 Git）；模板 .env.example
├── server/                 # app.js 入口｜db.js 建表｜seed.js 种子｜riskEngine.js 引擎｜llmClient.js LLM 润色｜loadEnv.js
│   ├── routes/            # jobs / inspect / reports / reviews / match / me / auth / chat / knowledge
│   ├── middleware/        # user.js 匿名 Cookie｜errors.js 统一错误
│   └── data/jianzhi.db    # 不入 Git，seed 可重建
├── frontend/               # Vue 3 + Vite 工程（独立 package.json）
│   ├── vite.config.js     # /api 代理
│   └── src/               # router/ api/ composables/ components/ views/ assets/main.css
└── test/                   # riskEngine.test.js + api.test.js + chat.test.js
```

## 4. 数据库表与 API 一览

**11 张表**：`jobs`（岗位/发布者快照）、`risk_results`（风险缓存，详情优先读）、`users`（游客或账号用户，含 account/密码哈希/nickname/phone/role/identity_status）、`applications`（投递，UNIQUE(user_id,job_id)）、`favorites`、`reports`（举报）、`reviews`（评价，rating 1–5）、`inspection_logs`（体检日志）、`knowledge`（知识库）、`conversations`（会话：岗位+投递者+发布者，UNIQUE(job_id,applicant_id)）、`messages`（站内消息，含 read_at）

**28 个接口**（错误统一 `{error:{code,message}}`；状态码 200/201/400/401/403/404/409/422/500）：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查（服务+数据库） |
| GET | `/api/jobs` | 列表，参数 `query/category/risk/distance`，返回 `items` + `summary` |
| GET | `/api/jobs/:id` | 详情 + 风险 + 当前用户收藏/投递状态 |
| POST | `/api/jobs` | 发布订单：电话/身份校验 + AI 预检 + 写库 |
| POST | `/api/jobs/:id/inspect` | 实时体检并更新缓存 |
| POST / DELETE | `/api/jobs/:id/favorite` | 收藏 / 取消 |
| POST / DELETE | `/api/jobs/:id/apply` | 投递 / 撤销 |
| POST | `/api/jobs/:id/report` | 举报（事务写库 + 重算风险） |
| GET / POST | `/api/reviews` | 岗位评价（`?jobId=`）/ 发布 |
| POST | `/api/inspect` | 自由文本体检 |
| POST | `/api/match` | 智能匹配 |
| GET | `/api/me` | 用户角色、脱敏电话、身份状态、收藏/投递/举报/发布记录 |
| PUT | `/api/me/contact` | 保存联系电话 |
| PUT | `/api/me/role` | 切换学生/商家/家长/场地方 |
| POST | `/api/verify` | 模拟学生认证或校外实名认证 |
| GET | `/api/me/jobs` | 当前用户的发布记录 |
| POST | `/api/auth/register` | 手机号 + 密码创建账号（自动登录，游客数据并入） |
| POST | `/api/auth/login` | 登录（scrypt 校验；游客数据并入） |
| POST | `/api/auth/logout` | 退出登录（清除 Cookie，回到游客态） |
| POST | `/api/jobs/:id/conversations` | 投递者发起站内会话（需已投递，幂等） |
| GET | `/api/conversations` | 我的会话列表（含未读数） |
| GET | `/api/conversations/:id/messages` | 会话消息（仅参与者） |
| POST | `/api/conversations/:id/messages` | 发送站内消息（≤500 字） |
| POST | `/api/conversations/:id/read` | 标记会话已读 |
| GET | `/api/knowledge` | 防骗知识库 |

完整字段、请求/响应示例见 `docs/技术文档.md` §3–§4。

## 5. 前端路由与状态规则

| hash | 页面 |
| --- | --- |
| `#/` | 首页接单台（搜索 + 类型/风险/距离筛选 + 智能匹配入口 + 订单流） |
| `#/job/:id` | 职位详情 |
| `#/report/:id` | 举报页 |
| `#/inspect` | 自由文本体检 |
| `#/messages` | 会话列表 |
| `#/chat/:id` | 站内聊天 |
| `#/publish` | 发布订单 |
| `#/login` | 登录 |
| `#/register` | 注册账号 |
| `#/me` | 我的 |
| `#/knowledge` | 防骗知识库 |

- 未知 hash 重定向 `#/`；页面切换先渲染加载态（骨架屏）再调 API
- API 数据经 `src/api/index.js` 获取，不写死在前端
- 首页搜索输入防抖 300ms；类型/风险/距离为首页常驻 chips 直接筛选；时间/技能偏好在「智能匹配」抽屉（MatchDrawer）内完成，不单独占用路由
- 底部导航固定五项：兼职、体检、发布、知识、我的；「发布」位于中间，不使用会遮挡订单的浮动按钮
- 收藏/投递/举报/评价/发布：接口成功后再更新 UI，失败回滚并提示重试

## 6. 功能清单（F1–F15）

- **P0 底线**：F1 首页接单台｜F2 AI 风险体检｜F3 职位详情｜F4 一键举报｜F5 投递（刷新后仍在，可撤销；自己的订单不可投递）｜F6 联系电话+学生认证/校外实名｜F13 发布订单（AI 预检、落库、首页可见）
- **账号**：F14 注册/登录/退出（手机号 + 密码，scrypt 加盐哈希）。**游客只读**：可浏览岗位、筛选、查看风险报告与详情；收藏/投递/举报/评价/发布/体检/匹配/认证/资料编辑均需登录（401 LOGIN_REQUIRED，前端自动跳登录页）
- **站内沟通**：F15 投递后与发布者一对一聊天（按岗位建会话、仅投递双方可见、3 秒轮询、未读数、≤500 字）
- **P1 重要**：F7 互助评价（持久化+可信度）｜F8 筛选与智能匹配（类型/风险/距离/时间/技能同页，`POST /api/match` 带理由推荐）｜F9 自由文本体检（`POST /api/inspect`）
- **P2 加分**：F10 收藏｜F12 知识库
- 时间不足按 P2 → P1 砍；F1–F6、F13 为底线，发布入口不可删除

## 7. 实现顺序

```
1. 服务端 package.json + Express 入口；frontend/ Vue 3 + Vite 工程（代理 /api）
2. SQLite 建表、种子数据、/api/health
3. 规则引擎 + 跑 7 条回归用例
4. 岗位列表、详情、体检接口
5. 匿名用户、角色、联系电话、身份认证、举报、投递、收藏、评价接口
6. `POST /api/jobs` 发布事务 + 发布前 AI 预检
7. 移动端首页、详情、举报、体检、发布、我的页面（views + components + composables）
8. 五栏底部导航 + 发布资料不完整/预检/拦截/成功状态
9. 联调求职与发布双闭环 + 加载/错误/提交中状态
10. 筛选与匹配页（基础筛选 + 时间/技能 + 结果）与知识库
11. 构建前端产物并部署 Node 服务，公开验证
12. 整理 TRAE 会话证据、截图、演示视频
```

规则引擎先行——先保证 AI 体检链路可演示，再扩展完整用户态；接口完成后立即写测试再接前端。

## 8. 风险引擎回归用例（改规则必须全过）

| 输入 | 期望 |
| --- | --- |
| `缴纳 288 元押金即可上岗` | red + 要求先交费 |
| `足不出户，日赚百元，先垫付刷单` | red + 刷单返利 |
| `0 经验高薪急招，月入过万` | red + 高薪异常 |
| `高薪境外兼职，带人一起赚` | red + 境外/拉人头 |
| `绕过平台加微信转账结算` | red + 私下操作 |
| `公司信息缺失、仅群聊发布` | yellow + 信息含糊/仅个人发布 |
| `星火教育招聘校内英语家教，120 元/次` | green |

红规则：要求先交费/刷单返利/高薪异常/境外拉人头/私下操作；黄规则：信息含糊/身份不明的个人发布/批量模板/薪资夸张。已完成实名认证的家长、场地方等个人发布者不能仅因个人身份标黄。关键词清单见 `docs/需求文档.md` §5.2；接口测试用例见 `docs/技术文档.md` §10。

## 9. 视觉铁律与行为准则

**视觉铁律**（完整 token 见 `docs/UI设计文档.md` §2）

- 风险色仅用于风险相关元素：红 `#B8524A` / 黄 `#C98A2E` / 绿 `#4B9B78`（徽标带 1px 描边）；基础色冷灰纸面 `#FAFAFA` + 主文本 `#222` + 白卡片；品牌绿 `#2F7A65` 用于主操作与聚焦态
- 数字 `tabular-nums`；卡片/按钮/输入框圆角 12、标签 8；图标 Lucide 线性 2px，风险徽标必须图标+文字
- 禁止：紫色渐变、玻璃拟态、emoji 图标、sparkles 类 AI 装饰、营销 hero、卡片嵌套、色条表达风险

**行为准则**

- SQL 一律参数化；用户输入渲染前 `textContent` 转义，禁止拼 `innerHTML`
- 长度限制：自由文本 ≤2000、举报备注 ≤200、评价 ≤300（前后端同校验）
- 发布字段限制：标题 ≤60、薪资 ≤40、地点 ≤80、时间 ≤80、描述 ≤1000、技能 ≤8；联系电话统一校验 11 位手机号并对外脱敏
- 实名/电话隐私：公开列表不返回完整手机号；Demo 不采集身份证照片，校外实名仅保存模拟认证状态
- Cookie：HttpOnly + SameSite=Lax（HTTPS 加 Secure）；请求体 `express.json({limit:'20kb'})`
- LLM API key 只存根目录 `.env`（已 gitignore）；后端不向任何接口/日志回显完整 key
- `jianzhi.db` 不入 Git；每模块开独立 TRAE 会话留 Session ID

## 10. 部署速查

环境变量（key 等敏感值存根目录 `.env`，不入 Git，模板见 `.env.example`）：`PORT`=3000｜`DB_PATH`=server/data/jianzhi.db｜`NODE_ENV`=production｜`TRUST_PROXY`=1｜`HTTPS`=1（HTTPS 托管必开，Cookie 加 Secure）｜`LLM_API_KEY`（可选，DeepSeek key，启用理由润色）｜`LLM_BASE_URL`/`LLM_MODEL`/`LLM_TIMEOUT_MS`（可选）

```bash
npm ci                                            # 服务端依赖
cd frontend && npm ci && npm run build && cd ..   # 前端产物 → frontend/dist
npm run seed
npm start
```

部署后 5 步验证：① `/api/health` 正常 ② 首页正常渲染（空态或已发布数据） ③ 体检/举报/投递/撤销接口预期返回 ④ 无痕窗口跑通求职与发布双流程 ⑤ 备份 `jianzhi.db` 并确认 `npm run seed` 可重建演示数据。托管要求与故障兜底见 `docs/技术文档.md` §9。

## 11. 交付物与里程碑

- [ ] 体验链接公开可访问，Node 服务健康检查通过，核心功能可运行
- [ ] 岗位列表、体检、举报、投递均走后端 API 并落 SQLite
- [ ] 联系电话、学生认证/校外实名认证、发布订单可用，发布后首页可见
- [ ] 首页正常展示已发布岗位；规则引擎对 ≥5 条诈骗样例正确标红（可用 `npm run seed` 演示数据核验）
- [ ] 截图 ≥3 张、Session ID ≥3 个、1–5 分钟演示视频（搜索→体检→举报→投递→完善电话/身份→发布）

| 时间 | 节点 |
| --- | --- |
| 12/01–12/06 | 后端骨架 + 种子数据 + 移动端原型 |
| 12/07–12/13 | F1–F6、F13 双闭环 + 发布预检可演示 |
| 12/14–12/20 | 打磨 + Node 服务部署 + 演示视频 |
| 12/21–12/24 | 作品帖撰写与提交 |
| 12/25 23:59 | 截止 |
