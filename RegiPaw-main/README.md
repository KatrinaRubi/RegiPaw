# RegiPaw — Cebu City DVMF Staff Portal (React + Spring Boot + MySQL)

QR-enabled online pet registration and information retrieval staff portal for authorized Cebu City Department of Veterinary Medicine and Fisheries (DVMF) personnel.

## Tech Stack

- **Frontend**: React 19 + Vite (`http://127.0.0.1:5173`, proxies `/api` to `:8080`)
- **Backend**: Java 21 + Spring Boot 3.4 + Spring Data JPA + Bean Validation + ZXing QR (`backend/`, `http://127.0.0.1:8080`)
- **Database**: MySQL / MariaDB (`regipaw_db` on `127.0.0.1:3306`)

---

## Quick Start

### Option A: One-Command Full-Stack Launch
Starts XAMPP MySQL (if installed and stopped), Spring Boot (`:8080`, auto-detecting JDK 21), and Vite (`:5173`):

```powershell
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

### Option B: IntelliJ IDEA + Frontend Terminal
1. Ensure MySQL is running on port `3306` (`regipaw_db` is auto-created if missing).
2. Open the `backend` folder in **IntelliJ IDEA** (Project SDK: **Java 21**) and run `RegiPawApplication` (`http://127.0.0.1:8080`).
3. In the project root, start Vite (`npm run dev` automatically detects `:8080` is already running and starts only Vite, or run `npm run frontend`):
   ```powershell
   npm run dev
   ```

### Environment Overrides (`backend/src/main/resources/application.properties`)
Default connection uses `jdbc:mysql://127.0.0.1:3306/regipaw_db` with `root` and empty password (XAMPP default). Override via environment variables if needed:
- `DB_URL`
- `DB_USERNAME`
- `DB_PASSWORD`
- `PORT` (defaults to `8080`)

---

## Registration Types, Fees & Historical Records

- **Annual Registration** — `₱200.00` (calculated and enforced on the Spring Boot backend)
- **Perpetual Registration** — `₱600.00` (calculated and enforced on the Spring Boot backend)
- **Historical Record Preservation**: Legacy registrations (`New registration` — `₱150.00`, `Renewal` — `₱100.00`) migrated into `regipaw_db` retain their original types and fees without being rewritten.

---

## REST API Endpoints (`http://127.0.0.1:8080/api`)

| Method & Path | Description |
| :--- | :--- |
| `GET /api/health` | Backend & `regipaw_db` JDBC connectivity check |
| `GET /api/fees` | Active authoritative fee schedule (`Annual Registration`: `200`, `Perpetual Registration`: `600`) |
| `GET /api/owners` | List/search owners (`?q=`) with linked pets count & summary |
| `GET /api/owners/{id}` | Retrieve owner profile and all associated pet registration records |
| `POST /api/registrations` | Validate & save owner, pet, photo, registration (`RP-YYYY-######`), and ZXing QR code |
| `GET /api/records` | Search centralized records (`?q=`, `?ownerId=`, `?status=`) |
| `GET /api/records/{petId}` | Retrieve single pet registration & QR record |
| `PUT /api/records/{petId}` | Update pet, owner, or registration/payment status |
| `DELETE /api/records/{petId}` | Multi-pet safe record deletion |
| `POST /api/pets/{petId}/qr/retry` | Retry/regenerate QR code for a saved pet |
| `GET /api/qr/lookup?code=...` | QR Scanner profile lookup (`404`/`409` on invalid or inactive QR) |

---

## Full-Stack Verification

Run end-to-end verification across Vite (`:5173`) → Spring Boot (`:8080`) → MySQL (`regipaw_db`), including Spring Boot restart persistence:

```powershell
npm run verify
```

> **Legacy Reference**: The earlier prototype Node/SQLite server (`server.js` / `npm run api:legacy`) and SQLite backup (`data/backups/regipaw-pre-springboot.sqlite`) are retained intact for reference.
