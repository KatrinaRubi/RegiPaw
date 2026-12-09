import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const root = fileURLToPath(new URL('.', import.meta.url));
const dataDir = join(root, 'data');
const dbFile = process.env.REGIPAW_DB_PATH || join(dataDir, 'regipaw.sqlite');
mkdirSync(dirname(dbFile), { recursive: true });
const db = new DatabaseSync(dbFile);

export const FEE_SCHEDULE = {
  'New registration': 150.0,
  Renewal: 100.0,
};

const VALID_SPECIES = ['Dog', 'Cat', 'Other'];
const VALID_SEX = ['', 'Male', 'Female'];
const VALID_REG_STATUS = ['Active', 'Pending verification'];
const VALID_PAY_STATUS = ['Pending', 'Unpaid', 'Paid'];

function validateContactNumber(raw) {
  const value = required(raw, 'Contact number');
  const digits = value.replace(/\D/g, '');
  if (!/^[0-9+\-().\s]+$/.test(value) || digits.length < 7) {
    throw Object.assign(
      new Error('Enter a valid contact number (digits, spaces, +, -, or parentheses).'),
      { status: 400 }
    );
  }
  return value;
}

function columns(table) {
  return db.prepare(`PRAGMA table_info(${table})`).all().map((row) => row.name);
}

async function generateQrImage(codeValue) {
  return QRCode.toDataURL(codeValue, {
    width: 320,
    margin: 2,
    color: {
      dark: '#0d2235',
      light: '#ffffff',
    },
  });
}

function formatRegNumber(year, seq) {
  return `RP-${year}-${String(seq).padStart(6, '0')}`;
}

