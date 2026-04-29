const DEFAULT_CONFIDENCE = 0.82;

export class RequirementAgent {
  constructor() {
    this.id = 'requirement-agent';
    this.name = 'Requirement Analysis Agent';
    this.role = 'Turns product intent into engineering tasks, risks, and acceptance criteria.';
  }

  async run(context) {
    const prompt = context.prompt || '';
    const themes = collectThemes(prompt);
    const goals = [
      themes.agent && 'Coordinate agent roles across the full SDLC instead of one-shot code completion.',
      themes.repository && 'Build repository-aware code understanding from file trees, tests, and historical context.',
      themes.review && 'Introduce review checks for regressions, edge cases, security, and coverage.',
      themes.ci && 'Analyze CI logs and convert failures into concrete repair actions.',
      'Keep every recommendation traceable to the original requirement and repository evidence.'
    ].filter(Boolean);

    const tasks = [
      task('Define the SDLC workflow contract', 'Specify inputs, outputs, confidence, and artifacts for each agent.'),
      task('Implement multi-agent orchestration', 'Run requirement, code understanding, implementation, review, and CI stages as a pipeline.'),
      task('Expose a developer console', 'Let users submit product requests, repository snapshots, and CI logs from a browser.'),
      task('Persist runs for review', 'Store projects and agent outputs locally so teams can compare decisions over time.'),
      task('Add tests around orchestration', 'Validate that all required agents produce stable, inspectable output.')
    ];

    return {
      agentId: this.id,
      agentName: this.name,
      role: this.role,
      status: 'completed',
      confidence: DEFAULT_CONFIDENCE,
      summary: 'The request maps to a multi-agent SDLC platform with traceable planning, code understanding, review, and CI repair loops.',
      artifacts: {
        goals,
        tasks,
        acceptanceCriteria: [
          'A user can create a project and run a complete SDLC agent workflow.',
          'Each agent returns a summary, structured artifacts, confidence, and next actions.',
          'Repository snapshots and CI logs influence the generated plan and risks.',
          'The app can run locally without third-party runtime dependencies.'
        ],
        nonGoals: [
          'The MVP does not execute arbitrary generated code.',
          'The MVP does not require an external LLM provider to demonstrate orchestration.'
        ]
      },
      nextActions: ['Attach repository context for stronger implementation guidance.', 'Connect a real LLM adapter after the workflow contract is stable.']
    };
  }
}

export class CodeUnderstandingAgent {
  constructor() {
    this.id = 'code-understanding-agent';
    this.name = 'Code Understanding Agent';
    this.role = 'Reads repository structure, tests, and source excerpts to identify implementation surfaces.';
  }

  async run(context) {
    const snapshot = context.repositorySnapshot || '';
    const files = parseSnapshotFiles(snapshot);
    const sourceFiles = files.filter((file) => isSourceFile(file.path));
    const testFiles = files.filter((file) => isTestFile(file.path));
    const modules = groupByTopLevelDirectory(sourceFiles);
    const signals = collectRepositorySignals(snapshot);

    return {
      agentId: this.id,
      agentName: this.name,
      role: this.role,
      status: 'completed',
      confidence: files.length ? 0.78 : 0.58,
      summary: files.length
        ? `The repository snapshot includes ${files.length} files, ${sourceFiles.length} source files, and ${testFiles.length} test files.`
        : 'No repository snapshot was provided, so implementation guidance is based on the product request.',
      artifacts: {
        filesAnalyzed: files.slice(0, 40),
        modules,
        testCoverageSignals: {
          testFileCount: testFiles.length,
          hasTests: testFiles.length > 0,
          suggestedGap: testFiles.length ? 'Extend nearby tests for the touched workflow.' : 'Add smoke tests around the orchestration path.'
        },
        notableSignals: signals
      },
      nextActions: files.length
        ? ['Prioritize changes near the largest workflow modules.', 'Keep tests close to the modules identified above.']
        : ['Paste a repository tree or use the local scanner for sharper code understanding.']
    };
  }
}

export class ImplementationAgent {
  constructor() {
    this.id = 'implementation-agent';
    this.name = 'Implementation Agent';
    this.role = 'Transforms the plan and repository evidence into minimal implementation steps.';
  }

