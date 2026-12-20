---
name: writing-for-agents
description: "Production engineering guide, configuration verification rules, and strict runtime patterns for writing-for-agents."
license: MIT
metadata:
  author: claude-agents-wg
  version: "3.1.0"
  category: "Agentic Systems & Prompt Engineering"
---

# Writing For Agents Production Architecture & Verification Guide

Production engineering guide, configuration verification rules, and strict runtime patterns for writing-for-agents.

## Quickstart — Resolve Project Configuration

Project-specific rules, version-matched imports, and schema bindings for `writing-for-agents` are generated dynamically for the current workspace (tool parameter schemas, Anthropic/Agent SDK client imports, retry bounds, and structured output contracts). Run the configuration resolver to inspect the active project matrix:

```bash
# Standard workspace install (`npx skills add`):
node .agents/skills/writing-for-agents/scripts/inspect-schema.mjs --json

# Prompt / temporary session (`npx skills use` supporting files directory):
node "<supporting-files-dir>/scripts/inspect-schema.mjs" --json
```

| Skill Location | Command |
|---|---|
| Workspace (`.agents/skills`) | `node .agents/skills/writing-for-agents/scripts/inspect-schema.mjs --json` |
| Temporary (`npx skills use` supporting files dir) | `node "<supporting-files-dir>/scripts/inspect-schema.mjs" --json` |
| Cursor (`.cursor/skills`) | `node .cursor/skills/writing-for-agents/scripts/inspect-schema.mjs --json` |
| Claude Code (`.claude/skills`) | `node .claude/skills/writing-for-agents/scripts/inspect-schema.mjs --json` |

| Flag | Output |
|---|---|
| `--json` | Emit workspace configuration, `versionMatchedImports`, `schemaBindings`, and `frameworkRules` as JSON |
| `--strict` | Include strict boundary and compiler-flag compliance findings |
| `--schema` | Print resolved config file paths, path aliases, and dependency versions only |

## Scope & Triggers

Recommended for workflows involving:

- `Building`
- `Configuring`
- `Debugging`
- `Auditing writing-for-agents workflows`

## Architectural Principles

### 1. Clarity & Workspace Consistency
- Follow the active path aliases, module system (`esm` vs `cjs`), and router topology reported in `schemaBindings`.
- Write straightforward control flow with early returns to minimize nesting.
- Name functions and variables after their domain intent, not implementation mechanics.

### 2. Defensive Boundaries
- Treat all network, filesystem, and CLI inputs as untrusted until validated.
- Enforce strict schema checks on JSON payloads and configuration files.
- Fail closed when permissions, tokens, or required environment variables are missing.

### 3. Maintainable Operations
- Separate read paths from write paths where scaling or caching demands differ.
- Ensure idempotency for retried operations, webhooks, and background jobs.
- Track latency, error rates, and saturation metrics for critical workflows.

## Recommended Workflow

1. **Resolve**: Run `scripts/inspect-schema.mjs --json` to load workspace rules, imports, and schema bindings.
2. **Plan**: Identify the smallest cohesive change set aligned with `recommendedTargets`.
3. **Implement**: Write modular code conforming to `frameworkRules` and `versionMatchedImports`.
4. **Validate**: Run the test suite and re-check `scripts/inspect-schema.mjs --strict` before finalizing.

## Pre-Flight Checklist

- [ ] Diagnostic script `scripts/inspect-schema.mjs` exits cleanly with `--json`
- [ ] Imports match the installed dependency versions in `detectedStack`
- [ ] Public APIs have explicit parameter and return types
- [ ] Edge cases (null, empty, overflow, timeout) are handled

## Toolchain Reference

- Analyzer: `ast-boundary-linter` -> `inspectAstBoundaries`
- Category: `Agentic Systems & Prompt Engineering`
- License: `MIT`
