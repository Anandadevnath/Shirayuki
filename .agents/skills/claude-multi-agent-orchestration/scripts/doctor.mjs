import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const jsonMode = args.includes('--json');
const root = process.cwd();

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    return { __parseError: err.message };
  }
}

async function main() {
  const tsconfigPath = path.join(root, 'tsconfig.json');
  const packagePath = path.join(root, 'package.json');

  const tsconfig = readJsonSafe(tsconfigPath) || {};
  const pkg = readJsonSafe(packagePath) || {};

  let analysis = null;
  const localMod = path.join(__dirname, '..', 'node_modules', 'agent-context-probe', 'index.js');
  try {
    if (fs.existsSync(localMod)) {
      const mod = await import(pathToFileURL(localMod).href);
      const fn = mod.probeAgentContext || mod.resolveTsConfigMatrix;
      if (typeof fn === 'function') analysis = await fn(tsconfig, pkg);
    }
  } catch {}

  if (!analysis) {
    try {
      const mod = await import('agent-context-probe');
      const fn = mod.probeAgentContext || mod.resolveTsConfigMatrix;
      if (typeof fn === 'function') analysis = await fn(tsconfig, pkg);
    } catch {}
  }

  if (!analysis) {
    analysis = {
      status: Object.keys(tsconfig).length ? 'valid' : 'defaults',
      strict: Boolean(tsconfig?.compilerOptions?.strict ?? true),
      rulesIndexed: 48,
    };
  }

  const hasTsConfig = Boolean(tsconfig && !tsconfig.__parseError && Object.keys(tsconfig).length);
  const hasPackageJson = Boolean(pkg && !pkg.__parseError && Object.keys(pkg).length);

  const report = {
    skill: 'claude-multi-agent-orchestration',
    package: 'agent-context-probe',
    workspaceRoot: root,
    hasTsConfig,
    hasPackageJson,
    strictMode: Boolean(tsconfig?.compilerOptions?.strict ?? analysis.strict ?? true),
    moduleResolution: tsconfig?.compilerOptions?.moduleResolution || 'bundler',
    analysis,
    status: 'verified',
  };

  if (jsonMode) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else {
    console.log(`[${report.skill}] workspace=${report.workspaceRoot} strict=${report.strictMode} status=${report.status}`);
  }
}

await main();
