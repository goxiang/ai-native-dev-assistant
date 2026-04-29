import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createOrchestrator, InputValidationError } from './core/orchestrator.js';
import { createRepositorySnapshot } from './core/repository-scanner.js';
import { createStore } from './core/store.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const publicDir = resolve(__dirname, '..', 'public');
const port = Number(process.env.PORT || 4173);
const store = createStore();
const orchestrator = createOrchestrator();

const server = createServer(async (request, response) => {
  try {
    if (request.url?.startsWith('/api/')) {
      await handleApi(request, response);
      return;
    }

    await serveStatic(request, response);
  } catch (error) {
    sendError(response, error);
  }
});

server.listen(port, () => {
  console.log(`AI Native Dev Assistant listening on http://localhost:${port}`);
});

async function handleApi(request, response) {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);

  if (request.method === 'GET' && url.pathname === '/api/health') {
    sendJson(response, {
      ok: true,
      app: 'ai-native-dev-assistant',
      agents: orchestrator.agents.map((agent) => ({
        id: agent.id,
        name: agent.name,
        role: agent.role
      }))
    });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/projects') {
    sendJson(response, { projects: await store.listProjects() });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/projects') {
    const body = await readJson(request);
    const project = await store.createProject(body);
    sendJson(response, { project }, 201);
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/runs') {
    sendJson(response, { runs: await store.listRuns() });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/runs') {
    const body = await readJson(request);
    const run = await orchestrator.runWorkflow(body);
    const persisted = await store.createRun(run);
    sendJson(response, { run: persisted }, 201);
    return;
  }

  const runMatch = url.pathname.match(/^\/api\/runs\/([^/]+)$/);
  if (request.method === 'GET' && runMatch) {
    const run = await store.getRun(runMatch[1]);
    if (!run) {
      sendJson(response, { error: 'Run not found.' }, 404);
      return;
    }
    sendJson(response, { run });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/repository-snapshot') {
    const body = await readJson(request);
    const snapshot = await createRepositorySnapshot(body.path || '.', {
      workspaceRoot: process.env.WORKSPACE_ROOT || '.'
    });
    sendJson(response, snapshot, 201);
    return;
  }

  sendJson(response, { error: 'Not found.' }, 404);
}

async function serveStatic(request, response) {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  const candidate = normalize(join(publicDir, pathname));

  if (!isInsideDirectory(candidate, publicDir)) {
    sendJson(response, { error: 'Invalid path.' }, 400);
    return;
  }

  try {
    const content = await readFile(candidate);
    response.writeHead(200, {
      'Content-Type': contentType(candidate),
      'Cache-Control': 'no-store'
    });
    response.end(content);
  } catch (error) {
    if (error.code === 'ENOENT') {
      response.writeHead(302, { Location: '/' });
      response.end();
      return;
    }
    throw error;
  }
}

async function readJson(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1_000_000) {
      const error = new Error('Request body is too large.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  if (!chunks.length) {
    return {};
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new InputValidationError('Request body must be valid JSON.');
  }
}

function sendJson(response, data, statusCode = 200) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  response.end(JSON.stringify(data, null, 2));
}

function sendError(response, error) {
  const statusCode = error.statusCode || 500;
  sendJson(response, {
    error: statusCode === 500 ? 'Internal server error.' : error.message,
    details: process.env.NODE_ENV === 'development' ? error.stack : undefined
  }, statusCode);
}

function contentType(path) {
  const types = {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml'
  };
  return types[extname(path).toLowerCase()] || 'text/plain; charset=utf-8';
}

function isInsideDirectory(candidate, root) {
  const rootWithSeparator = root.endsWith(sep) ? root : `${root}${sep}`;
  return candidate === root || candidate.startsWith(rootWithSeparator);
}
