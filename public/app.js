const state = {
  projects: [],
  runs: [],
  selectedProjectId: null
};

const samplePrompt = `Build an AI Native developer assistant platform.

The platform should use multiple agents across the software delivery lifecycle:
- Requirement agent turns natural language into technical tasks.
- Code understanding agent reads repository structure, tests, and PR context.
- Implementation agent proposes minimal changes.
- Review agent checks regressions, edge cases, security, and coverage.
- CI agent reads failing logs and suggests fixes.

The MVP should be reviewable, traceable, and runnable locally.`;

const sampleCiLog = `npm test
Error: Cannot find module './core/orchestrator.js'
AssertionError: expected workflow to include review-agent
Build failed with exit code 1`;

const $ = (selector) => document.querySelector(selector);

window.addEventListener('DOMContentLoaded', async () => {
  bindEvents();
  await Promise.all([loadHealth(), loadProjects(), loadRuns()]);
  renderAll();
});

function bindEvents() {
  $('#load-sample').addEventListener('click', () => {
    $('#prompt').value = samplePrompt;
    $('#ciLog').value = sampleCiLog;
    $('#repositorySnapshot').value = [
      'File: src/core/orchestrator.js',
      'Bytes: 2480',
      '---',
      'export function createOrchestrator() { /* workflow */ }',
      '',
      'File: test/orchestrator.test.js',
      'Bytes: 920',
      '---',
      'test("workflow includes all agents", async () => {})'
    ].join('\n');
  });

  $('#project-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const project = await api('/api/projects', {
      method: 'POST',
      body: JSON.stringify(Object.fromEntries(form))
    });
    state.selectedProjectId = project.project.id;
    event.currentTarget.reset();
    await loadProjects();
    renderProjects();
  });

  $('#run-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.submitter;
    setBusy(button, true);
    try {
      const form = new FormData(event.currentTarget);
      const payload = Object.fromEntries(form);
      payload.projectId = state.selectedProjectId;
      const result = await api('/api/runs', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      state.runs = [result.run, ...state.runs.filter((run) => run.id !== result.run.id)];
      renderRuns();
    } finally {
      setBusy(button, false);
    }
  });

  $('#scan-repo').addEventListener('click', async () => {
    const project = state.projects.find((item) => item.id === state.selectedProjectId);
    const path = project?.repositoryPath || '.';
    const button = $('#scan-repo');
    setBusy(button, true);
    try {
      const result = await api('/api/repository-snapshot', {
        method: 'POST',
        body: JSON.stringify({ path })
      });
      $('#repositorySnapshot').value = result.snapshot;
    } catch (error) {
      alert(error.message);
    } finally {
      setBusy(button, false);
    }
  });

  $('#refresh-runs').addEventListener('click', async () => {
    await loadRuns();
    renderRuns();
  });
}

async function loadHealth() {
  try {
    const health = await api('/api/health');
    $('#health-pill').textContent = `${health.agents.length} agents ready`;
  } catch {
    $('#health-pill').textContent = 'Agents unavailable';
  }
}

async function loadProjects() {
  const data = await api('/api/projects');
  state.projects = data.projects;
  if (!state.selectedProjectId && state.projects.length) {
    state.selectedProjectId = state.projects[0].id;
  }
}

async function loadRuns() {
  const data = await api('/api/runs');
  state.runs = data.runs;
}

function renderAll() {
  renderProjects();
  renderRuns();
}

function renderProjects() {
  const list = $('#project-list');
  if (!state.projects.length) {
    list.innerHTML = '<div class="notice">Create a project to bind runs to a workspace. You can still run agents without one.</div>';
    return;
  }

  list.innerHTML = state.projects.map((project) => `
    <button class="mini-card" type="button" data-project-id="${escapeHtml(project.id)}">
      <strong>${escapeHtml(project.name)}</strong>
      <span>${escapeHtml(project.repositoryUrl || project.repositoryPath || 'No repository attached')}</span>
    </button>
  `).join('');

  list.querySelectorAll('[data-project-id]').forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedProjectId = button.dataset.projectId;
      renderProjects();
    });

    if (button.dataset.projectId === state.selectedProjectId) {
      button.classList.add('active');
    }
  });
}

function renderRuns() {
  const list = $('#run-list');
  if (!state.runs.length) {
    list.innerHTML = $('#empty-state').innerHTML;
    return;
  }

  list.innerHTML = state.runs.map((run) => `
    <article class="run-card">
      <header>
        <div>
          <p class="eyebrow">${formatDate(run.createdAt)}</p>
          <h3>${escapeHtml(run.summary?.headline || 'Agent workflow')}</h3>
          <p class="meta">${escapeHtml(run.summary?.decision || '')}</p>
        </div>
        <span class="pill">${run.steps?.length || 0} steps</span>
      </header>
      <div class="step-grid">
        ${(run.steps || []).map(renderStep).join('')}
      </div>
      <details class="artifact">
        <summary>Executive summary</summary>
        <pre>${escapeHtml(JSON.stringify(run.summary, null, 2))}</pre>
      </details>
    </article>
  `).join('');
}

function renderStep(step) {
  return `
    <section class="step-card">
      <p class="eyebrow">${escapeHtml(step.agentName || step.agentId)}</p>
      <h3>${Math.round((step.confidence || 0) * 100)}%</h3>
      <p>${escapeHtml(step.summary || '')}</p>
      <details>
        <summary>Artifacts</summary>
        <pre>${escapeHtml(JSON.stringify(step.artifacts || {}, null, 2))}</pre>
      </details>
    </section>
  `;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `Request failed with ${response.status}`);
  }

  return data;
}

function setBusy(button, isBusy) {
  if (!button) {
    return;
  }
  button.disabled = isBusy;
  button.dataset.originalText ||= button.textContent;
  button.textContent = isBusy ? 'Working...' : button.dataset.originalText;
}

function formatDate(value) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value));
  } catch {
    return value || '';
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
