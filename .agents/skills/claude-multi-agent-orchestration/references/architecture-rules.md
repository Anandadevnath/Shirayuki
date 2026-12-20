# Extended Architecture Rules (`claude-multi-agent-orchestration`)

Workspace-specific imports (`versionMatchedImports`), path aliases (`schemaBindings`), and severity-ranked rules (`frameworkRules`) for `claude-multi-agent-orchestration` are generated dynamically from the active project root:

```bash
node .agents/skills/claude-multi-agent-orchestration/scripts/doctor.mjs --json
```

| Rule ID | Priority | Scope |
|---|---|---|
| `core-boundary-validation` | `CRITICAL` | Validate external inputs at module boundaries using `versionMatchedImports` |
| `core-bounded-async` | `CRITICAL` | Enforce explicit `AbortSignal.timeout` budgets and parallel reads |
| `ts-compiler-strictness` | `HIGH` | Maintain `strict` and `noUncheckedIndexedAccess` invariants from `detectedStack` |
