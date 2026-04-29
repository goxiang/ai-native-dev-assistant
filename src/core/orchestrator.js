import {
  CIAgent,
  CodeUnderstandingAgent,
  ImplementationAgent,
  RequirementAgent,
  ReviewAgent
} from './agents.js';

export function createOrchestrator(options = {}) {
  const agents = options.agents || [
    new RequirementAgent(),
    new CodeUnderstandingAgent(),
    new ImplementationAgent(),
    new ReviewAgent(),
    new CIAgent()
  ];

  return {
    agents,
    async runWorkflow(input) {
      validateWorkflowInput(input);

      const context = {
        projectId: input.projectId || null,
        prompt: input.prompt.trim(),
        repositorySnapshot: input.repositorySnapshot || '',
        ciLog: input.ciLog || '',
        startedAt: new Date().toISOString(),
        previousSteps: []
      };

      const steps = [];
      for (const agent of agents) {
        const output = await agent.run({ ...context, previousSteps: steps });
        steps.push({
          ...output,
          completedAt: new Date().toISOString()
        });
      }

      return {
        projectId: context.projectId,
        prompt: context.prompt,
        repositorySnapshotIncluded: Boolean(context.repositorySnapshot),
        ciLogIncluded: Boolean(context.ciLog),
        steps,
        summary: buildExecutiveSummary(steps),
        createdAt: context.startedAt
      };
    }
  };
}

function validateWorkflowInput(input) {
  if (!input || typeof input !== 'object') {
    throw new InputValidationError('Request body must be a JSON object.');
  }

  if (!input.prompt || typeof input.prompt !== 'string' || input.prompt.trim().length < 10) {
    throw new InputValidationError('Prompt must be at least 10 characters.');
  }
}

function buildExecutiveSummary(steps) {
  const requirement = steps.find((step) => step.agentId === 'requirement-agent');
  const code = steps.find((step) => step.agentId === 'code-understanding-agent');
  const ci = steps.find((step) => step.agentId === 'ci-agent');

  return {
    headline: 'Multi-agent SDLC workflow completed.',
    decision: 'Proceed with a small, reviewable vertical slice before adding external model adapters.',
    evidence: [
      requirement?.summary,
      code?.summary,
      ci?.summary
    ].filter(Boolean),
    recommendedNextSteps: [
      'Review the generated implementation plan and risk checklist.',
      'Run the test suite and attach any CI logs to the next workflow run.',
      'Connect GitHub issue, PR, and check events once the local cockpit matches your workflow.'
    ]
  };
}

export class InputValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InputValidationError';
    this.statusCode = 400;
  }
}
