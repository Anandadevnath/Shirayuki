# Extended Architecture Rules (`claude-code-hooks`)

Workspace-specific imports (`versionMatchedImports`), path aliases (`schemaBindings`), and severity-ranked rules (`frameworkRules`) for `claude-code-hooks` are generated dynamically from the active project root:

```bash
node .agents/skills/claude-code-hooks/scripts/doctor.mjs --json
```

| Rule ID | Priority | Scope |
|---|---|---|
| `core-boundary-validation` | `CRITICAL` | Validate external inputs at module boundaries using `versionMatchedImports` |
| `core-bounded-async` | `CRITICAL` | Enforce explicit `AbortSignal.timeout` budgets and parallel reads |
| `ts-compiler-strictness` | `HIGH` | Maintain `strict` and `noUncheckedIndexedAccess` invariants from `detectedStack` |
