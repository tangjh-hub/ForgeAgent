![ForgeAgent](assets/banner.png)

[中文](README.md) · [Architecture](assets/architecture.svg) · [Failure tests](tests/lab.mts)

# ForgeAgent

A TypeScript agent harness for local data-center operations experiments. It separates tool proposals from authorization, verifies evidence before returning a report, and reconciles work orders after a crash.

## Run locally

Use Node.js 22.23.1 or later and npm on macOS or Linux.

```bash
git clone https://github.com/tangjh-hub/ForgeAgent.git
cd ForgeAgent
npm ci
npm run analyze -- INC-042
npm run test:lab
```

The first analysis deliberately finishes too early. The verifier requests a missing procedure from a local MCP server. Try INC-999 to see the missing-record path.

## Inspect 300 simulated UPS devices

```bash
export FORGE_LAB_DIR="$(mktemp -d)"
npm run lab -- start
npm run lab -- status
cat "$FORGE_LAB_DIR/report.json"
```

Review the report before running the approval command printed by the CLI. If interrupted, run `npm run lab -- work` with the same directory. The worker skips committed devices and checks the downstream key before creating a work order.

![Recovery timeline](assets/screenshots/steps.png)

Open [the replay](docs/lab.html) locally to inspect seven recorded scenarios. The dashboard and teaching notes are in Chinese.

## Scope

The default examples use deterministic decisions and synthetic telemetry. The MCP stdio processes, SQLite commits and process-kill tests run locally. No model key is required. This is a single-host educational implementation with demonstration identities and permissions.

Run `npm run typecheck` and `npm test` for the full suite. The fault tests terminate dedicated child processes in temporary workspaces. Run `npm run evaluate` to generate a small fixture report in `.forge/evaluation.json`.