async function initializeDatabase() {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS owners (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      email_address TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pets (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES owners(id),
      pet_name TEXT NOT NULL,
      species TEXT NOT NULL,
      breed TEXT NOT NULL DEFAULT '',
      sex TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '',
      birth_date TEXT NOT NULL DEFAULT '',
      photo_data TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      registration_number TEXT UNIQUE,
      pet_id TEXT NOT NULL REFERENCES pets(id),
      registration_type TEXT NOT NULL,
      registration_date TEXT NOT NULL,
      applicable_fee REAL NOT NULL DEFAULT 150.0,
      registration_status TEXT NOT NULL DEFAULT 'Active',
      payment_status TEXT NOT NULL DEFAULT 'Unpaid',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS qr_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pet_id TEXT NOT NULL UNIQUE REFERENCES pets(id),
      code_value TEXT NOT NULL UNIQUE,
      qr_status TEXT NOT NULL DEFAULT 'Active',
      qr_data_url TEXT NOT NULL DEFAULT '',
      generated_at TEXT NOT NULL
    );
  `);

  // Safe schema migrations for existing SQLite databases
  const ownerCols = columns('owners');
  if (!ownerCols.includes('email_address')) {
    db.exec("ALTER TABLE owners ADD COLUMN email_address TEXT NOT NULL DEFAULT ''");
  }
  if (!ownerCols.includes('address')) {
    db.exec("ALTER TABLE owners ADD COLUMN address TEXT NOT NULL DEFAULT ''");
  }

  const petCols = columns('pets');
  if (!petCols.includes('photo_data')) {
    db.exec("ALTER TABLE pets ADD COLUMN photo_data TEXT NOT NULL DEFAULT ''");
  }

  const regCols = columns('registrations');
  if (!regCols.includes('registration_number')) {
    db.exec('ALTER TABLE registrations ADD COLUMN registration_number TEXT');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_number ON registrations(registration_number)');
  }
  if (!regCols.includes('applicable_fee')) {
    db.exec('ALTER TABLE registrations ADD COLUMN applicable_fee REAL NOT NULL DEFAULT 150.0');
  }
  if (!regCols.includes('registration_status')) {
    db.exec("ALTER TABLE registrations ADD COLUMN registration_status TEXT NOT NULL DEFAULT 'Active'");
  }

  // Backfill registration_number & applicable_fee on existing rows
  const missingRegNumRows = db
    .prepare("SELECT id, registration_type, registration_date, created_at FROM registrations WHERE registration_number IS NULL OR registration_number = ''")
    .all();
  for (const row of missingRegNumRows) {
    const year = (row.registration_date || row.created_at || new Date().toISOString()).slice(0, 4);
    const regNum = formatRegNumber(year, row.id);
    const fee = FEE_SCHEDULE[row.registration_type] ?? 150.0;
    db.prepare('UPDATE registrations SET registration_number = ?, applicable_fee = ? WHERE id = ?').run(regNum, fee, row.id);
  }

  // Backfill QR codes for any existing pets missing a qr_codes row
  const missingQrRows = db
    .prepare(`
      SELECT p.id AS pet_id, r.registration_number, p.created_at
      FROM pets p
      JOIN registrations r ON r.pet_id = p.id
      LEFT JOIN qr_codes q ON q.pet_id = p.id
      WHERE q.id IS NULL
    `)
    .all();
  for (const row of missingQrRows) {
    const codeValue = `REGIPAW:${row.registration_number}`;
    const qrDataUrl = await generateQrImage(codeValue);
    db.prepare(
      'INSERT INTO qr_codes (pet_id, code_value, qr_status, qr_data_url, generated_at) VALUES (?, ?, ?, ?, ?)'
    ).run(row.pet_id, codeValue, 'Active', qrDataUrl, row.created_at || new Date().toISOString());
  }

  // Seed Cebu City DVMF prototype reference records once (non-destructive)
  const seeded = db.prepare("SELECT value FROM app_meta WHERE key = 'dvmf_prototype_seed_v1'").get();
  if (!seeded) {
    const now = new Date().toISOString();
    const mariaId = randomUUID();
    const joseId = randomUUID();
    const miloId = randomUUID();
    const bantayId = randomUUID();
    const lunaId = randomUUID();

    const miloQr = await generateQrImage('REGIPAW:RP-2025-004182');
    const bantayQr = await generateQrImage('REGIPAW:RP-2025-004185');
    const lunaQr = await generateQrImage('REGIPAW:RP-2025-003947');

    db.exec('BEGIN IMMEDIATE');
    try {
      const insertOwner = db.prepare(
        'INSERT INTO owners (id, full_name, contact_number, email_address, address, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      );
      insertOwner.run(mariaId, 'Maria L. Santos', '0917 654 3210', 'maria.santos@example.com', 'Mabolo, Cebu City', now);
      insertOwner.run(joseId, 'Jose R. Villamor', '0926 178 3942', 'jose.villamor@example.com', 'Lahug, Cebu City', now);

      const insertPet = db.prepare(
        'INSERT INTO pets (id, owner_id, pet_name, species, breed, sex, color, birth_date, photo_data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      insertPet.run(miloId, mariaId, 'Milo', 'Dog', 'Aspin', 'Male', 'Brown/White', '2023-01-14', '', now);
      insertPet.run(bantayId, mariaId, 'Bantay', 'Dog', 'Aspin', 'Male', 'Brown with white chest', '2023-03-15', '', now);
      insertPet.run(lunaId, joseId, 'Luna', 'Cat', 'Domestic shorthair', 'Female', 'Calico', '2022-08-10', '', now);

      const insertReg = db.prepare(`
        INSERT INTO registrations
          (registration_number, pet_id, registration_type, registration_date, applicable_fee, registration_status, payment_status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insertReg.run('RP-2025-004182', miloId, 'New registration', '2025-06-24', 150.0, 'Active', 'Paid', now);
      insertReg.run('RP-2025-004185', bantayId, 'New registration', '2025-06-24', 150.0, 'Active', 'Unpaid', now);
      insertReg.run('RP-2025-003947', lunaId, 'Renewal', '2025-06-24', 100.0, 'Pending verification', 'Unpaid', now);

      const insertQr = db.prepare(
        'INSERT INTO qr_codes (pet_id, code_value, qr_status, qr_data_url, generated_at) VALUES (?, ?, ?, ?, ?)'
      );
      insertQr.run(miloId, 'REGIPAW:RP-2025-004182', 'Active', miloQr, now);
      insertQr.run(bantayId, 'REGIPAW:RP-2025-004185', 'Active', bantayQr, now);
      insertQr.run(lunaId, 'REGIPAW:RP-2025-003947', 'Active', lunaQr, now);

      db.prepare("INSERT INTO app_meta (key, value) VALUES ('dvmf_prototype_seed_v1', '1')").run();
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}

const respond = (res, status, body) => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
};

async function readBody(req) {
  let data = '';
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 5_500_000) {
      throw Object.assign(new Error('Request payload is too large (max ~5 MB).'), { status: 413 });
    }
  }
  try {
    return JSON.parse(data || '{}');
  } catch {
    throw Object.assign(new Error('Request body must be valid JSON.'), { status: 400 });
  }
}

