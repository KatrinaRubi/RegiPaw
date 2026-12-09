import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  ScanLine,
  X,
} from 'lucide-react';
import RegistrationForm from '../components/RegistrationForm.jsx';
import {
  FEE_SCHEDULE,
  formatCurrency,
  formatDisplayDate,
  getFees,
  getOwners,
  retryQrGeneration,
  saveRegistration,
} from '../services/petService.js';

const blankOwner = {
  fullName: '',
  contactNumber: '',
  emailAddress: '',
  homeAddress: '',
};

const blankPet = {
  petName: '',
  species: '',
  breed: '',
  sex: '',
  color: '',
  birthDate: '',
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function isValidContactNumber(value) {
  const trimmed = (value || '').trim();
  const digits = trimmed.replace(/\D/g, '');
  return /^[0-9+\-().\s]+$/.test(trimmed) && digits.length >= 7;
}

export default function PetRegistration({
  preselectedOwnerId = '',
  onConsumePreselectedOwner,
  onOpenRecords,
  onOpenScanner,
}) {
  const [owners, setOwners] = useState([]);
  const [feeSchedule, setFeeSchedule] = useState(FEE_SCHEDULE);
  const [ownerMode, setOwnerMode] = useState('new');
  const [ownerId, setOwnerId] = useState('');
  const [owner, setOwner] = useState({ ...blankOwner });
  const [pet, setPet] = useState({ ...blankPet });
  const [photoData, setPhotoData] = useState('');
  const [registrationType, setRegistrationType] = useState('Annual Registration');
  const [registrationDate, setRegistrationDate] = useState(todayIso);
  const [paymentStatus, setPaymentStatus] = useState('Pending');
  const [error, setError] = useState('');
  const [duplicateOwnerId, setDuplicateOwnerId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [retryingQr, setRetryingQr] = useState(false);
  const [saved, setSaved] = useState(null);

  useEffect(() => {
    Promise.all([
      getOwners(),
      getFees().catch(() => FEE_SCHEDULE),
    ])
      .then(([ownerList, serverFees]) => {
        setOwners(ownerList);
        if (serverFees && Object.keys(serverFees).length > 0) {
          setFeeSchedule(serverFees);
        }
        if (preselectedOwnerId) {
          setOwnerMode('existing');
          setOwnerId(preselectedOwnerId);
          onConsumePreselectedOwner?.();
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [preselectedOwnerId]);

  function clearForm({ keepSaved = false } = {}) {
    setOwnerMode('new');
    setOwnerId('');
    setOwner({ ...blankOwner });
    setPet({ ...blankPet });
    setPhotoData('');
    setRegistrationType('Annual Registration');
    setRegistrationDate(todayIso());
    setPaymentStatus('Pending');
    setError('');
    setDuplicateOwnerId('');
    if (!keepSaved) setSaved(null);
    const input = document.getElementById('pet-photo');
    if (input) input.value = '';
  }

  function changeOwnerMode(mode) {
    setOwnerMode(mode);
    setOwnerId('');
    setOwner({ ...blankOwner });
    setError('');
    setDuplicateOwnerId('');
  }

  function handleUseDuplicateOwner(existingId) {
    setOwnerMode('existing');
    setOwnerId(existingId);
    setError('');
    setDuplicateOwnerId('');
  }

  function selectPhoto(file) {
    setError('');
    setDuplicateOwnerId('');
    if (!file) {
      setPhotoData('');
      return;
    }
    if (!file.type.startsWith('image/')) {
      setPhotoData('');
      setError('Choose a valid image file for the optional pet photo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPhotoData(String(reader.result || ''));
    reader.onerror = () => setError('The selected photo could not be read.');
    reader.readAsDataURL(file);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setError('');
    setDuplicateOwnerId('');
    setSaved(null);

    if (ownerMode === 'new') {
      if (!owner.fullName.trim()) {
        setError('Owner Full Name must not be blank.');
        return;
      }
      if (!owner.contactNumber.trim()) {
        setError('Contact Number must not be blank.');
        return;
      }
      if (!isValidContactNumber(owner.contactNumber)) {
        setError(
          'Enter a valid Contact Number (at least 7 digits; numbers, spaces, +, -, or parentheses).'
        );
        return;
      }
    } else if (!ownerId) {
      setError('Select an existing owner record to link this pet.');
      return;
    }

    if (!pet.petName.trim()) {
      setError('Pet Name must not be blank.');
      return;
    }
    if (!pet.species) {
      setError('Species must be selected.');
      return;
    }
    if (!registrationType) {
      setError('Registration Type must be selected.');
      return;
    }

    setSaving(true);
    try {
      const created = await saveRegistration({
        ownerMode,
        ownerId,
        owner,
        pet,
        photoData,
        registrationType,
        registrationDate: registrationDate || todayIso(),
        paymentStatus,
      });
      setSaved(created);
      const updatedOwners = await getOwners().catch(() => owners);
      setOwners(updatedOwners);
      clearForm({ keepSaved: true });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message || 'Registration could not be saved. Please try again.');
      if (err.code === 'DUPLICATE_OWNER' && err.ownerId) {
        setDuplicateOwnerId(err.ownerId);
        getOwners()
          .then(setOwners)
          .catch(() => {});
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleRetryQr() {
    if (!saved?.petId || retryingQr) return;
    setRetryingQr(true);
    setError('');
    try {
      const updated = await retryQrGeneration(saved.petId);
      setSaved(updated);
    } catch (err) {
      setError(err.message || 'QR code retry failed.');
    } finally {
      setRetryingQr(false);
    }
  }

  const qrIsActive = saved?.qrStatus === 'Active' && saved?.qrDataUrl;

  return (
    <div className="stack-lg">
      {saved && (
        <section
          className={`confirmation-card ${qrIsActive ? '' : 'qr-failed'}`}
          role="status"
          aria-live="polite"
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              {qrIsActive ? (
                <CheckCircle2 size={22} color="#15803d" />
              ) : (
                <AlertTriangle size={22} color="#b45309" />
              )}
              <strong style={{ fontSize: '18px', color: '#0d2235' }}>
                Pet successfully registered.
              </strong>
              <span className={`pill ${qrIsActive ? 'pill-green' : 'pill-amber'}`}>
                <span className="pill-dot" />
                QR {saved.qrStatus}
              </span>
              <button
                type="button"
                className="btn-ghost btn-sm"
                style={{ marginLeft: 'auto' }}
                onClick={() => setSaved(null)}
                aria-label="Dismiss registration confirmation"
              >
                <X size={16} />
              </button>
            </div>

            <div className="confirmation-meta-grid">
              <div className="meta-item">
                <span>Registration ID</span>
                <strong>{saved.registrationNumber}</strong>
              </div>
              <div className="meta-item">
                <span>Pet Name</span>
                <strong>
                  {saved.petName} ({saved.species}
                  {saved.breed ? ` · ${saved.breed}` : ''})
                </strong>
              </div>
              <div className="meta-item">
                <span>Owner Name</span>
                <strong>
                  {saved.ownerName} ({saved.ownerPetCount}{' '}
                  {saved.ownerPetCount === 1 ? 'pet' : 'pets'})
                </strong>
              </div>
              <div className="meta-item">
                <span>Registration Status</span>
                <strong>{saved.registrationStatus}</strong>
              </div>
              <div className="meta-item">
                <span>Type, Fee &amp; Payment</span>
                <strong>
                  {saved.registrationType} · {formatCurrency(saved.applicableFee)} (
                  {saved.paymentStatus})
                </strong>
              </div>
              <div className="meta-item">
                <span>Registration Date</span>
                <strong>{formatDisplayDate(saved.registrationDate)}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {qrIsActive ? (
                <>
                  <a
                    className="btn-primary btn-sm"
                    href={saved.qrDataUrl}
                    download={`${saved.registrationNumber}-${saved.petName}-QR.png`}
                    style={{ textDecoration: 'none' }}
                  >
                    <Download size={15} />
                    Download QR PNG
                  </a>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => onOpenScanner?.(saved.codeValue)}
                  >
                    <ScanLine size={15} />
                    Verify in QR Scanner
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={handleRetryQr}
                  disabled={retryingQr}
                >
                  <RefreshCw size={15} className={retryingQr ? 'spin' : ''} />
                  {retryingQr ? 'Retrying QR...' : 'Retry QR generation'}
                </button>
              )}

              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => onOpenRecords?.(saved.ownerId)}
              >
                <FileSpreadsheet size={15} />
                View in Pet Records
              </button>
            </div>
          </div>

          <div className="confirmation-qr-box">
            {qrIsActive ? (
              <>
                <img
                  src={saved.qrDataUrl}
                  alt={`QR code for ${saved.petName} (${saved.registrationNumber})`}
                />
                <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#0d2235' }}>
                  {saved.registrationNumber}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>Active linked QR</div>
              </>
            ) : (
              <div style={{ padding: '24px 8px', color: '#92400e', fontSize: '12.5px' }}>
                QR image pending. Click <strong>Retry QR generation</strong> to activate.
              </div>
            )}
          </div>
        </section>
      )}

      <RegistrationForm
        ownerMode={ownerMode}
        onOwnerModeChange={changeOwnerMode}
        owner={owner}
        onOwnerChange={setOwner}
        ownerId={ownerId}
        onOwnerIdChange={setOwnerId}
        owners={owners}
        loading={loading}
        pet={pet}
        onPetChange={setPet}
        photoData={photoData}
        onPhotoSelect={selectPhoto}
        registrationType={registrationType}
        onRegistrationTypeChange={setRegistrationType}
        registrationDate={registrationDate}
        onRegistrationDateChange={setRegistrationDate}
        paymentStatus={paymentStatus}
        onPaymentStatusChange={setPaymentStatus}
        feeSchedule={feeSchedule}
        error={error}
        duplicateOwnerId={duplicateOwnerId}
        onUseDuplicateOwner={handleUseDuplicateOwner}
        saving={saving}
        onSubmit={handleSubmit}
        onClear={() => clearForm({ keepSaved: false })}
      />
    </div>
  );
}
