import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ScanLine,
  Search,
  Upload,
} from 'lucide-react';
import {
  formatCurrency,
  formatDisplayDate,
  getRecords,
  lookupQrCode,
} from '../services/petService.js';

export default function QrScanner({
  initialCode = '',
  onConsumeInitialCode,
  onOpenOwnerRecords,
}) {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [matchedRecord, setMatchedRecord] = useState(null);
  const [sampleRecords, setSampleRecords] = useState([]);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [uploadedPreview, setUploadedPreview] = useState('');

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    getRecords()
      .then((rows) => {
        setSampleRecords(rows);
        if (!initialCode && rows.length > 0) {
          // Preload the first active QR record (e.g. Milo RP-2025-004182) for immediate preview
          const firstActive = rows.find((r) => r.qrStatus === 'Active') || rows[0];
          if (firstActive?.codeValue) {
            resolveCode(firstActive.codeValue);
          }
        }
      })
      .catch(() => {});

    return () => stopCamera();
  }, []);

  useEffect(() => {
    if (initialCode) {
      setManualCode(initialCode);
      resolveCode(initialCode);
      onConsumeInitialCode?.();
    }
  }, [initialCode]);

  function stopCamera() {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }

  async function resolveCode(codeValue) {
    const trimmed = (codeValue || '').trim();
    if (!trimmed) return;
    setLoadingLookup(true);
    setLookupError('');
    try {
      const record = await lookupQrCode(trimmed);
      setMatchedRecord(record);
      setManualCode(record.registrationNumber);
    } catch (err) {
      setMatchedRecord(null);
      setLookupError(
        err.message ||
          'Invalid or unavailable QR code. No linked pet registration record was found.'
      );
    } finally {
      setLoadingLookup(false);
    }
  }

  async function startCamera() {
    setCameraError('');
    setLookupError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Camera access is not supported in this browser context. Upload a QR PNG or enter a code below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          videoRef.current.play().catch(() => {});
          scanNextFrame();
        }
      });
    } catch {
      setCameraError(
        'Unable to access camera (permission denied or no camera detected). You can upload a QR image or use code lookup below.'
      );
      setCameraActive(false);
    }
  }

  function scanNextFrame() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      });
      if (decoded?.data) {
        stopCamera();
        resolveCode(decoded.data);
        return;
      }
    }
    rafRef.current = requestAnimationFrame(scanNextFrame);
  }

  function handleQrImageUpload(file) {
    if (!file) return;
    setLookupError('');
    setCameraError('');
    const reader = new FileReader();
    reader.onload = () => {
      stopCamera();
      setUploadedPreview(String(reader.result || ''));
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);
        if (decoded?.data) {
          resolveCode(decoded.data);
        } else {
          setMatchedRecord(null);
          setLookupError('No valid QR code could be read from the selected image.');
        }
      };
      img.onerror = () => {
        setLookupError('Selected file could not be loaded as an image.');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  function handleTestUnavailableCode() {
    stopCamera();
    setUploadedPreview('');
    setManualCode('RP-2025-999999');
    resolveCode('REGIPAW:RP-2025-999999');
  }

  function handleManualSubmit(event) {
    event.preventDefault();
    if (!manualCode.trim()) return;
    stopCamera();
    setUploadedPreview('');
    resolveCode(manualCode.trim());
  }

  const petSubtitleParts = matchedRecord
    ? [
        matchedRecord.species,
        matchedRecord.breed,
        matchedRecord.sex,
        matchedRecord.color,
      ].filter(Boolean)
    : [];

  return (
    <div className="scanner-grid">
      {/* Left Card: Camera & QR Input */}
      <section className="portal-card" aria-labelledby="scanner-heading">
        <div className="scanner-card-top">
          <div>
            <h2 id="scanner-heading">Scan RegiPaw QR code</h2>
            <p>Position the pet&apos;s QR code inside the frame.</p>
          </div>
          <span
            className={`pill ${
              lookupError ? 'pill-red' : cameraActive ? 'pill-blue' : 'pill-green'
            }`}
          >
            <span className="pill-dot" />
            {lookupError
              ? 'Code unavailable'
              : cameraActive
              ? 'Scanning live...'
              : 'Camera ready'}
          </span>
        </div>

        <div className="scanner-viewport">
          <video
            ref={videoRef}
            muted
            playsInline
            style={{ display: cameraActive ? 'block' : 'none' }}
          />
          <canvas ref={canvasRef} style={{ display: 'none' }} />

          <div className="scanner-reticle">
            <span className="reticle-corner tl" />
            <span className="reticle-corner tr" />
            <span className="reticle-corner bl" />
            <span className="reticle-corner br" />

            {!cameraActive && uploadedPreview && (
              <>
                <img
                  className="scanner-uploaded-qr"
                  src={uploadedPreview}
                  alt="Uploaded QR code"
                />
                <div className="scanner-upload-caption">
                  {lookupError
                    ? 'QR Code Unavailable'
                    : matchedRecord
                    ? `${matchedRecord.registrationNumber} verified`
                    : loadingLookup
                    ? 'Reading QR...'
                    : 'Uploaded QR image'}
                </div>
              </>
            )}

            {!cameraActive && !uploadedPreview && (
              <>
                <div className="scanner-center-badge" aria-hidden="true">
                  {lookupError ? (
                    <AlertTriangle size={24} color="#f87171" />
                  ) : (
                    <Camera size={24} color="#e2e8f0" />
                  )}
                </div>

                {lookupError ? (
                  <>
                    <div className="scanner-status-title">QR Code Unavailable</div>
                    <div className="scanner-status-sub">No active pet record linked</div>
                  </>
                ) : matchedRecord ? (
                  <>
                    <div className="scanner-status-title">QR Code Matched</div>
                    <div className="scanner-status-sub">
                      {matchedRecord.registrationNumber} verified
                    </div>
                  </>
                ) : (
                  <>
                    <div className="scanner-status-title">Ready to Scan</div>
                    <div className="scanner-status-sub">Start camera or upload QR</div>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {cameraError && (
          <div className="alert-banner alert-warning" style={{ marginTop: '14px' }}>
            <CameraOff size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>{cameraError}</div>
          </div>
        )}

        <div className="scanner-actions-row">
          {cameraActive ? (
            <button type="button" className="btn-primary" onClick={stopCamera}>
              <CameraOff size={17} />
              Stop camera scan
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={startCamera}>
              <ScanLine size={17} />
              Start camera scan
            </button>
          )}

          <label className="btn-secondary" style={{ position: 'relative', cursor: 'pointer' }}>
            <Upload size={16} />
            Upload QR image
            <input
              type="file"
              accept="image/*"
              style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
              onChange={(e) => {
                handleQrImageUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>

          <button
            type="button"
            className="link-btn"
            onClick={handleTestUnavailableCode}
          >
            Test unavailable code
          </button>
        </div>

        {/* Manual & Quick-Select QR Verification */}
        <div className="manual-lookup-box">
          <form
            onSubmit={handleManualSubmit}
            style={{ display: 'flex', gap: '8px', alignItems: 'center' }}
          >
            <div className="search-input-wrap" style={{ flex: 1 }}>
              <Search size={16} />
              <input
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Enter RP-YYYY-###### or scan payload"
                aria-label="Enter registration ID or QR code"
              />
            </div>
            <button type="submit" className="btn-secondary" disabled={loadingLookup}>
              Verify code
            </button>
          </form>

          {sampleRecords.length > 0 && (
            <div className="quick-qr-chips" aria-label="Quick-select registered QR codes">
              {sampleRecords.slice(0, 5).map((rec) => (
                <button
                  key={rec.petId}
                  type="button"
                  className="quick-qr-chip"
                  onClick={() => {
                    stopCamera();
                    setManualCode(rec.registrationNumber);
                    resolveCode(rec.codeValue || rec.registrationNumber);
                  }}
                >
                  {rec.petName} · {rec.registrationNumber}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Right Card: Retrieved Pet Profile (UC-03 / AD-03) */}
      <section className="portal-card" aria-live="polite">
        {lookupError ? (
          <div style={{ padding: '24px 8px', textAlign: 'center' }}>
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '999px',
                background: '#fee2e2',
                color: '#b91c1c',
                display: 'grid',
                placeItems: 'center',
                margin: '0 auto 14px',
              }}
            >
              <AlertTriangle size={26} />
            </div>
            <h2 style={{ margin: '0 0 8px', fontSize: '19px', color: '#0d2235' }}>
              Unavailable or Unlinked QR Code
            </h2>
            <p style={{ margin: '0 auto 18px', maxWidth: '380px', color: '#64748b' }}>
              {lookupError}
            </p>
            <div
              style={{
                fontSize: '12.5px',
                color: '#64748b',
                background: '#f8fafc',
                padding: '12px 16px',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
              }}
            >
              Checked code: <strong>{manualCode || 'Unknown'}</strong> · Verify that the pet has
              a completed registration with an <strong>Active</strong> QR status.
            </div>
          </div>
        ) : matchedRecord ? (
          <>
            <div className="retrieved-header">
              <div className="retrieved-pet-main">
                <div className="retrieved-avatar">
                  {matchedRecord.photoData ? (
                    <img src={matchedRecord.photoData} alt={matchedRecord.petName} />
                  ) : (
                    matchedRecord.petName.slice(0, 1).toUpperCase()
                  )}
                </div>
                <div>
                  <div className="retrieved-pet-name">{matchedRecord.petName}</div>
                  <div className="retrieved-pet-desc">
                    {petSubtitleParts.join(' · ') || 'Registered pet'}
                  </div>
                </div>
              </div>

              <span className="pill pill-green">
                <span className="pill-dot" />
                QR {matchedRecord.qrStatus}
              </span>
            </div>

            <div className="retrieved-details-grid">
              <div>
                <div className="detail-kv-label">Registration ID</div>
                <div
                  className="detail-kv-value"
                  style={{ fontFamily: 'Consolas, SFMono-Regular, monospace' }}
                >
                  {matchedRecord.registrationNumber}
                </div>
              </div>

              <div>
                <div className="detail-kv-label">Registration Date</div>
                <div className="detail-kv-value">
                  {formatDisplayDate(matchedRecord.registrationDate)}
                </div>
              </div>

              <div>
                <div className="detail-kv-label">Type &amp; Applicable Fee</div>
                <div className="detail-kv-value">
                  {matchedRecord.registrationType} ·{' '}
                  {formatCurrency(matchedRecord.applicableFee)}
                </div>
              </div>

              <div>
                <div className="detail-kv-label">Status</div>
                <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
                  <span
                    className={`pill ${
                      matchedRecord.registrationStatus === 'Active'
                        ? 'pill-green'
                        : 'pill-amber'
                    }`}
                  >
                    {matchedRecord.registrationStatus}
                  </span>
                  <span
                    className={`pill ${
                      matchedRecord.paymentStatus === 'Paid' ? 'pill-green' : 'pill-gray'
                    }`}
                  >
                    {matchedRecord.paymentStatus}
                  </span>
                </div>
              </div>
            </div>

            <div className="registered-owner-box">
              <div className="registered-owner-top">
                <span className="detail-kv-label" style={{ margin: 0 }}>
                  Registered Owner
                </span>
                <button
                  type="button"
                  className="owner-pet-count-btn"
                  style={{ marginLeft: 0 }}
                  onClick={() => onOpenOwnerRecords?.(matchedRecord.ownerId)}
                >
                  {matchedRecord.ownerPetCount}{' '}
                  {matchedRecord.ownerPetCount === 1 ? 'pet linked' : 'pets linked'} (
                  {(matchedRecord.ownerPets || []).map((p) => p.petName).join(', ')})
                </button>
              </div>

              <div style={{ fontSize: '16px', fontWeight: 800, color: '#0d2235' }}>
                {matchedRecord.ownerName}
              </div>
              <div style={{ fontSize: '13.5px', color: '#475569', marginTop: '4px' }}>
                {matchedRecord.contactNumber}
                {matchedRecord.emailAddress ? ` · ${matchedRecord.emailAddress}` : ''}
              </div>
              <div style={{ fontSize: '13.5px', color: '#475569', marginTop: '2px' }}>
                {matchedRecord.homeAddress || 'No address recorded'}
              </div>
            </div>

            <div className="retrieved-footnote">
              <CheckCircle2
                size={13}
                style={{ verticalAlign: '-2px', marginRight: '6px', color: '#15803d' }}
              />
              Retrieved via RegiPaw QR identity · Authorized DVMF personnel view
            </div>
          </>
        ) : (
          <div style={{ padding: '42px 16px', textAlign: 'center', color: '#64748b' }}>
            Scan or select a RegiPaw QR code on the left to retrieve the linked pet profile and
            registration record.
          </div>
        )}
      </section>
    </div>
  );
}