  async run(context) {
    const hasSnapshot = Boolean(context.repositorySnapshot);
    const implementationPlan = [
      {
        step: 'Create the orchestration layer',
        detail: 'Model every agent as a stable contract with role, summary, artifacts, confidence, and next actions.',
        expectedFiles: ['src/core/agents.js', 'src/core/orchestrator.js']
      },
      {
        step: 'Expose workflow APIs',
        detail: 'Provide endpoints for projects, agent runs, health, and repository snapshot generation.',
        expectedFiles: ['src/server.js', 'src/core/repository-scanner.js']
      },
      {
        step: 'Build the operator console',
        detail: 'Give users a clear cockpit for requests, repository context, CI logs, and agent outputs.',
        expectedFiles: ['public/index.html', 'public/styles.css', 'public/app.js']
      },
      {
        step: 'Add validation tests',
        detail: 'Verify that all SDLC agents run and that CI failures are converted to practical fixes.',
        expectedFiles: ['test/orchestrator.test.js']
      }
    ];

    return {
      agentId: this.id,
      agentName: this.name,
      role: this.role,
      status: 'completed',
      confidence: hasSnapshot ? 0.8 : 0.7,
      summary: 'The safest MVP path is a small vertical slice: deterministic local agents, a REST API, browser console, persistence, and tests.',
      artifacts: {
        implementationPlan,
        changeStrategy: [
          'Ship a dependency-free prototype first so the product can be evaluated without infrastructure friction.',
          'Keep generated code recommendations as artifacts rather than auto-applying patches in the first release.',
          'Add provider adapters later for OpenAI, Xiaomi MiMo, or internal model gateways.'
        ],
        dataModel: {
          project: ['id', 'name', 'description', 'repositoryUrl', 'repositoryPath', 'createdAt', 'updatedAt'],
          run: ['id', 'projectId', 'prompt', 'steps', 'summary', 'createdAt']
        }
      },
      nextActions: ['Run the smoke tests.', 'Connect GitHub issue and PR events after the local workflow is stable.']
    };
  }
}

export class ReviewAgent {
  constructor() {
    this.id = 'review-agent';
    this.name = 'Review Agent';
    this.role = 'Checks implementation plans for regressions, edge cases, security, and test coverage.';
  }

  async run(context) {
    const prompt = context.prompt || '';
    const risks = [
      risk('Path traversal', 'Repository scanning must stay inside the configured workspace root.', 'high'),
      risk('Over-automation', 'The MVP should not execute arbitrary generated shell commands or patches without explicit approval.', 'high'),
      risk('Weak traceability', 'Agent recommendations should preserve their source context and confidence.', 'medium'),
      risk('CI false positives', 'Log analysis should expose confidence and avoid pretending heuristic matches are certain.', 'medium')
    ];

    if (/token|secret|key|credential/i.test(prompt)) {
      risks.push(risk('Secret handling', 'Prompts and logs may contain credentials, so future cloud sync needs redaction.', 'high'));
    }

    return {
      agentId: this.id,
      agentName: this.name,
      role: this.role,
      status: 'completed',
      confidence: 0.76,
      summary: 'The plan is feasible if the MVP keeps execution controlled, scans paths safely, and makes heuristic confidence visible.',
      artifacts: {
        risks,
        testMatrix: [
          'Workflow returns all five expected agent outputs.',
          'CI parser recognizes common failure classes.',
          'Repository scanner rejects paths outside WORKSPACE_ROOT.',
          'API returns useful validation errors for malformed requests.'
        ],
        reviewChecklist: [
          'Are agent outputs structured enough for a PR summary?',
          'Can a reviewer trace each action back to the user request?',
          'Are local files scanned with explicit limits?',
          'Does the UI make uncertainty visible instead of hiding it?'
        ]
      },
      nextActions: ['Add redaction before sending logs to external models.', 'Add integration tests for API validation.']
    };
  }
}

export class CIAgent {
  constructor() {
    this.id = 'ci-agent';
    this.name = 'CI Agent';
    this.role = 'Analyzes build and test logs, then proposes repair actions.';
  }

  async run(context) {
    const log = context.ciLog || '';
    const findings = analyzeCiLog(log);

    return {
      agentId: this.id,
      agentName: this.name,
      role: this.role,
      status: 'completed',
      confidence: log ? 0.74 : 0.5,
      summary: log
        ? `CI analysis found ${findings.length} actionable signal${findings.length === 1 ? '' : 's'}.`
        : 'No CI log was provided, so the CI agent returned a readiness checklist.',
      artifacts: {
        findings,
        fallbackChecklist: [
          'Run the unit test suite before opening a PR.',
          'Capture failing command, stack trace, and changed files in the PR body.',
          'Prefer the smallest fix that makes the failing check pass.'
        ]
      },
      nextActions: findings.length
        ? findings.map((finding) => finding.repair)
        : ['Paste CI logs after the first failing run to get targeted repair guidance.']
    };
  }
}