const required = (value, label) => {
  if (typeof value !== 'string' || !value.trim()) {
    throw Object.assign(new Error(`${label} is required.`), { status: 400 });
  }
  return value.trim();
};

function getOwnerPetsSummary(ownerId) {
  return db
    .prepare(`
      SELECT
        p.id AS petId,
        p.pet_name AS petName,
        p.species,
        p.breed,
        p.sex,
        p.color,
        p.birth_date AS birthDate,
        r.registration_number AS registrationNumber,
        r.registration_type AS registrationType,
        r.registration_date AS registrationDate,
        r.applicable_fee AS applicableFee,
        r.registration_status AS registrationStatus,
        r.payment_status AS paymentStatus,
        COALESCE(q.qr_status, 'Pending') AS qrStatus,
        COALESCE(q.code_value, '') AS codeValue
      FROM pets p
      JOIN registrations r ON r.pet_id = p.id
      LEFT JOIN qr_codes q ON q.pet_id = p.id
      WHERE p.owner_id = ?
      ORDER BY r.id DESC
    `)
    .all(ownerId);
}

function hydrateRecord(row) {
  if (!row) return null;
  const ownerPets = getOwnerPetsSummary(row.ownerId);
  return {
    ...row,
    registrationId: row.registrationNumber,
    ownerPetCount: ownerPets.length,
    ownerPets,
  };
}

const RECORD_SELECT_SQL = `
  SELECT
    p.id AS petId,
    p.pet_name AS petName,
    p.species,
    p.breed,
    p.sex,
    p.color,
    p.birth_date AS birthDate,
    p.photo_data AS photoData,
    p.created_at AS createdAt,
    o.id AS ownerId,
    o.full_name AS ownerName,
    o.contact_number AS contactNumber,
    o.email_address AS emailAddress,
    o.address AS homeAddress,
    r.id AS registrationRowId,
    r.registration_number AS registrationNumber,
    r.registration_type AS registrationType,
    r.registration_date AS registrationDate,
    r.applicable_fee AS applicableFee,
    r.registration_status AS registrationStatus,
    r.payment_status AS paymentStatus,
    q.id AS qrCodeId,
    COALESCE(q.code_value, '') AS codeValue,
    COALESCE(q.qr_status, 'Pending') AS qrStatus,
    COALESCE(q.qr_data_url, '') AS qrDataUrl,
    COALESCE(q.generated_at, '') AS qrGeneratedAt
  FROM pets p
  JOIN owners o ON o.id = p.owner_id
  JOIN registrations r ON r.pet_id = p.id
  LEFT JOIN qr_codes q ON q.pet_id = p.id
`;

function getRecordByPetId(petId) {
  const row = db.prepare(`${RECORD_SELECT_SQL} WHERE p.id = ?`).get(petId);
  return hydrateRecord(row);
}

function listOwners(searchQuery = '') {
  const q = searchQuery.trim().toLowerCase();
  const owners = db
    .prepare(`
      SELECT
        id,
        full_name AS fullName,
        contact_number AS contactNumber,
        email_address AS emailAddress,
        address AS homeAddress,
        created_at AS createdAt
      FROM owners
      ORDER BY full_name COLLATE NOCASE ASC
    `)
    .all()
    .map((owner) => {
      const pets = getOwnerPetsSummary(owner.id);
      return {
        ...owner,
        address: owner.homeAddress,
        petCount: pets.length,
        pets,
      };
    });

  if (!q) return owners;
  return owners.filter((o) => {
    if (
      o.fullName.toLowerCase().includes(q) ||
      o.contactNumber.toLowerCase().includes(q) ||
      o.emailAddress.toLowerCase().includes(q) ||
      o.homeAddress.toLowerCase().includes(q)
    ) {
      return true;
    }
    return o.pets.some(
      (p) =>
        p.petName.toLowerCase().includes(q) ||
        (p.registrationNumber || '').toLowerCase().includes(q)
    );
  });
}

