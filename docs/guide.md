# forge-agent

一个**离线可运行**的教学示例，演示如何构建一个带工具调用、可审计、可恢复的 Agent。全部代码使用 TypeScript（`.mts`），由 Node 22 的 `--experimental-strip-types` 直接运行，无需编译。

项目刻意把「模型说什么」和「系统允许做什么」分开：模型只输出 JSON 动作，是否执行由代码校验；所有写入都要经过审批与摘要比对；长任务用 SQLite 持久化，进程被强杀后能接续而不重复查询。

## 环境要求

- Node.js 22.6+（需要 `--experimental-strip-types` 与内置 `node:sqlite`）
- 验证版本：Node v22.23.1

安装依赖（原有交接和巡检可离线直跑。MCP 实验需先安装锁定版本的依赖）：

```bash
npm ci
```

`package.json` 的开发依赖为 `typescript` 与 `@types/node`，用于 `npm run typecheck`。新增的本地 MCP 示例使用 @modelcontextprotocol/sdk 和 zod。

## 快速开始

```bash
# 1. 单次故障交接（离线模型，只读预览）
npm start

# 2. 带审批的正式保存：先用上一步打印的 digest，再执行
APPROVE=<digest> npm start

# 3. 启动 HTTP + SSE 服务
npm run serve
# 另开终端：
curl -H 'Authorization: Bearer demo-a' \
  'http://127.0.0.1:8787/events?id=INC-042'

# 4. 类型检查
npm run typecheck

# 5. 测试
npm test
```

## 脚本说明

| 命令 | 作用 |
| --- | --- |
| `npm start` | 运行 `src/dcim/shift.mts`，演示一次故障交接 |
| `APPROVE=<digest> npm start` | 传入摘要后才会真正落盘 |
| `npm run serve` | 启动 SSE 服务，监听 `127.0.0.1:8787` |
| `npm run inspect` | 进入 `src/runtime/cli.mts` 的持久任务命令行 |
| `npm run typecheck` | `tsc --noEmit`，对全部 `.mts` 做严格类型检查 |
| `npm test` | 顺序运行 eval 与所有验收测试（含多进程故障注入） |
| `npm run test:runtime` | 只运行持久任务验收测试 |

## 目录结构

```
src/
  core/            Agent 主循环：模型 → 解析 → 工具 → 观察，含步数预算与事件
  dcim/            故障交接流程：handoff / review / inspection / shift(CLI)
  tools/           工具注册表、JSON 动作解析、RAG 检索、MCP 调用包
  models/          离线模拟模型，可选 --live 真实请求
  context/         上下文窗口预算与旧轮索引
  session/         可分支的追加式消息日志
  memory/          偏好持久化（style.txt）
  skills/          按任务注入的技能文本（handoff.txt）
  security/        写入审批（sha256 摘要）与模拟身份
  extensions/      before 钩子容器
  observability/   结构化事件追踪
  mcp/             MCP tools/call 数据形状演练
  server/          HTTP + SSE 服务
  runtime/         持久任务运行时（见下）
  storage/         SQLite 建表与事务封装
evals/             独立演示脚本
tests/             验收测试与多进程故障测试
```

## 核心机制

### Agent 循环（`src/core/agent.mts`）

每轮只做一件事：调用一次模型、执行一个动作，然后从最新历史重新决策。模型被要求只返回 JSON：

- `{"tool":"lookup","arg":"INC-042"}` —— 调用工具，`parse()` 会校验对象形状、字段数量、工具是否存在、参数是否合法。
- `{"final":"..."}` —— 给出最终答案。

`before` 钩子在工具真正执行前做范围校验（例如只允许查本单），`observed` 钩子在工具返回后拿到观察值。异常与成功共用同一个观察回传位置，避免遗漏。`limit`（默认 4，最大 12）防止无限循环，`AbortSignal` 可在任意时刻中断。

### 工具与安全（`src/tools/`、`src/security/`）

工具是带 `help / valid / execute` 的注册表：`lookup`（故障记录）、`device`（经 MCP 形状的远端调用）、`sop`（RAG 检索规程）、`clock`（UTC 时间）。模型输出不是指令——`parse()` 只把它当作待校验的数据。

`handoff()` 要求先有真实的 `lookup` 观察值才允许生成报告；报告一经生成即计算 sha256 摘要。落盘必须显式传入该摘要（`APPROVE=<digest>`），摘要覆盖整份报告，内容变化则旧批准失效。`save()` 用 `wx` 标志防止覆盖已有文件。

### HTTP + SSE 服务（`src/server/`）

`GET /events?id=INC-042`，身份来自请求头的 `Authorization`（`Bearer demo-a` → alice，仅可见 INC-042；`demo-b` → bob，仅可见 INC-999）。URL 参数不能扩大可见范围。每个请求持有独立的 `AbortController`，客户端断开时只取消本次任务。响应以 `text/event-stream` 逐帧推送执行事件。

### 持久任务运行时（`src/runtime/`，基于 `node:sqlite`）

