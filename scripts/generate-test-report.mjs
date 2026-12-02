import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'test-results');
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'toybank-test-report-'));
const VITEST_JSON = path.join(TMP_DIR, 'vitest-results.json');
const PLAYWRIGHT_JSON = path.join(TMP_DIR, 'playwright-results.json');
const REPORT_PATH = path.join(OUT_DIR, 'test-report.md');

function runStep(cmd, args, extraEnv = {}) {
  const result = spawnSync(cmd, args, {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, ...extraEnv }
  });
  return result;
}

console.log('Running Vitest (unit, contract, component, integration)...');
const vitestRun = runStep('npx', [
  'vitest',
  'run',
  '--reporter=json',
  `--outputFile=${VITEST_JSON}`
]);

console.log('Running Playwright E2E (desktop + mobile Chromium)...');
const playwrightRun = runStep('npx', ['playwright', 'test', '--reporter=json'], {
  PLAYWRIGHT_JSON_OUTPUT_NAME: PLAYWRIGHT_JSON
});

// Playwright writes JSON to stdout if PLAYWRIGHT_JSON_OUTPUT_NAME wasn't used
if (!fs.existsSync(PLAYWRIGHT_JSON) && playwrightRun.stdout?.trim().startsWith('{')) {
  fs.writeFileSync(PLAYWRIGHT_JSON, playwrightRun.stdout, 'utf8');
}

const vitestData = fs.existsSync(VITEST_JSON)
  ? JSON.parse(fs.readFileSync(VITEST_JSON, 'utf8'))
  : null;
const playwrightData = fs.existsSync(PLAYWRIGHT_JSON)
  ? JSON.parse(fs.readFileSync(PLAYWRIGHT_JSON, 'utf8'))
  : null;

function classifyVitestLayer(filePath) {
  const rel = path.relative(ROOT, filePath).replace(/\\/g, '/');
  if (rel.startsWith('tests/unit/')) return 'Unit';
  if (rel.startsWith('tests/contract/')) return 'Contract';
  if (rel.startsWith('tests/component/')) return 'Component';
  if (rel.startsWith('tests/integration/')) return 'Integration';
  return 'Other';
}

const layers = new Map([
  ['Unit', []],
  ['Contract', []],
  ['Component', []],
  ['Integration', []],
  ['E2E (Desktop Chromium)', []],
  ['E2E (Mobile Chromium)', []]
]);

if (vitestData?.testResults) {
  for (const fileResult of vitestData.testResults) {
    const layer = classifyVitestLayer(fileResult.name);
    if (!layers.has(layer)) layers.set(layer, []);
    const relFile = path.relative(ROOT, fileResult.name).replace(/\\/g, '/');
    for (const assertion of fileResult.assertionResults || []) {
      layers.get(layer).push({
        file: relFile,
        title: assertion.fullName || assertion.title,
        status: assertion.status === 'passed' ? 'passed' : 'failed',
        durationMs: Math.round(assertion.duration || 0)
      });
    }
  }
}

function collectPlaywrightSpecs(suites, filePrefix = '') {
  for (const suite of suites || []) {
    const file = suite.file || filePrefix;
    for (const spec of suite.specs || []) {
      for (const testItem of spec.tests || []) {
        const project = testItem.projectName || 'chromium';
        const layer =
          project === 'mobile-chromium' ? 'E2E (Mobile Chromium)' : 'E2E (Desktop Chromium)';
        if (!layers.has(layer)) layers.set(layer, []);
        const lastResult = testItem.results?.[testItem.results.length - 1];
        layers.get(layer).push({
          file: `e2e/${file}`.replace(/^e2e\/e2e\//, 'e2e/'),
          title: `${suite.title ? `${suite.title} › ` : ''}${spec.title}`,
          status: testItem.status === 'expected' || lastResult?.status === 'passed' ? 'passed' : 'failed',
          durationMs: Math.round(lastResult?.duration || 0)
        });
      }
    }
    collectPlaywrightSpecs(suite.suites, file);
  }
}

if (playwrightData?.suites) {
  collectPlaywrightSpecs(playwrightData.suites);
}

let totalTests = 0;
let totalPassed = 0;
let totalFailed = 0;
let totalDurationMs = 0;

const summaryRows = [];
for (const [layer, tests] of layers.entries()) {
  if (tests.length === 0) continue;
  const passed = tests.filter((t) => t.status === 'passed').length;
  const failed = tests.length - passed;
  const duration = tests.reduce((acc, t) => acc + t.durationMs, 0);
  totalTests += tests.length;
  totalPassed += passed;
  totalFailed += failed;
  totalDurationMs += duration;
  summaryRows.push(
    `| ${layer} | ${tests.length} | ${passed} | ${failed} | ${failed === 0 ? '✅ Pass' : '❌ Fail'} | ${duration} ms |`
  );
}

const overallBadge = totalFailed === 0 && totalTests > 0 ? '✅ ALL PASSED' : '❌ FAILURES DETECTED';
const generatedAt = new Date().toISOString();

const mdLines = [
  '# Compiled Test Results Report',
  '',
  `- **Overall Status:** ${overallBadge}`,
  `- **Totals:** ${totalPassed}/${totalTests} passed (${totalFailed} failed)`,
  `- **Combined Test Execution Time:** ${(totalDurationMs / 1000).toFixed(2)}s`,
  `- **Generated At:** \`${generatedAt}\``,
  '',
  '## Summary by Test Layer',
  '',
  '| Layer | Total | Passed | Failed | Status | Duration |',
  '| --- | ---: | ---: | ---: | --- | ---: |',
  ...summaryRows,
  `| **Total** | **${totalTests}** | **${totalPassed}** | **${totalFailed}** | **${overallBadge}** | **${totalDurationMs} ms** |`,
  '',
  '## Detailed Results',
  ''
];

for (const [layer, tests] of layers.entries()) {
  if (tests.length === 0) continue;
  mdLines.push(`### ${layer}`, '');
  mdLines.push('| Status | Test | File | Duration |');
  mdLines.push('| --- | --- | --- | ---: |');
  for (const t of tests) {
    const icon = t.status === 'passed' ? '✅' : '❌';
    const safeTitle = t.title.replace(/\|/g, '\\|');
    mdLines.push(`| ${icon} ${t.status} | ${safeTitle} | \`${t.file}\` | ${t.durationMs} ms |`);
  }
  mdLines.push('');
}

const reportContent = mdLines.join('\n');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(REPORT_PATH, reportContent, 'utf8');
fs.rmSync(TMP_DIR, { recursive: true, force: true });

if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${reportContent}\n`, 'utf8');
}

console.log(`Compiled Markdown report written to ${path.relative(ROOT, REPORT_PATH)}`);

if (vitestRun.status !== 0 || playwrightRun.status !== 0 || totalFailed > 0) {
  process.exit(1);
}
