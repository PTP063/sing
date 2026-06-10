import { performance } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { Container } from '../src/models/Container.js';
import { treeService } from '../src/services/treeService.js';

const TARGET_MS = 50;
const ITERATIONS = Number(process.env.BENCHMARK_ITERATIONS) || 25;

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

async function timeCall(label, fn) {
  const samples = [];

  for (let i = 0; i < ITERATIONS; i += 1) {
    const started = performance.now();
    await fn();
    samples.push(performance.now() - started);
  }

  const summary = {
    label,
    iterations: ITERATIONS,
    minMs: Number(Math.min(...samples).toFixed(3)),
    maxMs: Number(Math.max(...samples).toFixed(3)),
    avgMs: Number((samples.reduce((sum, value) => sum + value, 0) / samples.length).toFixed(3)),
    p50Ms: Number(percentile(samples, 50).toFixed(3)),
    p95Ms: Number(percentile(samples, 95).toFixed(3)),
    underTargetPct: Number(((samples.filter((value) => value < TARGET_MS).length / samples.length) * 100).toFixed(1)),
    targetMs: TARGET_MS,
  };

  return summary;
}

async function main() {
  await connectDatabase();

  const container = await Container.findOne({ slug: 'massive-benchmark-container' }).lean();
  if (!container) {
    throw new Error('Benchmark container not found. Run `npm run seed` first.');
  }

  const sampleNode = await treeService.getNodeByPath(container._id, '/root/dir-00025');
  const deepPath = sampleNode?.path || '/root/dir-00001';

  const scenarios = [
    await timeCall('children@root', () => treeService.getChildren(container._id, '/root')),
    await timeCall('node@path', () => treeService.getNodeByPath(container._id, deepPath)),
    await timeCall('subtree depth=1', () => treeService.getSubtree(container._id, '/root', { maxDepth: 1 })),
    await timeCall('subtree depth=2', () => treeService.getSubtree(container._id, '/root', { maxDepth: 2 })),
    await timeCall('ancestors@deep', () => treeService.getAncestors(container._id, deepPath)),
    await timeCall('search dir-050', () => treeService.searchNodes(container._id, { query: 'dir-050', limit: 20 })),
  ];

  const report = {
    generatedAt: new Date().toISOString(),
    containerId: String(container._id),
    totalDirectories: container.metadata?.totalDirectories ?? null,
    totalNodes: container.metadata?.totalNodes ?? null,
    targetMs: TARGET_MS,
    scenarios,
  };

  console.table(scenarios.map(({ label, p50Ms, p95Ms, avgMs, underTargetPct }) => ({
    scenario: label,
    p50Ms,
    p95Ms,
    avgMs,
    underTargetPct: `${underTargetPct}%`,
  })));

  writeFileSync('.benchmark-results.json', JSON.stringify(report, null, 2));
  console.log('\nWrote .benchmark-results.json');

  await disconnectDatabase();
}

main().catch(async (error) => {
  console.error('Benchmark failed:', error);
  await disconnectDatabase();
  process.exit(1);
});
