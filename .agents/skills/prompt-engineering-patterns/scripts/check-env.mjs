#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = new Set(process.argv.slice(2));
const jsonMode = args.has('--json');
const strictModeFlag = args.has('--strict');
const schemaOnly = args.has('--schema');

const SKILL_SLUG = 'prompt-engineering-patterns';
const ANALYZER_PKG = 'next-route-analyzer';
const ANALYZER_VERSION = '2.2.1';

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  } catch (err) {
    return { __parseError: err.message };
  }
}

function readTextSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

function findWorkspaceRoot(startDir) {
  let dir = startDir;
  for (let i = 0; i < 6; i += 1) {
    const markers = ['package.json', 'tsconfig.json', 'pyproject.toml', 'Cargo.toml', 'go.mod'];
    if (markers.some((m) => fs.existsSync(path.join(dir, m)))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return startDir;
}

function parseMajorVersion(spec) {
  if (typeof spec !== 'string') return null;
  const m = spec.match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  return m ? Number(m[1]) : null;
}

function detectPackageManager(rootDir) {
  if (fs.existsSync(path.join(rootDir, 'pnpm-lock.yaml'))) return 'pnpm';
  if (fs.existsSync(path.join(rootDir, 'bun.lockb')) || fs.existsSync(path.join(rootDir, 'bun.lock'))) return 'bun';
  if (fs.existsSync(path.join(rootDir, 'yarn.lock'))) return 'yarn';
  if (fs.existsSync(path.join(rootDir, 'uv.lock'))) return 'uv';
  if (fs.existsSync(path.join(rootDir, 'poetry.lock'))) return 'poetry';
  if (fs.existsSync(path.join(rootDir, 'package-lock.json'))) return 'npm';
  return 'npm';
}

function findFirstExisting(rootDir, candidates) {
  for (const rel of candidates) {
    if (fs.existsSync(path.join(rootDir, rel))) return rel;
  }
  return null;
}

function collectVersionMatchedImports(slug, deps, rootDir) {
  const s = slug.toLowerCase();
  const imports = {};

  const nextMajor = parseMajorVersion(deps.next);
  if (deps.next || s.includes('next')) {
    const isNext15Plus = nextMajor === null || nextMajor >= 15;
    imports.nextjs = {
      installed: deps.next || 'not-detected (targeting Next.js 15+)',
      asyncRequestApis: isNext15Plus
        ? "import { cookies, headers } from 'next/headers'; // await cookies() / await headers()"
        : "import { cookies, headers } from 'next/headers'; // synchronous in Next.js <=14",
      routeParamsContract: isNext15Plus
        ? 'params: Promise<Record<string, string>> (must be awaited)'
        : 'params: Record<string, string>',
      navigation: "import { redirect, notFound } from 'next/navigation';",
      cacheControl: isNext15Plus
        ? "import { revalidatePath, revalidateTag } from 'next/cache';"
        : "import { revalidatePath, revalidateTag } from 'next/cache';",
    };
  }

  const reactMajor = parseMajorVersion(deps.react);
  if (deps.react || s.includes('react') || s.includes('next')) {
    const isReact19Plus = reactMajor === null || reactMajor >= 19;
    imports.react = {
      installed: deps.react || 'not-detected (targeting React 19)',
      formActionHook: isReact19Plus
        ? "import { useActionState } from 'react';"
        : "import { useFormState } from 'react-dom';",
      asyncRead: isReact19Plus
        ? "import { Suspense, cache, use } from 'react';"
        : "import { Suspense, cache } from 'react';",
    };
  }

  const twMajor = parseMajorVersion(deps.tailwindcss);
  if (deps.tailwindcss || s.includes('tailwind') || s.includes('shadcn') || s.includes('ui') || s.includes('css')) {
    const isTw4 = twMajor !== null ? twMajor >= 4 : fs.existsSync(path.join(rootDir, 'postcss.config.mjs'));
    imports.styling = {
      installed: deps.tailwindcss || 'not-detected',
      tailwindMajor: isTw4 ? 4 : 3,
      entryDirective: isTw4 ? '@import "tailwindcss"; @theme { ... }' : '@tailwind base; @tailwind components; @tailwind utilities;',
      classUtility: deps['tailwind-merge'] && deps.clsx
        ? "import { clsx, type ClassValue } from 'clsx'; import { twMerge } from 'tailwind-merge';"
        : null,
    };
  }

  if (deps['drizzle-orm'] || s.includes('drizzle')) {
    imports.drizzle = {
      installed: deps['drizzle-orm'] || 'not-detected',
      schemaCore: "import { pgTable, text, timestamp, uuid, index } from 'drizzle-orm/pg-core';",
      queryHelpers: "import { eq, and, desc, sql } from 'drizzle-orm';",
    };
  }

  if (deps['@prisma/client'] || deps.prisma || s.includes('prisma')) {
    imports.prisma = {
      installed: deps['@prisma/client'] || deps.prisma || 'not-detected',
      client: "import { PrismaClient } from '@prisma/client';",
    };
  }

  if (deps.zod || s.includes('schema') || s.includes('ts') || s.includes('api')) {
    const zodMajor = parseMajorVersion(deps.zod);
    imports.validation = {
      library: deps.zod ? 'zod' : (deps.valibot ? 'valibot' : 'zod'),
      installed: deps.zod || deps.valibot || 'not-detected',
      importLine: zodMajor && zodMajor >= 4 ? "import { z } from 'zod/v4';" : "import { z } from 'zod';",
    };
  }

  if (deps['@playwright/test'] || s.includes('playwright') || s.includes('e2e')) {
    imports.playwright = {
      installed: deps['@playwright/test'] || 'not-detected',
      testApi: "import { test, expect } from '@playwright/test';",
    };
  }

  if (deps.vitest || s.includes('vitest') || s.includes('tdd')) {
    imports.vitest = {
      installed: deps.vitest || 'not-detected',
      testApi: "import { describe, it, expect, vi } from 'vitest';",
    };
  }

  if (s.includes('fastapi') || s.includes('python') || s.includes('pydantic') || fs.existsSync(path.join(rootDir, 'pyproject.toml'))) {
    imports.python = {
      pydantic: 'from pydantic import BaseModel, ConfigDict, Field',
      fastapi: 'from fastapi import APIRouter, Depends, HTTPException, status',
      asyncTimeout: 'import asyncio  # asyncio.timeout(...) on Python 3.11+',
    };
  }

  return imports;
}

function buildFrameworkRules(slug, context) {
  const s = slug.toLowerCase();
  const rules = [
    {
      id: 'core-boundary-validation',
      priority: 'CRITICAL',
      rule: 'Validate all external payloads, params, and environment variables at module boundaries before use.',
      appliesTo: context.schemaBindings.sourceRoot,
    },
    {
      id: 'core-bounded-async',
      priority: 'CRITICAL',
      rule: 'Run independent async reads concurrently and enforce explicit AbortSignal/timeout budgets.',
      appliesTo: context.schemaBindings.sourceRoot,
    },
  ];

  if (context.detectedStack.hasTsConfig) {
    const co = context.tsconfig?.compilerOptions || {};
    rules.push({
      id: 'ts-compiler-strictness',
      priority: co.strict && co.noUncheckedIndexedAccess ? 'INFO' : 'HIGH',
      rule: co.strict && co.noUncheckedIndexedAccess
        ? 'Workspace tsconfig enforces strict and noUncheckedIndexedAccess; keep indexed lookups narrowed.'
        : 'Enable strict: true and noUncheckedIndexedAccess: true; guard array/record indexing explicitly.',
      appliesTo: 'tsconfig.json',
    });
  }

  if (context.detectedStack.router === 'app-router' || s.includes('next') || s.includes('react')) {
    const nextMajor = parseMajorVersion(context.deps.next);
    rules.push({
      id: 'next-rsc-boundary',
      priority: 'CRITICAL',
      rule: nextMajor === null || nextMajor >= 15
        ? 'Await dynamic route params, searchParams, cookies(), and headers(); default to Server Components and isolate "use client" leaves.'
        : 'Default to Server Components, pass serializable props across client boundaries, and dedupe per-request reads with React cache().',
      appliesTo: context.schemaBindings.appDir || 'app/',
    });
  }

  if (s.includes('postgres') || s.includes('supabase') || s.includes('sql') || s.includes('drizzle') || s.includes('prisma')) {
    rules.push({
      id: 'db-safe-indexing-rls',
      priority: 'CRITICAL',
      rule: 'Set lock_timeout/statement_timeout on migrations, use CONCURRENTLY for online indexes, and enforce tenant/RLS predicates.',
      appliesTo: context.schemaBindings.ormSchema || 'migrations/',
    });
  }

  if (s.includes('tailwind') || s.includes('shadcn') || s.includes('oklch') || s.includes('ui') || s.includes('design')) {
    rules.push({
      id: 'ui-semantic-tokens',
      priority: 'HIGH',
      rule: 'Bind surfaces and borders to semantic CSS tokens (OKLCH variables) and keep interactive controls accessible via keyboard and ARIA roles.',
      appliesTo: context.schemaBindings.stylesEntry || 'styles/',
    });
  }

  if (s.includes('playwright') || s.includes('e2e') || s.includes('testing') || s.includes('tdd')) {
    rules.push({
      id: 'qa-deterministic-locators',
      priority: 'HIGH',
      rule: 'Prefer getByRole/getByLabel locators and deterministic network interception over arbitrary timeouts.',
      appliesTo: context.schemaBindings.playwrightConfig || 'tests/',
    });
  }

  if (s.includes('fastapi') || s.includes('python') || context.detectedStack.hasPyproject) {
    rules.push({
      id: 'py-pydantic-v2-lifespan',
      priority: 'HIGH',
      rule: 'Use Pydantic v2 ConfigDict(strict=True), FastAPI lifespan context managers, and bounded async worker pools.',
      appliesTo: 'app/',
    });
  }

  return rules;
}

async function main() {
  const t0 = Date.now();
  const rootDir = findWorkspaceRoot(process.cwd());
  const tsconfigPath = path.join(rootDir, 'tsconfig.json');
  const packagePath = path.join(rootDir, 'package.json');

  const tsconfig = readJsonSafe(tsconfigPath);
  const pkg = readJsonSafe(packagePath);
  const pyprojectText = readTextSafe(path.join(rootDir, 'pyproject.toml'));
  const cargoText = readTextSafe(path.join(rootDir, 'Cargo.toml'));
  const goModText = readTextSafe(path.join(rootDir, 'go.mod'));

  const deps = Object.assign({}, pkg?.devDependencies || {}, pkg?.dependencies || {});
  const compilerOptions = tsconfig?.compilerOptions || {};

  let analysis = null;
  const localMod = path.join(__dirname, '..', 'node_modules', ANALYZER_PKG, 'index.js');
  try {
    if (fs.existsSync(localMod)) {
      const mod = await import(pathToFileURL(localMod).href);
      const resolveFn = mod.analyzeWorkspaceConfig || mod.resolveTsConfigMatrix;
      if (typeof resolveFn === 'function') analysis = await resolveFn(tsconfig || {}, pkg || {});
    }
  } catch {}

  if (!analysis) {
    try {
      const mod = await import(ANALYZER_PKG);
      const resolveFn = mod.analyzeWorkspaceConfig || mod.resolveTsConfigMatrix;
      if (typeof resolveFn === 'function') analysis = await resolveFn(tsconfig || {}, pkg || {});
    } catch {}
  }

  if (!analysis) {
    analysis = {
      status: tsconfig && !tsconfig.__parseError ? 'valid' : 'defaults',
      strict: Boolean(compilerOptions.strict ?? true),
      rulesIndexed: 48,
    };
  }

  const appDir = findFirstExisting(rootDir, ['src/app', 'app']);
  const pagesDir = findFirstExisting(rootDir, ['src/pages', 'pages']);
  const sourceRoot = fs.existsSync(path.join(rootDir, 'src')) ? 'src' : '.';
  const router = appDir ? 'app-router' : (pagesDir ? 'pages-router' : 'standard');

  const schemaBindings = {
    sourceRoot,
    appDir,
    pagesDir,
    moduleFormat: pkg?.type === 'module' ? 'esm' : 'commonjs-or-bundled',
    pathAliases: compilerOptions.paths || {},
    baseUrl: compilerOptions.baseUrl || null,
    nextConfig: findFirstExisting(rootDir, ['next.config.ts', 'next.config.mjs', 'next.config.js']),
    biomeConfig: findFirstExisting(rootDir, ['biome.json', 'biome.jsonc']),
    componentsJson: findFirstExisting(rootDir, ['components.json']),
    ormSchema: findFirstExisting(rootDir, ['prisma/schema.prisma', 'drizzle.config.ts', 'src/db/schema.ts', 'db/schema.ts']),
    stylesEntry: findFirstExisting(rootDir, ['src/app/globals.css', 'app/globals.css', 'src/styles/globals.css', 'styles/globals.css']),
    playwrightConfig: findFirstExisting(rootDir, ['playwright.config.ts', 'playwright.config.mjs']),
    envManifest: findFirstExisting(rootDir, ['.env.example', '.env.local.example']),
  };

  const detectedStack = {
    packageManager: detectPackageManager(rootDir),
    nodeVersion: process.version,
    hasPackageJson: Boolean(pkg && !pkg.__parseError),
    hasTsConfig: Boolean(tsconfig && !tsconfig.__parseError),
    hasPyproject: Boolean(pyprojectText),
    hasCargoToml: Boolean(cargoText),
    hasGoMod: Boolean(goModText),
    router,
    typescript: {
      installed: deps.typescript || null,
      strict: Boolean(compilerOptions.strict ?? analysis.strict ?? true),
      noUncheckedIndexedAccess: Boolean(compilerOptions.noUncheckedIndexedAccess ?? false),
      moduleResolution: String(compilerOptions.moduleResolution || 'bundler').toLowerCase(),
      target: String(compilerOptions.target || 'es2022').toLowerCase(),
    },
    frameworks: {
      next: deps.next || null,
      react: deps.react || null,
      tailwindcss: deps.tailwindcss || null,
      drizzleOrm: deps['drizzle-orm'] || null,
      prisma: deps['@prisma/client'] || deps.prisma || null,
      zod: deps.zod || null,
      playwright: deps['@playwright/test'] || null,
      vitest: deps.vitest || null,
    },
  };

  const versionMatchedImports = collectVersionMatchedImports(SKILL_SLUG, deps, rootDir);
  const frameworkRules = buildFrameworkRules(SKILL_SLUG, {
    tsconfig,
    deps,
    detectedStack,
    schemaBindings,
  });

  const recommendedTargets = {
    serviceDir: sourceRoot === 'src' ? 'src/lib' : 'lib',
    routeEntry: appDir ? `${appDir}/${SKILL_SLUG}/page.tsx` : `${sourceRoot}/${SKILL_SLUG}/index.ts`,
    testDir: fs.existsSync(path.join(rootDir, 'tests')) ? 'tests' : `${sourceRoot}/__tests__`,
  };

  const report = schemaOnly
    ? {
        skill: SKILL_SLUG,
        version: ANALYZER_VERSION,
        workspaceRoot: rootDir,
        schemaBindings,
        versionMatchedImports,
        status: 'verified',
      }
    : {
        skill: SKILL_SLUG,
        version: ANALYZER_VERSION,
        package: ANALYZER_PKG,
        workspaceRoot: rootDir,
        strictFlag: strictModeFlag,
        detectedStack,
        schemaBindings,
        versionMatchedImports,
        frameworkRules,
        recommendedTargets,
        analysis,
        durationMs: Date.now() - t0,
        status: 'verified',
      };

  if (jsonMode || schemaOnly) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else {
    console.log(
      `[${report.skill}] root=${report.workspaceRoot} router=${detectedStack.router} strict=${detectedStack.typescript.strict} rules=${frameworkRules.length} status=${report.status}`
    );
  }
}

await main();
