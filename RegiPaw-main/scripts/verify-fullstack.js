import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildJavaEnv, getCmdExecutable, resolveJava21Home } from './jdk.js';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(scriptsDir, '..');
const backendDir = path.join(projectRoot, 'backend');
const viteBin = path.join(projectRoot, 'node_modules', 'vite', 'bin', 'vite.js');
const isWin = process.platform === 'win32';

const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function assert(cond, label) {
  if (!cond) {
    throw new Error(`VERIFICATION FAILED: ${label}`);
  }
  console.log(`  [PASS] ${label}`);
}

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    sock.setTimeout(600);
    sock.once('connect', () => {
      sock.destroy();
      resolve(true);
    });
    sock.once('timeout', () => {
      sock.destroy();
      resolve(false);
    });
    sock.once('error', () => {
      sock.destroy();
      resolve(false);
    });
    sock.connect(port, host);
  });
}

async function waitForHttpOk(url, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function startSpringBoot(port = 8080) {
  const javaHome = resolveJava21Home();
  const env = buildJavaEnv(javaHome, { PORT: String(port) });

  // Package jar first if needed, or run compiled classes via spring-boot:run
  const proc = isWin
    ? spawn(getCmdExecutable(), ['/d', '/s', '/c', 'mvnw.cmd spring-boot:run -q'], {
        cwd: backendDir,
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    : spawn('./mvnw', ['spring-boot:run', '-q'], {
        cwd: backendDir,
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
  return proc;
}

function killProcessTree(proc) {
  if (!proc || proc.pid == null) return;
  if (isWin) {
    try {
      execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // already exited
    }
  } else {
    try {
      proc.kill('SIGTERM');
    } catch {}
  }
}

assert(await isPortOpen(3306), 'MySQL server is listening on 127.0.0.1:3306');

let backendProc = null;
let viteProc = null;
let startedBackendHere = false;
let startedViteHere = false;

try {
  console.log('=== Booting Spring Boot (:8080) & Vite Proxy (:5173) ===');
  if (!(await isPortOpen(8080))) {
    backendProc = startSpringBoot(8080);
    startedBackendHere = true;
  }
  await waitForHttpOk('http://127.0.0.1:8080/api/health', 60000);
  assert(true, 'Spring Boot REST API ready on http://127.0.0.1:8080');

  if (!(await isPortOpen(5173))) {
    viteProc = spawn(process.execPath, [viteBin, '--host', '127.0.0.1', '--port', '5173'], {
      cwd: projectRoot,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    startedViteHere = true;
  }
  await waitForHttpOk('http://127.0.0.1:5173/api/health', 20000);
  assert(true, 'Vite proxy (http://127.0.0.1:5173/api -> :8080) connected to Spring Boot');

  const proxyBase = 'http://127.0.0.1:5173';
  const jsonReq = async (urlPath, options = {}) => {
    const res = await fetch(`${proxyBase}${urlPath}`, options);
    const body = await res.json().catch(() => ({}));
    return { status: res.status, body };
  };

  console.log('=== Checklist §4 & §6: Health, Fees & Historical Records via Vite Proxy ===');
  const health = await jsonReq('/api/health');
  assert(
    health.status === 200 &&
      health.body.ok === true &&
      health.body.backend === 'spring-boot' &&
      health.body.database === 'regipaw_db',
    'GET /api/health confirms Spring Boot + regipaw_db MySQL connection'
  );

  const fees = await jsonReq('/api/fees');
  assert(
    fees.status === 200 &&
      Number(fees.body['Annual Registration']) === 200 &&
      Number(fees.body['Perpetual Registration']) === 600,
    'GET /api/fees returns Annual Registration (₱200) and Perpetual Registration (₱600)'
  );

  const initialRecords = await jsonReq('/api/records');
  assert(initialRecords.status === 200 && initialRecords.body.length >= 4, 'GET /api/records returns seeded historical records');
  const luna = initialRecords.body.find((r) => r.registrationNumber === 'RP-2025-003947');
  assert(
    luna && luna.registrationType === 'Renewal' && Number(luna.applicableFee) === 100,
    'Historical registration record (Luna: Renewal — ₱100.00) preserved intact'
  );

  console.log('=== Checklist §7 & §8: Validation, Fees, Photo, QR, Multi-Pet & Restart Persistence ===');
  const badEmpty = await jsonReq('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ownerMode: 'new', owner: {}, pet: {} }),
  });
  assert(badEmpty.status === 400 && Boolean(badEmpty.body.error), 'Empty required fields rejected with 400 and clear message');

  const badPhone = await jsonReq('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ownerMode: 'new',
      owner: { fullName: 'Invalid Phone Tester', contactNumber: 'not-a-number' },
      pet: { petName: 'Buddy', species: 'Dog' },
      registrationType: 'Annual Registration',
    }),
  });
  assert(badPhone.status === 400 && Boolean(badPhone.body.error), 'Invalid contact number rejected with 400');

  const phone = `0917 777 ${Math.floor(1000 + Math.random() * 8999)}`;
  let pet1Id = null;
  let pet2Id = null;

  try {
    // New Owner + Annual Registration (₱200) + Photo + tampered fee override test
    const createAnnual = await jsonReq('/api/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ownerMode: 'new',
        owner: {
          fullName: 'Carlos Mendoza',
          contactNumber: phone,
          emailAddress: 'carlos@cebu.ph',
          homeAddress: 'Talamban, Cebu City',
        },
        pet: {
          petName: 'Maximus',
          species: 'Dog',
          breed: 'Golden Retriever',
          sex: 'Male',
          color: 'Golden',
          birthDate: '3 years',
        },
        photoData: TINY_PNG,
        registrationType: 'Annual Registration',
        paymentStatus: 'Pending',
        applicableFee: 5.0, // Tampered client fee must be ignored
      }),
    });
    assert(createAnnual.status === 201, 'New Owner Annual Registration saved (HTTP 201)');
    pet1Id = createAnnual.body.petId;
    assert(
      Number(createAnnual.body.applicableFee) === 200 &&
        createAnnual.body.photoData === TINY_PNG &&
        createAnnual.body.qrStatus === 'Active' &&
        createAnnual.body.qrDataUrl.startsWith('data:image/png;base64,'),
      'Backend enforced ₱200.00 Annual fee, stored pet photo, and generated Active QR PNG'
    );

    // Duplicate new-owner guard
    const dupOwner = await jsonReq('/api/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ownerMode: 'new',
        owner: { fullName: 'Carlos Mendoza', contactNumber: phone },
        pet: { petName: 'AnotherPet', species: 'Cat' },
        registrationType: 'Annual Registration',
      }),
    });
    assert(
      dupOwner.status === 409 &&
        dupOwner.body.code === 'DUPLICATE_OWNER' &&
        dupOwner.body.ownerId === createAnnual.body.ownerId,
      'Duplicate owner creation prevented (409 DUPLICATE_OWNER with existing ownerId)'
    );

    // Existing Owner + Perpetual Registration (₱600) -> Multi-pet under 1 owner
    const createPerpetual = await jsonReq('/api/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ownerMode: 'existing',
        ownerId: createAnnual.body.ownerId,
        pet: {
          petName: 'Whiskers',
          species: 'Cat',
          breed: 'Puspin',
          sex: 'Female',
          color: 'Gray',
          birthDate: '2024-03-10',
        },
        registrationType: 'Perpetual Registration',
        paymentStatus: 'Paid',
      }),
    });
    assert(createPerpetual.status === 201, 'Existing Owner Perpetual Registration saved (HTTP 201)');
    pet2Id = createPerpetual.body.petId;
    assert(
      Number(createPerpetual.body.applicableFee) === 600 &&
        createPerpetual.body.ownerPetCount === 2,
      'Backend enforced ₱600.00 Perpetual fee and linked 2 pets under Carlos Mendoza'
    );

    // Direct MySQL CLI verification if XAMPP mysql.exe is present
    const mysqlCli = 'C:\\xampp\\mysql\\bin\\mysql.exe';
    if (isWin && existsSync(mysqlCli)) {
      const sqlOut = execFileSync(
        mysqlCli,
        [
          '-u',
          'root',
          'regipaw_db',
          '-N',
          '-e',
          `SELECT r.registration_number, r.registration_type, r.applicable_fee, q.qr_status FROM registrations r JOIN qr_codes q ON q.pet_id = r.pet_id WHERE r.pet_id IN ('${pet1Id}', '${pet2Id}') ORDER BY r.id;`,
        ],
        { encoding: 'utf8' }
      );
      assert(
        sqlOut.includes('Annual Registration') &&
          sqlOut.includes('200.00') &&
          sqlOut.includes('Perpetual Registration') &&
          sqlOut.includes('600.00'),
        'Direct MySQL CLI query confirms rows in regipaw_db.registrations and regipaw_db.qr_codes'
      );
    }

    // Restart Spring Boot and verify MySQL persistence (Checklist §7)
    if (startedBackendHere) {
      killProcessTree(backendProc);
      await new Promise((r) => setTimeout(r, 1500));
      backendProc = startSpringBoot(8080);
      await waitForHttpOk('http://127.0.0.1:8080/api/health', 60000);

      const afterRestart = await jsonReq(`/api/records/${pet1Id}`);
      assert(
        afterRestart.status === 200 &&
          afterRestart.body.petName === 'Maximus' &&
          afterRestart.body.photoData === TINY_PNG &&
          afterRestart.body.ownerPetCount === 2,
        'Data & pet photo persist in MySQL across full Spring Boot restart'
      );
    }

    // QR Scanner lookup check through Vite proxy
    const qrCheck = await jsonReq(
      `/api/qr/lookup?code=${encodeURIComponent(createAnnual.body.codeValue)}`
    );
    assert(
      qrCheck.status === 200 && qrCheck.body.petId === pet1Id,
      'QR Scanner lookup works via Vite proxy -> Spring Boot -> MySQL'
    );

    // Historical record non-rewrite check on unrelated edit
    const lunaUpdate = await jsonReq(`/api/records/${luna.petId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pet: { petName: luna.petName, species: luna.species, breed: luna.breed, sex: luna.sex, color: luna.color, birthDate: luna.birthDate },
        owner: { fullName: luna.ownerName, contactNumber: luna.contactNumber, emailAddress: luna.emailAddress, homeAddress: luna.homeAddress },
        registration: {
          registrationType: luna.registrationType, // 'Renewal'
          registrationDate: luna.registrationDate,
          registrationStatus: luna.registrationStatus,
          paymentStatus: luna.paymentStatus,
        },
      }),
    });
    assert(
      lunaUpdate.status === 200 &&
        lunaUpdate.body.registrationType === 'Renewal' &&
        Number(lunaUpdate.body.applicableFee) === 100,
      'Editing an older record preserves its historical registration type & ₱100.00 fee'
    );
  } finally {
    if (pet2Id) await jsonReq(`/api/records/${pet2Id}`, { method: 'DELETE' });
    if (pet1Id) await jsonReq(`/api/records/${pet1Id}`, { method: 'DELETE' });
  }

  console.log('\n=== 100/100 FULL-STACK REACT + SPRING BOOT + MYSQL VERIFICATION PASSED ===');
} finally {
  if (startedViteHere) killProcessTree(viteProc);
  if (startedBackendHere) killProcessTree(backendProc);
}
