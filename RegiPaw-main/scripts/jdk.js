import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

function parseVersion(text) {
  const m = String(text || '').match(/version\s+"(\d+)(?:\.(\d+))?/i);
  if (!m) return 0;
  const first = Number(m[1]);
  return first === 1 ? Number(m[2] || 0) : first;
}

function majorVersionOf(javaBin) {
  const res = spawnSync(javaBin, ['-version'], { encoding: 'utf8' });
  return parseVersion(`${res.stdout || ''}\n${res.stderr || ''}`);
}

export function resolveJava21Home() {
  const exe = process.platform === 'win32' ? 'java.exe' : 'java';
  const javac = process.platform === 'win32' ? 'javac.exe' : 'javac';
  const candidates = [];

  if (process.env.JAVA_HOME) {
    candidates.push(process.env.JAVA_HOME);
  }

  if (process.platform === 'win32') {
    for (const dir of ['C:\\Program Files\\Eclipse Adoptium', 'C:\\Program Files\\Java']) {
      if (existsSync(dir)) {
        for (const entry of readdirSync(dir)) {
          candidates.push(path.join(dir, entry));
        }
      }
    }
    const jetbrainsDir = 'C:\\Program Files\\JetBrains';
    if (existsSync(jetbrainsDir)) {
      for (const entry of readdirSync(jetbrainsDir)) {
        candidates.push(path.join(jetbrainsDir, entry, 'jbr'));
      }
    }
    const userJdks = path.join(homedir(), '.jdks');
    if (existsSync(userJdks)) {
      for (const entry of readdirSync(userJdks)) {
        if (!entry.startsWith('.')) {
          candidates.push(path.join(userJdks, entry));
        }
      }
    }
  }

  let bestFallback = null;
  for (const home of candidates) {
    const javaBin = path.join(home, 'bin', exe);
    const javacBin = path.join(home, 'bin', javac);
    if (!existsSync(javaBin) || !existsSync(javacBin)) continue;
    const major = majorVersionOf(javaBin);
    if (major === 21) return home;
    if (major > 21 && !bestFallback) bestFallback = home;
  }
  return bestFallback || process.env.JAVA_HOME || '';
}

export function buildJavaEnv(javaHome, extraEnv = {}) {
  const env = { ...process.env, ...extraEnv };
  if (!javaHome) return env;

  // Preserve Windows case-insensitive Path key without creating duplicate PATH/Path keys
  const pathKeys = Object.keys(env).filter((k) => k.toLowerCase() === 'path');
  const existingPath = pathKeys.map((k) => env[k]).filter(Boolean).join(path.delimiter);
  const canonicalKey = pathKeys[0] || (process.platform === 'win32' ? 'Path' : 'PATH');
  for (const k of pathKeys) {
    if (k !== canonicalKey) delete env[k];
  }

  const sysRoot = env.SystemRoot || env.SYSTEMROOT || 'C:\\Windows';
  const basePath =
    process.platform === 'win32' && !existingPath.toLowerCase().includes('system32')
      ? `${existingPath}${path.delimiter}${path.join(sysRoot, 'System32')}${path.delimiter}${path.join(sysRoot, 'System32', 'WindowsPowerShell', 'v1.0')}`
      : existingPath;

  env.JAVA_HOME = javaHome;
  env[canonicalKey] = `${path.join(javaHome, 'bin')}${path.delimiter}${basePath}`;
  return env;
}

export function getCmdExecutable() {
  return process.env.ComSpec || process.env.COMSPEC || 'C:\\Windows\\System32\\cmd.exe';
}
