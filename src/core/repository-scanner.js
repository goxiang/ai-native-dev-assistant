import { readdir, readFile, stat } from 'node:fs/promises';
import { relative, resolve, sep } from 'node:path';

const DEFAULT_EXCLUDES = new Set([
  '.git',
  '.local',
  'node_modules',
  'dist',
  'coverage',
  '.next',
  '.turbo',
  '__pycache__'
]);

const TEXT_EXTENSIONS = new Set([
  '.cjs',
  '.css',
  '.go',
  '.html',
  '.java',
  '.js',
  '.json',
  '.jsx',
  '.md',
  '.mjs',
  '.py',
  '.rs',
  '.ts',
  '.tsx',
  '.txt',
  '.xml',
  '.yaml',
  '.yml'
]);

export async function createRepositorySnapshot(inputPath, options = {}) {
  const workspaceRoot = resolve(options.workspaceRoot || process.env.WORKSPACE_ROOT || '.');
  const targetPath = resolve(inputPath || '.');
  assertInsideRoot(targetPath, workspaceRoot);

  const maxFiles = Number(options.maxFiles || process.env.SNAPSHOT_MAX_FILES || 80);
  const maxBytes = Number(options.maxBytes || process.env.SNAPSHOT_MAX_BYTES || 120000);
  const files = [];
  let usedBytes = 0;

  await walk(targetPath, async (filePath) => {
    if (files.length >= maxFiles || usedBytes >= maxBytes) {
      return;
    }

    const info = await stat(filePath);
    if (!info.isFile() || !isTextFile(filePath) || info.size > 60000) {
      return;
    }

    const relativePath = normalizePath(relative(targetPath, filePath));
    const raw = await readFile(filePath, 'utf8');
    const remaining = maxBytes - usedBytes;
    const excerpt = raw.slice(0, Math.max(0, Math.min(remaining, 4000)));
    usedBytes += excerpt.length;
    files.push({
      path: relativePath,
      bytes: info.size,
      excerpt
    });
  });

  return {
    root: targetPath,
    fileCount: files.length,
    byteBudgetUsed: usedBytes,
    snapshot: renderSnapshot(files)
  };
}

async function walk(dir, onFile) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (DEFAULT_EXCLUDES.has(entry.name)) {
      continue;
    }

    const nextPath = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(nextPath, onFile);
    } else if (entry.isFile()) {
      await onFile(nextPath);
    }
  }
}

function assertInsideRoot(targetPath, workspaceRoot) {
  const rootWithSeparator = workspaceRoot.endsWith(sep) ? workspaceRoot : `${workspaceRoot}${sep}`;
  if (targetPath !== workspaceRoot && !targetPath.startsWith(rootWithSeparator)) {
    const error = new Error('Repository path must be inside WORKSPACE_ROOT.');
    error.statusCode = 400;
    throw error;
  }
}

function isTextFile(path) {
  const match = path.match(/(\.[^.\\/]*)$/);
  return match ? TEXT_EXTENSIONS.has(match[1].toLowerCase()) : false;
}

function renderSnapshot(files) {
  return files
    .map((file) => [
      `File: ${file.path}`,
      `Bytes: ${file.bytes}`,
      '---',
      file.excerpt.trimEnd(),
      ''
    ].join('\n'))
    .join('\n');
}

function normalizePath(path) {
  return path.split(sep).join('/');
}
