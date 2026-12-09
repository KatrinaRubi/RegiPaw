import { AlertCircle, ArrowRight, FileText, LoaderCircle, UserCheck } from 'lucide-react';
import Field from './Field.jsx';
import OwnerForm from './OwnerForm.jsx';
import PetForm from './PetForm.jsx';
import SectionHeading from './SectionHeading.jsx';
import { FEE_SCHEDULE, formatCurrency } from '../services/petService.js';

export default function RegistrationForm({
  ownerMode,
  onOwnerModeChange,
  owner,
  onOwnerChange,
  ownerId,
  onOwnerIdChange,
  owners,
  loading,
  pet,
  onPetChange,
  photoData,
  onPhotoSelect,
  registrationType,
  onRegistrationTypeChange,
  registrationDate,
  onRegistrationDateChange,
  paymentStatus,
  onPaymentStatusChange,
  feeSchedule = FEE_SCHEDULE,
  error,
  duplicateOwnerId = '',
  onUseDuplicateOwner,
  saving,
  onSubmit,
  onClear,
}) {
  const options = Object.keys(feeSchedule);
  const annualFee = feeSchedule['Annual Registration'] ?? 200.0;
  const perpetualFee = feeSchedule['Perpetual Registration'] ?? 600.0;
  const applicableFee = feeSchedule[registrationType] ?? annualFee;

  return (
    <form className="stack-lg" onSubmit={onSubmit} noValidate>
      <OwnerForm
        ownerMode={ownerMode}
        onModeChange={onOwnerModeChange}
        owner={owner}
        onOwnerChange={onOwnerChange}
        ownerId={ownerId}
        onOwnerIdChange={onOwnerIdChange}
        owners={owners}
        loading={loading}
      />

      <PetForm
        pet={pet}
        onPetChange={onPetChange}
        photoData={photoData}
        onPhotoSelect={onPhotoSelect}
      />

      <section className="portal-card" aria-labelledby="registration-heading">
        <SectionHeading
          number="03"
          title="Registration Details"
          description="Select Annual or Perpetual registration; applicable fees are calculated and verified on the server."
          id="registration-heading"
          icon={FileText}
        />

        <div className="field-grid">
          <Field
            label="Registration Type"
            required
            rightMeta={`Annual: ${formatCurrency(annualFee)} · Perpetual: ${formatCurrency(perpetualFee)}`}
          >
            <select
              value={registrationType}
              onChange={(e) => onRegistrationTypeChange(e.target.value)}
            >
              {options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} — {formatCurrency(feeSchedule[opt])}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Registration Date" rightMeta="Automatically generated">
            <input
              type="date"
              value={registrationDate}
              onChange={(e) => onRegistrationDateChange(e.target.value)}
            />
          </Field>

          <Field label="Payment Status" rightMeta="No payment collected">
            <select
              value={paymentStatus}
              onChange={(e) => onPaymentStatusChange(e.target.value)}
            >
              <option value="Pending">Pending</option>
              <option value="Paid">Paid</option>
              <option value="Unpaid">Unpaid</option>
            </select>
          </Field>

          <div className="applicable-fee-box" aria-live="polite">
            <div>
              <div className="applicable-fee-label">APPLICABLE FEE</div>
              <div className="applicable-fee-sub">
                Authoritative DVMF schedule · No payment is collected here
              </div>
            </div>
            <div className="applicable-fee-amount">{formatCurrency(applicableFee)}</div>
          </div>
        </div>
      </section>

      {error && (
        <div className="alert-banner alert-error" role="alert" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <AlertCircle size={19} style={{ flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: '220px' }}>{error}</div>
          {duplicateOwnerId && onUseDuplicateOwner && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => onUseDuplicateOwner(duplicateOwnerId)}
            >
              <UserCheck size={15} />
              Switch to Existing Owner
            </button>
          )}
        </div>
      )}

      <div className="registration-footer-bar">
        <div className="required-footnote">
          <AlertCircle size={15} />
          <span>
            Fields marked <b>*</b> are required. Unique QR code is generated after the pet record is saved.
          </span>
        </div>

        <div className="action-buttons">
          <button type="button" className="btn-ghost" onClick={onClear}>
            Clear Form
          </button>
          <button type="submit" className="btn-primary" disabled={saving || loading}>
            {saving ? (
              <>
                <LoaderCircle size={17} className="spin" />
                Saving...
              </>
            ) : (
              <>
                Register Pet
                <ArrowRight size={17} />
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
