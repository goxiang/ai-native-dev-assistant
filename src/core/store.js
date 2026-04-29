import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

const DEFAULT_DB = {
  projects: [],
  runs: []
};

export function createStore(options = {}) {
  const filePath = resolve(options.filePath || process.env.DATA_FILE || '.local/dev-assistant-db.json');

  async function load() {
    try {
      const raw = await readFile(filePath, 'utf8');
      return normalizeDb(JSON.parse(raw));
    } catch (error) {
      if (error.code === 'ENOENT') {
        return structuredClone(DEFAULT_DB);
      }
      throw error;
    }
  }

  async function save(db) {
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, `${JSON.stringify(normalizeDb(db), null, 2)}\n`, 'utf8');
  }

  return {
    filePath,
    async listProjects() {
      const db = await load();
      return db.projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    async createProject(input) {
      const db = await load();
      const now = new Date().toISOString();
      const project = {
        id: randomUUID(),
        name: cleanText(input.name) || 'Untitled Project',
        description: cleanText(input.description),
        repositoryUrl: cleanText(input.repositoryUrl),
        repositoryPath: cleanText(input.repositoryPath),
        createdAt: now,
        updatedAt: now
      };
      db.projects.push(project);
      await save(db);
      return project;
    },
    async listRuns() {
      const db = await load();
      return db.runs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async getRun(id) {
      const db = await load();
      return db.runs.find((run) => run.id === id) || null;
    },
    async createRun(run) {
      const db = await load();
      const persisted = {
        ...run,
        id: run.id || randomUUID(),
        createdAt: run.createdAt || new Date().toISOString()
      };
      db.runs.push(persisted);
      await save(db);
      return persisted;
    }
  };
}

function normalizeDb(db) {
  return {
    projects: Array.isArray(db.projects) ? db.projects : [],
    runs: Array.isArray(db.runs) ? db.runs : []
  };
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}