一个带状态机的任务系统，演示崩溃恢复与幂等：

- **状态机**：`QUEUED → RUNNING → RETRY/WAITING → ISSUING → DONE/FAILED/CANCELLED`，非法跃迁直接报错。
- **租约与心跳**：`claim()` 领取任务并设定 owner/epoch/过期时间，worker 每 1/3 租约期续约；过期后旧 token 的提交会被 `guard()` 拒绝。
- **检查点**：每个设备结果单独提交，结果编号必须等于 `cursor+1`，崩溃后从检查点接续，已完成的步骤不重查。
- **重试与预算**：瞬时错误按指数退避重试，最多 4 次；配额在发请求前持久化扣除，进程崩溃不会退回已消耗配额。
- **审批与幂等**：巡检完成后进入 `WAITING`，需比对摘要才能 `approve` 进入 `ISSUING`；`issue()` 用独立的工单库按 `inspection/<id>/v1` 键去重，下游提交后即使进程被强杀，重启也能对账补记而不重复建单。

命令行用法：

```bash
npm run inspect -- submit dcim 300   # 提交任务（数量默认 300，上限 300）
npm run inspect -- work              # 跑完队列中可执行的任务
npm run inspect -- status dcim       # 查看任务状态
npm run inspect -- events dcim       # 查看事件流水
npm run inspect -- approve dcim <摘要>
npm run inspect -- cancel dcim
npm run inspect -- watch             # 常驻模式
```

所有持久化文件默认写在 `.forge/`（已在 `.gitignore` 中）。

## 模型模式

默认**离线**：`src/models/model.mts` 根据最后一条消息模拟模型回复，不联网、不计费。要接真实模型需显式加 `--live`，并配置环境变量：

```bash
MODEL_URL=... API_KEY=... MODEL=... node --experimental-strip-types src/main.mts --live
```

请求体为 `{model, messages}`，从 `choices[0].message.content` 取文本。

## 测试与类型检查

- `npm test` 依次运行：`evals/eval.mts`（核心断言）、`tests/http-test.mts`（SSE）、`tests/accept.mts`（交接验收），以及 `tests/runtime/accept.mts`（多进程故障注入：强杀接续、双进程争抢、租约过期、回执对账等）。
- 所有真实写入都发生在系统临时目录或 `.forge/`，不会污染仓库。
- `npm run typecheck` 使用 `tsconfig.json`（NodeNext + `types: ["node"]` + strict）对全部 `.mts` 做类型检查。

## 说明

本项目用于教学演练，身份映射、模型回复与设备数据均为本地模拟，不涉及真实账号或生产系统。`--live` 模式才会发出真实网络请求。

## 第 66 讲 · 告警分析
先运行 npm ci。npm run analyze -- INC-042 走进阶分析，npm start 仍走原先的交接流程。npm run test:advanced 会依次检查 43–66 讲，npm test 还会跑原交接、HTTP 与持久化故障实验。npm run evaluate 生成 .forge/evaluation.json。

src/harness/analyze.mts 默认使用离线决策函数。只读查询来自本地登记表，子任务通过 MCP stdio 查询本地规程库。没有接公司数据，没有付费模型。评测只验证固定样例。上下文开销默认按 UTF-8 字节估算，前缀指纹不能证明供应商缓存命中。旧的 HTTP 接口仍提供交接预览。

可从 evals/advanced/66.mts 查看如何注入 decide，或使用 SQLite 保存与恢复任务证据。保存的范围是教学站点、用户和单号，设计为单写者实验。恢复时由调用者提供可信数据版本。

## 第 67 讲 · A 园区专项巡检

从工程根目录执行。沿用已有 SDK，首次解压后运行 npm ci。命令行的 start 会在本机创建一个批次，跑完停在 WAITING。窗口固定为 2026-12-10 16:00（UTC+8）往前 24 小时，设备、告警、测点、维护记录和决策使用教学数据。只有规程查询跨真实的本机 MCP 进程。

```bash
export FORGE_LAB_DIR="$(mktemp -d)"
npm run lab -- start
npm run lab -- status
cat "$FORGE_LAB_DIR/report.json"
# 核对正文后使用终端打印的 approve 命令
# 中途退出，使用同一目录恢复
npm run lab -- work
npm run test:lab
```

每个目录只跑一个批次。默认目录是 .forge/special。消费已有批次使用 work，重开终端要指回同一个目录。批准前可运行 npm run lab -- cancel。审批对数据库中保存的报告摘要生效，导出的 JSON 只读预览。核对时以 status 重新导出的版本为准。报告包含原始样例和来源，trace.jsonl 记录每次调用的时间。读取次数可能多于已提交台数。工作进程丢失后需重新启动 work，租约不会自行拉起进程。

npm run test:lab 在独立临时目录模拟批准和故障。只有专用测试子进程触发强杀。运行 FORGE_LAB_EXPORT=./.forge/lab-results.json npm run test:lab 可导出七个场景（请先创建 .forge 目录）。该实验不会写公司工单。
