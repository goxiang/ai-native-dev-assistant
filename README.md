# AI Native Dev Assistant

An AI Native developer assistant MVP that lets agents participate in the full software delivery lifecycle instead of only doing one-shot code completion.

The platform coordinates five deterministic agents:

- Requirement Analysis Agent: turns natural language into engineering goals, tasks, and acceptance criteria.
- Code Understanding Agent: reads repository snapshots, file structure, test files, and source signals.
- Implementation Agent: proposes minimal, reviewable implementation steps.
- Review Agent: checks regression, edge-case, security, and coverage risks.
- CI Agent: parses failing logs and turns them into repair actions.

The MVP is intentionally dependency-free at runtime: it uses Node.js built-ins, a browser console, and local JSON persistence. This keeps the first version easy to run, review, and extend with real model providers later.

## Architecture

```mermaid
flowchart LR
  UI["Web console"] --> API["Node HTTP API"]
  API --> Store["Local JSON store"]
  API --> Scanner["Repository scanner"]
  API --> Orchestrator["Agent orchestrator"]
  Orchestrator --> Req["Requirement agent"]
  Orchestrator --> Code["Code understanding agent"]
  Orchestrator --> Impl["Implementation agent"]
  Orchestrator --> Review["Review agent"]
  Orchestrator --> CI["CI agent"]
```

## Quick Start

```bash
npm start
```

Open `http://localhost:4173`.

Run tests:

```bash
npm test
```

## Configuration

Copy `.env.example` to `.env` if you want to override defaults.

```bash
PORT=4173
DATA_FILE=.local/dev-assistant-db.json
WORKSPACE_ROOT=.
SNAPSHOT_MAX_FILES=80
SNAPSHOT_MAX_BYTES=120000
```

## API

Health:

```bash
curl http://localhost:4173/api/health
```

Create a project:

```bash
curl -X POST http://localhost:4173/api/projects \
  -H "Content-Type: application/json" \
  -d '{"name":"Agentic SDLC Platform","repositoryPath":"."}'
```

Run the agent workflow:

```bash
curl -X POST http://localhost:4173/api/runs \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Build a multi-agent SDLC assistant with review and CI repair.",
    "repositorySnapshot": "File: src/core/orchestrator.js\n---\nexport function createOrchestrator() {}",
    "ciLog": "AssertionError: expected workflow to include review-agent"
  }'
```

Generate a local repository snapshot:

```bash
curl -X POST http://localhost:4173/api/repository-snapshot \
  -H "Content-Type: application/json" \
  -d '{"path":"."}'
```

## Extension Points

- Add an LLM adapter that calls OpenAI, Xiaomi MiMo, or an internal model gateway.
- Add GitHub issue, PR, review comment, and check-run webhooks.
- Add patch generation with explicit human approval before any file writes.
- Add secret redaction before sending prompts, logs, or source excerpts to remote models.
- Add vector search or code graph indexing for large repositories.

## Safety Notes

- Repository scanning is constrained to `WORKSPACE_ROOT`.
- Generated implementation guidance is stored as artifacts; the MVP does not execute arbitrary generated shell commands.
- CI log analysis is heuristic and exposes confidence rather than pretending every finding is certain.
