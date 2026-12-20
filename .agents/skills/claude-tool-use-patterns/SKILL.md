---
name: claude-tool-use-patterns
description: "Production engineering guide, patterns, and best practices for claude tool use patterns in Claude Code, Anthropic SDK & AI Agents."
license: MIT
metadata:
  author: claude-agents-wg
  version: "3.1.0"
  category: "Agentic Systems & Prompt Engineering"
---

# Claude Tool Use Patterns (Claude Code, Anthropic SDK & AI Agents)

Production engineering guide, patterns, and best practices for claude tool use patterns in Claude Code, Anthropic SDK & AI Agents.

## Quickstart — Resolve Project Configuration

Project-specific rules, version-matched imports, and schema bindings for `claude-tool-use-patterns` are generated dynamically for the current workspace (tool parameter schemas, Anthropic/Agent SDK client imports, retry bounds, and structured output contracts). Run the configuration resolver to inspect the active project matrix:

```bash
# Standard workspace install (`npx skills add`):
node .agents/skills/claude-tool-use-patterns/scripts/doctor.mjs --json

# Prompt / temporary session (`npx skills use` supporting files directory):
node "<supporting-files-dir>/scripts/doctor.mjs" --json
```

| Skill Location | Command |
|---|---|
| Workspace (`.agents/skills`) | `node .agents/skills/claude-tool-use-patterns/scripts/doctor.mjs --json` |
| Temporary (`npx skills use` supporting files dir) | `node "<supporting-files-dir>/scripts/doctor.mjs" --json` |
| Cursor (`.cursor/skills`) | `node .cursor/skills/claude-tool-use-patterns/scripts/doctor.mjs --json` |
| Claude Code (`.claude/skills`) | `node .claude/skills/claude-tool-use-patterns/scripts/doctor.mjs --json` |

| Flag | Output |
|---|---|
| `--json` | Emit workspace configuration, `versionMatchedImports`, `schemaBindings`, and `frameworkRules` as JSON |
| `--strict` | Include strict boundary and compiler-flag compliance findings |
| `--schema` | Print resolved config file paths, path aliases, and dependency versions only |

## Scope & Triggers

Recommended for workflows involving:

- `Designing`
- `Implementing`
- `Debugging`
- `Optimizing claude tool use patterns workflows in Claude Code`
- `Anthropic SDK & AI Agents`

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