export function analyzeCiLog(log) {
  if (!log || !log.trim()) {
    return [];
  }

  const rules = [
    {
      label: 'Missing dependency',
      pattern: /(cannot find module|module not found|no module named|err_module_not_found)/i,
      repair: 'Install or restore the missing dependency, then verify import paths and package lock changes.'
    },
    {
      label: 'Assertion failure',
      pattern: /(assertionerror|expected .* received|should equal|test failed)/i,
      repair: 'Reproduce the failing test locally, inspect the expected behavior, and update code before changing assertions.'
    },
    {
      label: 'Type or lint failure',
      pattern: /(typeerror|ts\d{4}|eslint|prettier|lint failed)/i,
      repair: 'Fix the reported type or style violation at the source line, then rerun the same check.'
    },
    {
      label: 'Port conflict',
      pattern: /(eaddrinuse|address already in use|port .* already)/i,
      repair: 'Use a free test port or ensure the previous dev server is stopped before the check starts.'
    },
    {
      label: 'Timeout',
      pattern: /(timeout|timed out|exceeded .*ms)/i,
      repair: 'Identify the slow operation, mock external calls in tests, or increase timeout only when the latency is expected.'
    },
    {
      label: 'Build failure',
      pattern: /(build failed|compilation failed|failed to compile|syntaxerror)/i,
      repair: 'Start at the first compiler error, because later errors are often cascading noise.'
    }
  ];

  const findings = rules
    .filter((rule) => rule.pattern.test(log))
    .map((rule) => ({
      label: rule.label,
      repair: rule.repair,
      evidence: firstMatchingLine(log, rule.pattern)
    }));

  if (!findings.length && /error|fail|fatal/i.test(log)) {
    findings.push({
      label: 'Unclassified failure',
      repair: 'Extract the first failing command and stack trace, then map the failure to the changed files.',
      evidence: firstMatchingLine(log, /error|fail|fatal/i)
    });
  }

  return findings;
}

function collectThemes(prompt) {
  return {
    agent: /agent|multi-agent|workflow|orchestrat/i.test(prompt),
    repository: /repo|repository|codebase|file|test|pr|pull request/i.test(prompt),
    review: /review|risk|security|coverage|regression/i.test(prompt),
    ci: /\bci\b|build|pipeline|log|failure|check/i.test(prompt)
  };
}

function task(title, detail) {
  return { title, detail };
}

function risk(title, detail, severity) {
  return { title, detail, severity };
}

function parseSnapshotFiles(snapshot) {
  const matches = [...snapshot.matchAll(/^File:\s+(.+)$/gim)];
  return matches.map((match) => ({
    path: match[1].trim()
  }));
}

function isSourceFile(path) {
  return /\.(js|mjs|cjs|ts|tsx|jsx|py|go|rs|java|cs|rb|php|swift|kt)$/i.test(path);
}

function isTestFile(path) {
  return /(^|[\\/.])(test|tests|spec|__tests__)([\\/.]|$)|\.(test|spec)\./i.test(path);
}

function groupByTopLevelDirectory(files) {
  const groups = new Map();
  for (const file of files) {
    const [first] = file.path.split(/[\\/]/);
    const key = first || '.';
    groups.set(key, (groups.get(key) || 0) + 1);
  }
  return [...groups.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, fileCount]) => ({ name, fileCount }));
}

function collectRepositorySignals(snapshot) {
  if (!snapshot) {
    return [];
  }

  const signals = [];
  const patterns = [
    ['TODO or FIXME markers', /todo|fixme/i],
    ['Authentication or authorization code', /auth|token|permission|credential/i],
    ['Error handling paths', /throw new|catch\s*\(|error/i],
    ['Database or persistence layer', /database|sqlite|postgres|mysql|store|repository/i],
    ['API or routing layer', /router|endpoint|controller|handler|server/i]
  ];

  for (const [label, pattern] of patterns) {
    const count = (snapshot.match(new RegExp(pattern.source, `${pattern.flags}g`)) || []).length;
    if (count > 0) {
      signals.push({ label, count });
    }
  }

  return signals;
}

function firstMatchingLine(log, pattern) {
  return log
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => pattern.test(line)) || '';
}