function getOwnerDetail(ownerId) {
  const owner = db
    .prepare(`
      SELECT
        id,
        full_name AS fullName,
        contact_number AS contactNumber,
        email_address AS emailAddress,
        address AS homeAddress,
        created_at AS createdAt
      FROM owners
      WHERE id = ?
    `)
    .get(ownerId);
  if (!owner) {
    throw Object.assign(new Error('Owner record not found.'), { status: 404 });
  }
  const records = db
    .prepare(`${RECORD_SELECT_SQL} WHERE o.id = ? ORDER BY r.id DESC`)
    .all(ownerId)
    .map(hydrateRecord);
  return {
    ...owner,
    petCount: records.length,
    records,
  };
}

function searchRecords({ q = '', ownerId = '', status = '' }) {
  const clauses = [];
  const params = [];

  if (ownerId.trim()) {
    clauses.push('o.id = ?');
    params.push(ownerId.trim());
  }
  if (status.trim()) {
    clauses.push('(r.registration_status = ? OR r.payment_status = ?)');
    params.push(status.trim(), status.trim());
  }
  if (q.trim()) {
    const like = `%${q.trim()}%`;
    clauses.push(`(
      p.pet_name LIKE ? COLLATE NOCASE OR
      o.full_name LIKE ? COLLATE NOCASE OR
      o.contact_number LIKE ? COLLATE NOCASE OR
      r.registration_number LIKE ? COLLATE NOCASE OR
      p.breed LIKE ? COLLATE NOCASE
    )`);
    params.push(like, like, like, like, like);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`${RECORD_SELECT_SQL} ${whereSql} ORDER BY r.id DESC`)
    .all(...params);
  return rows.map(hydrateRecord);
}

function nextRegistrationNumber(registrationDate) {
  const year = (registrationDate || new Date().toISOString()).slice(0, 4);
  const maxRow = db.prepare('SELECT COALESCE(MAX(id), 0) AS maxId FROM registrations').get();
  let seq = Number(maxRow?.maxId || 0) + 1;
  let candidate = formatRegNumber(year, seq);
  while (db.prepare('SELECT 1 FROM registrations WHERE registration_number = ?').get(candidate)) {
    seq += 1;
    candidate = formatRegNumber(year, seq);
  }
  return candidate;
}

