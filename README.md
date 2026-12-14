![ForgeAgent — Durable Agent Harness](assets/banner.png)

[English](README.en.md) · [快速开始](#快速开始) · [架构设计](docs/architecture.md) · [故障实验](docs/reliability.md) · [使用指南](docs/guide.md)

# ForgeAgent

**如果工单已经创建，执行程序却在收到回执前崩溃，重启后还要再创建一次吗？**

ForgeAgent 是一个用 TypeScript 编写的 Agent 执行框架。它用数据中心巡检和告警交接演示如何限制工具权限、检查模型交回的证据，并在进程中断后继续任务。遇到上面的情况，执行器先用业务键查询工单库，核对摘要，再补记回执。

![Node.js](https://img.shields.io/badge/Node.js-22.23.1%2B-156853) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-246494) ![SQLite](https://img.shields.io/badge/SQLite-WAL-28566c) ![MCP](https://img.shields.io/badge/MCP-stdio-13654e)

> 本地教学项目。设备和告警数据为模拟数据，默认决策采用固定策略。SQLite 事务、MCP 子进程通信和进程强杀测试均在本机执行。默认演示无需模型密钥。

## 快速开始

准备 Node.js 22.23.1 或更高版本及 npm。以下命令适用于 macOS 和 Linux。

```bash
git clone https://github.com/tangjh-hub/ForgeAgent.git
cd ForgeAgent
npm ci
npm run analyze -- INC-042
```

助手查完告警后会故意提前交卷。第一次验收发现缺少规程，子任务再通过本地 MCP 服务补查。第二次验收通过后，你能看到这几行输出。

```text
纠偏记录 [ '缺规程' ]
INC-042
UPS-A01，14:20 输入电压告警，14:23 恢复，根因未确认
待复核 SOP-01 核对告警时间段内的切换与负载记录。
```

试着把编号换成 `INC-999`。系统应当停在「未登记」，不会拿别的设备补齐报告。

## 300 台 UPS，最后只开一张工单

![专项巡检架构](assets/architecture.svg)

```bash
export FORGE_LAB_DIR="$(mktemp -d)"
npm run lab -- start
npm run lab -- status
cat "$FORGE_LAB_DIR/report.json"
```

示例中有 **17 台需要复核**，其中 8 台重复告警、5 台存在未恢复告警。两组可能重叠。此时任务停在 `WAITING`，工单数应为 0。

核对预览后，在同一终端执行程序打印的批准命令。再次运行 `npm run lab -- status`，应看到 `DONE` 和一张工单。若中途退出，保留原目录并运行 `npm run lab -- work`。

| 进程中断后的状态 | 并发巡检耗时 |
| --- | --- |
| [![建单后强杀](assets/screenshots/steps.png)](assets/screenshots/steps.png) | [![实测耗时瀑布图](assets/screenshots/time.png)](assets/screenshots/time.png) |

克隆后用浏览器打开 [docs/lab.html](docs/lab.html)，可离线回放七种场景。图里是一次本机测试记录，包含模拟接口等待和进程启动时间。

## 从哪里读代码

| 想弄明白的问题 | 代码入口 |
| --- | --- |
| 模型说完成了，谁来验收？ | [分析循环](src/harness/analyze.mts) · [验证器](src/harness/verify.mts) |
| 工具可以同时调用吗？如果越权呢？ | [资源调度](src/harness/pool.mts) · [权限策略](src/harness/policy.mts) |
| 长对话如何保住关键证据？ | [上下文压缩](src/harness/compact.mts) · [任务恢复](src/harness/cognition.mts) |
| 子任务如何获得规程？ | [受限子任务](src/harness/child.mts) · [MCP 客户端](src/mcp/client.mts) |
| 并发完成 137 台后如何接着跑？ | [专项任务](src/lab/workflow.mts) · [设备取证](src/lab/evidence.mts) |
| 工单已建、回执丢失怎么办？ | [幂等与对账](src/runtime/idempotency.mts) · [故障注入](tests/lab.mts) |

## 验证

```bash
npm run typecheck
npm run test:lab
npm test
npm run evaluate
```

`test:lab` 在临时目录启动并强制终止专用测试子进程。`npm test` 包括交接、HTTP、持久化、进阶实验及七个综合场景。评测结果写到 `.forge/evaluation.json`。两个固定用例只验证控制流程，不能推算线上模型准确率。

## 使用边界

这是单机实验。演示身份、固定数据、摘要批准均不能直接替代生产鉴权、真实设备接口和企业审批。原始交接、顺序巡检、进阶分析、并发专项任务各有自己的入口，见[项目介绍](docs/introduction.md)。仓库附带独立实验和运行回放，完整课程教材单独维护。
