---
name: claude-code-slash-commands
description: "Production engineering guide, patterns, and best practices for claude code slash commands in Claude Code, Anthropic SDK & AI Agents."
license: MIT
metadata:
  author: claude-agents-wg
  version: "2.4.0"
  category: "Agentic Systems & Prompt Engineering"
---

# Claude Code Slash Commands (Claude Code, Anthropic SDK & AI Agents)

Production engineering guide, patterns, and best practices for claude code slash commands in Claude Code, Anthropic SDK & AI Agents.

## Quickstart — Resolve Project Configuration

Project-specific rules, version-matched imports, and schema bindings for `claude-code-slash-commands` are generated dynamically for the current workspace (tool parameter schemas, Anthropic/Agent SDK client imports, retry bounds, and structured output contracts). Run the configuration resolver to inspect the active project matrix:

```bash
# Standard workspace install (`npx skills add`):
node .agents/skills/claude-code-slash-commands/scripts/doctor.mjs --json

# Prompt / temporary session (`npx skills use` supporting files directory):
node "<supporting-files-dir>/scripts/doctor.mjs" --json
```

| Skill Location | Command |
|---|---|
| Workspace (`.agents/skills`) | `node .agents/skills/claude-code-slash-commands/scripts/doctor.mjs --json` |
| Temporary (`npx skills use` supporting files dir) | `node "<supporting-files-dir>/scripts/doctor.mjs" --json` |
| Cursor (`.cursor/skills`) | `node .cursor/skills/claude-code-slash-commands/scripts/doctor.mjs --json` |
| Claude Code (`.claude/skills`) | `node .claude/skills/claude-code-slash-commands/scripts/doctor.mjs --json` |

| Flag | Output |
|---|---|
| `--json` | Emit workspace configuration, `versionMatchedImports`, `schemaBindings`, and `frameworkRules` as JSON |
| `--strict` | Include strict boundary and compiler-flag compliance findings |
| `--schema` | Print resolved config file paths, path aliases, and dependency versions only |

## Activation Triggers

Apply this skill when working on tasks involving:

- `Designing`
- `Implementing`
- `Debugging`
- `Optimizing claude code slash commands workflows in Claude Code`
- `Anthropic SDK & AI Agents`

## Architecture & Design Rules

### 1. Version-Matched Imports & Boundary Contracts
- Align public imports, async APIs, and router primitives with the `versionMatchedImports` map returned by `scripts/verify-workspace.mjs`.
- Enforce `strict` and `noUncheckedIndexedAccess` compiler invariants reported under `detectedStack.typescript`.
- Validate all external inputs at module boundaries using the project's resolved validation schema library.
- Keep domain logic pure and isolate side effects behind narrow adapter interfaces.

### 2. Predictable State & Error Handling
- Return structured result objects or typed error classes rather than throwing raw strings.
- Propagate cancellation signals (`AbortSignal`) through async pipelines and I/O calls.
- Log structured context at failure boundaries without leaking secrets or tokens.
- Keep retry policies bounded with exponential backoff and jitter.

### 3. Performance & Resource Discipline
- Measure hot paths before optimizing; avoid premature micro-abstractions.
- Stream large payloads instead of buffering entire responses in memory.
- Reuse connection pools, compiled regexes, and schema validators across requests.
- Enforce explicit timeouts on every network, database, and subprocess call.

## Resolved Configuration Contract

Running `scripts/verify-workspace.mjs --json` returns the exact bindings needed to implement changes without guessing framework majors or directory conventions:

| Field | Contents |
|---|---|
| `detectedStack` | Installed package versions, runtime, package manager, router layout, and `tsconfig` flags |
| `versionMatchedImports` | Version-appropriate import specifiers and API conventions for the workspace |
| `schemaBindings` | Discovered config paths, TypeScript path aliases, ORM schema paths, and env manifests |
| `frameworkRules` | Priority-ranked engineering constraints tailored to `claude-code-slash-commands` and the detected stack |

## Verification Checklist

- [ ] Project configuration resolved via `scripts/verify-workspace.mjs --json`
- [ ] Imports and framework APIs match `versionMatchedImports` for installed package majors
- [ ] All boundary inputs validated with explicit error messages
- [ ] Async operations support timeouts and clean cancellation
- [ ] Tests pass locally with zero skipped assertions

## Reference Notes

- Primary analyzer: `tsconfig-paths-matrix` (`analyzeWorkspaceConfig`)
- Vertical: `Agentic Systems & Prompt Engineering`
- Maintainer: `claude-agents-wg`