async function saveRegistration(body) {
  const now = new Date().toISOString();
  const ownerMode = body.ownerMode === 'existing' ? 'existing' : 'new';
  const ownerId = ownerMode === 'existing' ? required(body.ownerId, 'Existing owner selection') : randomUUID();
  const pet = body.pet || {};
  const owner = body.owner || {};

  if (ownerMode === 'new') {
    required(owner.fullName, 'Owner full name');
    validateContactNumber(owner.contactNumber);
  } else {
    const existingOwner = db.prepare('SELECT id FROM owners WHERE id = ?').get(ownerId);
    if (!existingOwner) {
      throw Object.assign(new Error('Selected existing owner was not found.'), { status: 404 });
    }
  }

  const petName = required(pet.petName, 'Pet name');
  const species = required(pet.species, 'Species');
  if (!VALID_SPECIES.includes(species)) {
    throw Object.assign(new Error('Choose Dog, Cat, or Other for species.'), { status: 400 });
  }
  const sex = (pet.sex || '').trim();
  if (!VALID_SEX.includes(sex)) {
    throw Object.assign(new Error('Choose Male or Female for sex.'), { status: 400 });
  }

  const registrationType = required(body.registrationType, 'Registration type');
  if (!(registrationType in FEE_SCHEDULE)) {
    throw Object.assign(new Error('Select a valid registration type (New registration or Renewal).'), { status: 400 });
  }
  const applicableFee = FEE_SCHEDULE[registrationType];
  const registrationDate = (body.registrationDate || now.slice(0, 10)).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(registrationDate)) {
    throw Object.assign(new Error('Enter a valid registration date (YYYY-MM-DD).'), { status: 400 });
  }

  const paymentStatus = VALID_PAY_STATUS.includes(body.paymentStatus)
    ? body.paymentStatus
    : 'Pending';
  const registrationStatus = VALID_REG_STATUS.includes(body.registrationStatus)
    ? body.registrationStatus
    : 'Active';

  const photoData = body.photoData || '';
  if (photoData && !/^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(photoData)) {
    throw Object.assign(new Error('Pet photo must be a valid image file.'), { status: 400 });
  }

  const petId = randomUUID();
  const registrationNumber = nextRegistrationNumber(registrationDate);
  const codeValue = `REGIPAW:${registrationNumber}`;

  // Step 1: Save Owner (if new), Pet, and Registration atomically (UC-01 / AD-01)
  db.exec('BEGIN IMMEDIATE');
  try {
    if (ownerMode === 'new') {
      db.prepare(
        'INSERT INTO owners (id, full_name, contact_number, email_address, address, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(
        ownerId,
        owner.fullName.trim(),
        owner.contactNumber.trim(),
        (owner.emailAddress || '').trim(),
        (owner.homeAddress ?? owner.address ?? '').trim(),
        now
      );
    }

    db.prepare(`
      INSERT INTO pets (id, owner_id, pet_name, species, breed, sex, color, birth_date, photo_data, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      petId,
      ownerId,
      petName,
      species,
      (pet.breed || '').trim(),
      sex,
      (pet.color || '').trim(),
      (pet.birthDate || '').trim(),
      photoData,
      now
    );

    db.prepare(`
      INSERT INTO registrations
        (registration_number, pet_id, registration_type, registration_date, applicable_fee, registration_status, payment_status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      registrationNumber,
      petId,
      registrationType,
      registrationDate,
      applicableFee,
      registrationStatus,
      paymentStatus,
      now
    );

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  // Step 2: Generate and link unique QR code; per UC-01 / AD-01, if QR generation fails,
  // keep the saved record with Failed QR status so personnel can retry.
  try {
    if (body.simulateQrFailure === true) {
      throw new Error('Simulated QR generation failure');
    }
    const qrDataUrl = await generateQrImage(codeValue);
    db.prepare(
      'INSERT INTO qr_codes (pet_id, code_value, qr_status, qr_data_url, generated_at) VALUES (?, ?, ?, ?, ?)'
    ).run(petId, codeValue, 'Active', qrDataUrl, now);
  } catch {
    db.prepare(
      'INSERT INTO qr_codes (pet_id, code_value, qr_status, qr_data_url, generated_at) VALUES (?, ?, ?, ?, ?)'
    ).run(petId, codeValue, 'Failed', '', now);
  }

  return getRecordByPetId(petId);
}

async function retryQrGeneration(petId) {
  const existing = db
    .prepare(`
      SELECT p.id AS petId, r.registration_number AS registrationNumber
      FROM pets p
      JOIN registrations r ON r.pet_id = p.id
      WHERE p.id = ?
    `)
    .get(petId);

  if (!existing) {
    throw Object.assign(new Error('Pet registration record not found.'), { status: 404 });
  }

  const now = new Date().toISOString();
  const codeValue = `REGIPAW:${existing.registrationNumber}`;
  const qrDataUrl = await generateQrImage(codeValue);

  const qrRow = db.prepare('SELECT id FROM qr_codes WHERE pet_id = ?').get(petId);
  if (qrRow) {
    db.prepare(
      'UPDATE qr_codes SET code_value = ?, qr_status = ?, qr_data_url = ?, generated_at = ? WHERE pet_id = ?'
    ).run(codeValue, 'Active', qrDataUrl, now, petId);
  } else {
    db.prepare(
      'INSERT INTO qr_codes (pet_id, code_value, qr_status, qr_data_url, generated_at) VALUES (?, ?, ?, ?, ?)'
    ).run(petId, codeValue, 'Active', qrDataUrl, now);
  }

  return getRecordByPetId(petId);
}

function updateRecord(petId, body) {
  const current = getRecordByPetId(petId);
  if (!current) {
    throw Object.assign(new Error('Pet record not found.'), { status: 404 });
  }

  const pet = body.pet || {};
  const owner = body.owner || {};
  const registration = body.registration || {};

  const petName = required(pet.petName ?? current.petName, 'Pet name');
  const species = required(pet.species ?? current.species, 'Species');
  if (!VALID_SPECIES.includes(species)) {
    throw Object.assign(new Error('Choose Dog, Cat, or Other for species.'), { status: 400 });
  }
  const sex = (pet.sex ?? current.sex ?? '').trim();
  if (!VALID_SEX.includes(sex)) {
    throw Object.assign(new Error('Choose Male or Female for sex.'), { status: 400 });
  }

  const ownerFullName = required(owner.fullName ?? current.ownerName, 'Owner full name');
  const ownerContact = validateContactNumber(owner.contactNumber ?? current.contactNumber);
  const ownerAddress = String(owner.homeAddress ?? owner.address ?? current.homeAddress ?? '').trim();
  const ownerEmail = (owner.emailAddress ?? current.emailAddress ?? '').trim();

  const registrationType = (registration.registrationType ?? current.registrationType).trim();
  if (!(registrationType in FEE_SCHEDULE)) {
    throw Object.assign(new Error('Select a valid registration type.'), { status: 400 });
  }
  const applicableFee = FEE_SCHEDULE[registrationType];

  const registrationDate = (registration.registrationDate ?? current.registrationDate).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(registrationDate)) {
    throw Object.assign(new Error('Enter a valid registration date (YYYY-MM-DD).'), { status: 400 });
  }

  const registrationStatus = registration.registrationStatus ?? current.registrationStatus;
  if (!VALID_REG_STATUS.includes(registrationStatus)) {
    throw Object.assign(new Error('Invalid registration status.'), { status: 400 });
  }

  const paymentStatus = registration.paymentStatus ?? current.paymentStatus;
  if (!VALID_PAY_STATUS.includes(paymentStatus)) {
    throw Object.assign(new Error('Invalid payment status.'), { status: 400 });
  }

  const photoData = pet.photoData !== undefined ? pet.photoData : current.photoData;
  if (photoData && !/^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(photoData)) {
    throw Object.assign(new Error('Pet photo must be a valid image file.'), { status: 400 });
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      'UPDATE owners SET full_name = ?, contact_number = ?, email_address = ?, address = ? WHERE id = ?'
    ).run(ownerFullName, ownerContact, ownerEmail, ownerAddress, current.ownerId);

    db.prepare(`
      UPDATE pets
      SET pet_name = ?, species = ?, breed = ?, sex = ?, color = ?, birth_date = ?, photo_data = ?
      WHERE id = ?
    `).run(
      petName,
      species,
      (pet.breed ?? current.breed ?? '').trim(),
      sex,
      (pet.color ?? current.color ?? '').trim(),
      (pet.birthDate ?? current.birthDate ?? '').trim(),
      photoData,
      petId
    );

    db.prepare(`
      UPDATE registrations
      SET registration_type = ?, registration_date = ?, applicable_fee = ?, registration_status = ?, payment_status = ?
      WHERE pet_id = ?
    `).run(registrationType, registrationDate, applicableFee, registrationStatus, paymentStatus, petId);

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getRecordByPetId(petId);
}

