import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeCiLog } from '../src/core/agents.js';
import { createOrchestrator } from '../src/core/orchestrator.js';

test('workflow returns all five SDLC agents', async () => {
  const orchestrator = createOrchestrator();
  const run = await orchestrator.runWorkflow({
    prompt: 'Build a multi-agent SDLC assistant with review and CI repair.',
    repositorySnapshot: [
      'File: src/core/orchestrator.js',
      'Bytes: 100',
      '---',
      'export function createOrchestrator() {}',
      'File: test/orchestrator.test.js',
      'Bytes: 100',
      '---',
      'test("workflow", () => {})'
    ].join('\n'),
    ciLog: 'AssertionError: expected workflow to include review-agent'
  });

  assert.equal(run.steps.length, 5);
  assert.deepEqual(run.steps.map((step) => step.agentId), [
    'requirement-agent',
    'code-understanding-agent',
    'implementation-agent',
    'review-agent',
    'ci-agent'
  ]);
  assert.equal(run.summary.headline, 'Multi-agent SDLC workflow completed.');
});

test('CI log analyzer extracts common failure classes', () => {
  const findings = analyzeCiLog([
    'Error: Cannot find module "./missing.js"',
    'AssertionError: expected true to equal false',
    'Build failed with exit code 1'
  ].join('\n'));

  assert.ok(findings.some((finding) => finding.label === 'Missing dependency'));
  assert.ok(findings.some((finding) => finding.label === 'Assertion failure'));
  assert.ok(findings.some((finding) => finding.label === 'Build failure'));
});

test('workflow validates prompt length', async () => {
  const orchestrator = createOrchestrator();
  await assert.rejects(
    () => orchestrator.runWorkflow({ prompt: 'short' }),
    /Prompt must be at least 10 characters/
  );
});
