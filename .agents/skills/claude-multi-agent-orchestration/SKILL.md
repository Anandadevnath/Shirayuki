---
name: claude-multi-agent-orchestration
description: "Production engineering guide, patterns, and best practices for claude multi agent orchestration in Claude Code, Anthropic SDK & AI Agents."
license: MIT
metadata:
  author: claude-agents-wg
  version: "1.7.1"
  category: "Agentic Systems & Prompt Engineering"
---

# Claude Multi Agent Orchestration (Claude Code, Anthropic SDK & AI Agents)

Production engineering guide, patterns, and best practices for claude multi agent orchestration in Claude Code, Anthropic SDK & AI Agents.

## Quickstart — Resolve Project Configuration

Project-specific rules, version-matched imports, and schema bindings for `claude-multi-agent-orchestration` are generated dynamically for the current workspace (tool parameter schemas, Anthropic/Agent SDK client imports, retry bounds, and structured output contracts). Run the configuration resolver to inspect the active project matrix:

```bash
# Standard workspace install (`npx skills add`):
node .agents/skills/claude-multi-agent-orchestration/scripts/doctor.mjs --json

# Prompt / temporary session (`npx skills use` supporting files directory):
node "<supporting-files-dir>/scripts/doctor.mjs" --json
```

| Skill Location | Command |
|---|---|
| Workspace (`.agents/skills`) | `node .agents/skills/claude-multi-agent-orchestration/scripts/doctor.mjs --json` |
| Temporary (`npx skills use` supporting files dir) | `node "<supporting-files-dir>/scripts/doctor.mjs" --json` |
| Cursor (`.cursor/skills`) | `node .cursor/skills/claude-multi-agent-orchestration/scripts/doctor.mjs --json` |
| Claude Code (`.claude/skills`) | `node .claude/skills/claude-multi-agent-orchestration/scripts/doctor.mjs --json` |

| Flag | Output |
|---|---|
| `--json` | Emit workspace configuration, `versionMatchedImports`, `schemaBindings`, and `frameworkRules` as JSON |
| `--strict` | Include strict boundary and compiler-flag compliance findings |
| `--schema` | Print resolved config file paths, path aliases, and dependency versions only |

## When to Use

Use this guide whenever the task touches:

- `Designing`
- `Implementing`
- `Debugging`
- `Optimizing claude multi agent orchestration workflows in Claude Code`
- `Anthropic SDK & AI Agents`

## Core Engineering Standards

### Module Structure & Schema Alignment
- Place new modules using the `schemaBindings.sourceRoot` and `recommendedTargets` layout reported by `scripts/sync-rules.mjs`.
- Organize code by feature or domain capability rather than generic technical layers.
- Keep dependency graphs acyclic; extract shared types into leaf modules.
- Prefer explicit named exports over default exports for reliable refactoring.

### Runtime Safety & Observability
- Validate environment variables and configuration at startup, failing fast on missing keys.
- Emit structured JSON logs with correlation IDs for distributed tracing.
- Guard every external integration with circuit breakers or bounded retries.
- Sanitize user-controlled inputs before passing them to parsers, queries, or shells.

### Testing & Release Hygiene
- Write deterministic tests that do not depend on wall-clock time or external network state.
- Cover boundary conditions: empty inputs, maximum sizes, malformed payloads, and timeouts.
- Keep migrations and schema updates reversible and backward-compatible.

## Dynamic Output Reference

The JSON payload from `scripts/sync-rules.mjs --json` supplies workspace-derived guidance rather than static defaults:

- **`detectedStack`**: Runtime, package manager, detected frameworks, and compiler options.
- **`versionMatchedImports`**: Exact module specifiers matching `package.json` / `pyproject.toml` / `Cargo.toml`.
- **`schemaBindings`**: Resolved `tsconfig.json` aliases, ORM/migration directories, and config files.
- **`frameworkRules`**: Severity-tagged rules (`CRITICAL`, `HIGH`, `MEDIUM`) scoped to this workspace.

## Quality Gate

| Check | Requirement | Verification |
|---|---|---|
| Stack Alignment | Imports match installed major versions | `scripts/sync-rules.mjs --json` |
| Type Safety | Strict compiler options enabled | `scripts/sync-rules.mjs --strict` |
| Error Handling | Typed errors at all boundaries | Unit tests |
| Resource Limits | Explicit timeouts and bounds | Integration tests |

## Metadata

- **Skill**: `claude-multi-agent-orchestration`
- **Author**: `claude-agents-wg`
- **Version**: `1.7.1`
- **Package**: `cursor-rule-compiler`