function deleteRecord(petId) {
  const current = getRecordByPetId(petId);
  if (!current) {
    throw Object.assign(new Error('Pet record not found.'), { status: 404 });
  }

  let ownerDeleted = false;
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM qr_codes WHERE pet_id = ?').run(petId);
    db.prepare('DELETE FROM registrations WHERE pet_id = ?').run(petId);
    db.prepare('DELETE FROM pets WHERE id = ?').run(petId);

    const remainingRow = db
      .prepare('SELECT COUNT(*) AS count FROM pets WHERE owner_id = ?')
      .get(current.ownerId);
    if (Number(remainingRow?.count || 0) === 0) {
      db.prepare('DELETE FROM owners WHERE id = ?').run(current.ownerId);
      ownerDeleted = true;
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    deleted: true,
    petId: current.petId,
    petName: current.petName,
    ownerId: current.ownerId,
    ownerName: current.ownerName,
    registrationNumber: current.registrationNumber,
    ownerDeleted,
  };
}

function normalizeQrLookupInput(rawCode) {
  const trimmed = (rawCode || '').trim();
  if (!trimmed) return { codeValue: '', regNumber: '' };

  // Support JSON QR payloads if scanned
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      const val = String(parsed.codeValue || parsed.registrationNumber || '').trim();
      return normalizeQrLookupInput(val);
    } catch {
      // fall through
    }
  }

  // Extract RP-YYYY-###### if embedded in URL or REGIPAW:RP-YYYY-######
  const rpMatch = trimmed.match(/RP-\d{4}-\d{4,8}/i);
  if (rpMatch) {
    const regNumber = rpMatch[0].toUpperCase();
    return {
      codeValue: `REGIPAW:${regNumber}`,
      regNumber,
    };
  }

  return {
    codeValue: trimmed,
    regNumber: trimmed.toUpperCase(),
  };
}

