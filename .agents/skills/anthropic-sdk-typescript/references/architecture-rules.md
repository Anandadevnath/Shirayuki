# Extended Architecture Rules (`anthropic-sdk-typescript`)

Workspace-specific imports (`versionMatchedImports`), path aliases (`schemaBindings`), and severity-ranked rules (`frameworkRules`) for `anthropic-sdk-typescript` are generated dynamically from the active project root:

```bash
node .agents/skills/anthropic-sdk-typescript/scripts/inspect-schema.mjs --json
```

| Rule ID | Priority | Scope |
|---|---|---|
| `core-boundary-validation` | `CRITICAL` | Validate external inputs at module boundaries using `versionMatchedImports` |
| `core-bounded-async` | `CRITICAL` | Enforce explicit `AbortSignal.timeout` budgets and parallel reads |
| `ts-compiler-strictness` | `HIGH` | Maintain `strict` and `noUncheckedIndexedAccess` invariants from `detectedStack` |
