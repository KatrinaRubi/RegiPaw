import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildJavaEnv, getCmdExecutable, resolveJava21Home } from './jdk.js';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(scriptsDir, '..');
const backendDir = path.join(projectRoot, 'backend');
const viteBin = path.join(projectRoot, 'node_modules', 'vite', 'bin', 'vite.js');
const isWin = process.platform === 'win32';

function isPortListening(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function waitForPort(port, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isPortListening(port)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

const children = [];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null && child.pid != null) {
      if (isWin) {
        try {
          execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
        } catch {}
      } else {
        child.kill('SIGTERM');
      }
    }
  }
  process.exitCode = code;
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

// 1. Ensure local MySQL on :3306 is running (auto-starts XAMPP MySQL if present and stopped)
if (!(await isPortListening(3306))) {
  const xamppMysqld = 'C:\\xampp\\mysql\\bin\\mysqld.exe';
  const xamppIni = 'C:\\xampp\\mysql\\bin\\my.ini';
  if (isWin && existsSync(xamppMysqld) && existsSync(xamppIni)) {
    console.log('[RegiPaw] Starting local XAMPP MySQL on port 3306...');
    const mysqlProc = spawn(xamppMysqld, [`--defaults-file=${xamppIni}`, '--console'], {
      stdio: 'ignore',
      detached: true,
    });
    mysqlProc.unref();
    await waitForPort(3306, 10000);
  } else {
    console.warn('[RegiPaw] Warning: Port 3306 is not listening yet. Ensure MySQL (regipaw_db) is running.');
  }
}

// 2. Start Spring Boot on :8080 only if not already running (e.g., in IntelliJ IDEA)
if (await isPortListening(8080)) {
  console.log('[RegiPaw] Detected running Spring Boot backend at http://127.0.0.1:8080 — skipping duplicate startup.');
} else {
  const javaHome = resolveJava21Home();
  const env = buildJavaEnv(javaHome);
  if (javaHome) {
    console.log(`[RegiPaw] Starting Spring Boot backend (JAVA_HOME=${javaHome})...`);
  }
  const backendChild = isWin
    ? spawn(getCmdExecutable(), ['/d', '/s', '/c', 'mvnw.cmd spring-boot:run'], {
        cwd: backendDir,
        env,
        stdio: 'inherit',
      })
    : spawn('./mvnw', ['spring-boot:run'], {
        cwd: backendDir,
        env,
        stdio: 'inherit',
      });
  backendChild.on('exit', (code) => stop(code ?? 0));
  children.push(backendChild);

  await waitForPort(8080, 60000);
}

// 3. Start Vite React frontend on :5173 once Spring Boot is ready
if (!stopping) {
  const viteChild = spawn(process.execPath, [viteBin, '--host', '127.0.0.1'], {
    cwd: projectRoot,
    stdio: 'inherit',
  });
  viteChild.on('exit', (code) => stop(code ?? 0));
  children.push(viteChild);
}