function lookupQrCode(rawCode) {
  const { codeValue, regNumber } = normalizeQrLookupInput(rawCode);
  if (!codeValue) {
    throw Object.assign(new Error('Provide or scan a RegiPaw QR code.'), { status: 400 });
  }

  const row = db
    .prepare(`
      ${RECORD_SELECT_SQL}
      WHERE UPPER(q.code_value) = UPPER(?) OR UPPER(r.registration_number) = UPPER(?)
    `)
    .get(codeValue, regNumber);

  if (!row) {
    throw Object.assign(
      new Error('Invalid or unavailable QR code. No linked pet registration record was found.'),
      { status: 404, code: 'QR_NOT_FOUND' }
    );
  }

  if (row.qrStatus !== 'Active') {
    throw Object.assign(
      new Error(`QR code for ${row.registrationNumber} is currently ${row.qrStatus} and unavailable for active verification.`),
      { status: 409, code: 'QR_INACTIVE', petId: row.petId }
    );
  }

  return hydrateRecord(row);
}

await initializeDatabase();

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
  try {
    if (url.pathname === '/api/health') {
      return respond(res, 200, { ok: true });
    }
    if (url.pathname === '/api/fees' && req.method === 'GET') {
      return respond(res, 200, FEE_SCHEDULE);
    }
    if (url.pathname === '/api/owners' && req.method === 'GET') {
      return respond(res, 200, listOwners(url.searchParams.get('q') || ''));
    }
    const ownerMatch = url.pathname.match(/^\/api\/owners\/([^/]+)$/);
    if (ownerMatch && req.method === 'GET') {
      return respond(res, 200, getOwnerDetail(decodeURIComponent(ownerMatch[1])));
    }

    if (url.pathname === '/api/records' && req.method === 'GET') {
      return respond(
        res,
        200,
        searchRecords({
          q: url.searchParams.get('q') || '',
          ownerId: url.searchParams.get('ownerId') || '',
          status: url.searchParams.get('status') || '',
        })
      );
    }

    const recordMatch = url.pathname.match(/^\/api\/records\/([^/]+)$/);
    if (recordMatch && req.method === 'GET') {
      const record = getRecordByPetId(decodeURIComponent(recordMatch[1]));
      if (!record) return respond(res, 404, { error: 'Pet record not found.' });
      return respond(res, 200, record);
    }
    if (recordMatch && req.method === 'PUT') {
      const updated = updateRecord(decodeURIComponent(recordMatch[1]), await readBody(req));
      return respond(res, 200, updated);
    }
    if (recordMatch && req.method === 'DELETE') {
      const removed = deleteRecord(decodeURIComponent(recordMatch[1]));
      return respond(res, 200, removed);
    }

    if (url.pathname === '/api/registrations' && req.method === 'POST') {
      const created = await saveRegistration(await readBody(req));
      return respond(res, 201, created);
    }

    const qrRetryMatch = url.pathname.match(/^\/api\/pets\/([^/]+)\/qr\/retry$/);
    if (qrRetryMatch && req.method === 'POST') {
      const updated = await retryQrGeneration(decodeURIComponent(qrRetryMatch[1]));
      return respond(res, 200, updated);
    }

    if (url.pathname === '/api/qr/lookup' && req.method === 'GET') {
      const record = lookupQrCode(url.searchParams.get('code') || '');
      return respond(res, 200, record);
    }

    if (url.pathname.startsWith('/api/')) {
      return respond(res, 404, { error: 'API route not found.' });
    }

    const dist = join(root, 'dist');
    const requested = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const file = normalize(join(dist, requested));
    if (file.startsWith(dist) && existsSync(file)) {
      res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' });
      return createReadStream(file).pipe(res);
    }
    if (existsSync(join(dist, 'index.html'))) {
      res.writeHead(200, { 'Content-Type': mime['.html'] });
      return createReadStream(join(dist, 'index.html')).pipe(res);
    }
    respond(res, 404, { error: 'Not found.' });
  } catch (error) {
    respond(res, error.status || 500, {
      error: error.message || 'The request could not be completed.',
      code: error.code || undefined,
      petId: error.petId || undefined,
    });
  }
});

const port = Number(process.env.PORT || 3001);
server.listen(port, '127.0.0.1', () => {
  console.log(`RegiPaw API ready at http://127.0.0.1:${port}`);
});
process.on('SIGINT', () => {
  db.close();
  server.close(() => process.exit(0));
});
