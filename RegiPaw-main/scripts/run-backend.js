import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildJavaEnv, getCmdExecutable, resolveJava21Home } from './jdk.js';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.join(scriptsDir, '..', 'backend');
const isWin = process.platform === 'win32';
const javaHome = resolveJava21Home();
const env = buildJavaEnv(javaHome);

if (javaHome) {
  console.log(`[RegiPaw] Using JAVA_HOME=${javaHome}`);
}

const child = isWin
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

child.on('exit', (code) => {
  process.exitCode = code ?? 0;
});
