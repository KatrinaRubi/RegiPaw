import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Download,
  LoaderCircle,
  Plus,
  RefreshCw,
  ScanLine,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import Field from '../components/Field.jsx';
import {
  FEE_SCHEDULE,
  deleteRecord,
  formatCurrency,
  formatDisplayDate,
  getOwnerDetail,
  getRecords,
  resolveFeeDisplay,
  retryQrGeneration,
  updateRecord,
} from '../services/petService.js';

export default function PetRecords({
  initialOwnerId = '',
  onClearInitialOwner,
  onRegisterForOwner,
  onOpenScanner,
}) {
  const [queryInput, setQueryInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updateBanner, setUpdateBanner] = useState('');

  // Multi-pet owner modal state (UC-02 / AD-02)
  const [ownerModal, setOwnerModal] = useState(null);
  const [ownerModalLoading, setOwnerModalLoading] = useState(false);

  // Record view/edit modal state (UC-02 / AD-02)
  const [editingRecord, setEditingRecord] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editError, setEditError] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [retryingQr, setRetryingQr] = useState(false);

  // Delete confirmation modal state
  const [confirmDeleteRecord, setConfirmDeleteRecord] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setDeleteError('');
  }, [confirmDeleteRecord]);

  async function loadRecords(q = appliedQuery) {
    setLoading(true);
    setError('');
    try {
      const data = await getRecords({ q });
      setRecords(data);
    } catch (err) {
      setError(err.message || 'Unable to load pet records.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRecords('');
  }, []);

  useEffect(() => {
    if (initialOwnerId) {
      openOwnerPetsModal(initialOwnerId);
      onClearInitialOwner?.();
    }
  }, [initialOwnerId]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    const trimmed = queryInput.trim();
    setAppliedQuery(trimmed);
    loadRecords(trimmed);
  }

  function handleClearSearch() {
    setQueryInput('');
    setAppliedQuery('');
    loadRecords('');
  }

  async function openOwnerPetsModal(ownerId) {
    setOwnerModalLoading(true);
    setError('');
    try {
      const detail = await getOwnerDetail(ownerId);
      setOwnerModal(detail);
    } catch (err) {
      setError(err.message || 'Could not load owner profile.');
    } finally {
      setOwnerModalLoading(false);
    }
  }

  function openEditModal(record) {
    setEditingRecord(record);
    setEditError('');
    setEditForm({
      pet: {
        petName: record.petName || '',
        species: record.species || 'Dog',
        breed: record.breed || '',
        sex: record.sex || '',
        color: record.color || '',
        birthDate: record.birthDate || '',
      },
      owner: {
        fullName: record.ownerName || '',
        contactNumber: record.contactNumber || '',
        emailAddress: record.emailAddress || '',
        homeAddress: record.homeAddress || '',
      },
      registration: {
        registrationType: record.registrationType || 'Annual Registration',
        registrationDate: record.registrationDate || '',
        registrationStatus: record.registrationStatus || 'Active',
        paymentStatus: record.paymentStatus || 'Pending',
      },
    });
  }

  async function handleSaveUpdate(event) {
    event.preventDefault();
    if (!editingRecord || !editForm || editSaving) return;
    setEditError('');

    if (!editForm.pet.petName.trim()) {
      setEditError('Pet name is required.');
      return;
    }
    if (!editForm.owner.fullName.trim()) {
      setEditError("Owner's full name is required.");
      return;
    }
    if (!editForm.owner.contactNumber.trim()) {
      setEditError('Contact number is required.');
      return;
    }
    if (!editForm.registration.registrationDate) {
      setEditError('Registration date is required.');
      return;
    }

    setEditSaving(true);
    try {
      const updated = await updateRecord(editingRecord.petId, editForm);
      setEditingRecord(updated);
      setUpdateBanner(
        `Updated ${updated.petName} (${updated.registrationNumber}) — ${updated.registrationStatus}, ${updated.paymentStatus}.`
      );
      await loadRecords(appliedQuery);
      if (ownerModal && ownerModal.id === updated.ownerId) {
        const refreshedOwner = await getOwnerDetail(updated.ownerId).catch(() => null);
        if (refreshedOwner) setOwnerModal(refreshedOwner);
      }
      setEditingRecord(null);
      setEditForm(null);
    } catch (err) {
      setEditError(err.message || 'Failed to save changes.');
    } finally {
      setEditSaving(false);
    }
  }

  async function handleRetryModalQr() {
    if (!editingRecord || retryingQr) return;
    setRetryingQr(true);
    setEditError('');
    try {
      const updated = await retryQrGeneration(editingRecord.petId);
      setEditingRecord(updated);
      await loadRecords(appliedQuery);
    } catch (err) {
      setEditError(err.message || 'QR regeneration failed.');
    } finally {
      setRetryingQr(false);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteRecord || deleting) return;
    setDeleting(true);
    setDeleteError('');
    setError('');
    try {
      const target = confirmDeleteRecord;
      const result = await deleteRecord(target.petId);
      setConfirmDeleteRecord(null);
      if (editingRecord?.petId === target.petId) {
        setEditingRecord(null);
        setEditForm(null);
      }
      setUpdateBanner(
        `Deleted record ${result.petName} (${result.registrationNumber})${
          result.ownerDeleted ? ` and unlinked owner ${result.ownerName}` : ''
        }.`
      );
      await loadRecords(appliedQuery);
      if (ownerModal && ownerModal.id === target.ownerId) {
        if (result.ownerDeleted) {
          setOwnerModal(null);
        } else {
          const refreshedOwner = await getOwnerDetail(target.ownerId).catch(() => null);
          setOwnerModal(refreshedOwner);
        }
      }
    } catch (err) {
      setDeleteError(err.message || 'Could not delete record.');
    } finally {
      setDeleting(false);
    }
  }

  const todayFormatted = formatDisplayDate(new Date().toISOString().slice(0, 10));

  return (
    <div className="stack-lg">
      {/* Search Card */}
      <section className="portal-card search-bar-card" aria-label="Search pet records">
        <div className="search-bar-copy">
          <h2>Search pet records</h2>
          <p>Search by pet name, owner name, or RegiPaw registration ID (RP-YYYY-######).</p>
        </div>

        <form className="search-bar-controls" onSubmit={handleSearchSubmit}>
          <div className="search-input-wrap">
            <Search size={17} />
            <input
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search pet, owner, or RP-YYYY-######"
              aria-label="Search pet records"
            />
            {(queryInput || appliedQuery) && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={handleClearSearch}
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>
          <button type="submit" className="btn-primary">
            Search records
          </button>
        </form>
      </section>

      {updateBanner && (
        <div className="alert-banner alert-success" role="status">
          <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ flex: 1 }}>{updateBanner}</div>
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => setUpdateBanner('')}
            aria-label="Dismiss update message"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {error && (
        <div className="alert-banner alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>{error}</div>
        </div>
      )}

      {/* Records Table Card */}
      <section className="portal-card" aria-labelledby="recent-records-heading">
        <div className="records-header-row">
          <div>
            <h2 id="recent-records-heading">
              {appliedQuery ? `Search results for "${appliedQuery}"` : 'Recent records'}
            </h2>
            <p>
              {loading
                ? 'Loading records...'
                : `${records.length} ${
                    records.length === 1 ? 'record' : 'records'
                  } found · Click an owner badge to view all pets linked to that owner`}
            </p>
          </div>

          <div className="records-header-meta">
            <span className="pill pill-blue">
              <Users size={14} />
              Multi-pet view enabled
            </span>
            <span style={{ fontSize: '12.5px', color: '#64748b' }}>
              Updated {todayFormatted}
            </span>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: '40px 16px', textAlign: 'center', color: '#64748b' }}>
            <LoaderCircle size={22} className="spin" style={{ marginBottom: '8px' }} />
            <div>Loading centralized pet records...</div>
          </div>
        ) : records.length === 0 ? (
          <div
            style={{
              padding: '40px 20px',
              textAlign: 'center',
              background: '#f8fafc',
              borderRadius: '12px',
              border: '1px dashed #cbd5e1',
            }}
          >
            <strong style={{ display: 'block', fontSize: '15px', color: '#0d2235' }}>
              No matching records found
            </strong>
            <p style={{ margin: '6px 0 14px', color: '#64748b', fontSize: '13.5px' }}>
              Check the pet name, owner name, or RP-YYYY-###### registration ID and try again.
            </p>
            {appliedQuery && (
              <button type="button" className="btn-secondary btn-sm" onClick={handleClearSearch}>
                Show all records
              </button>
            )}
          </div>
        ) : (
          <div className="records-table-wrap">
            <table className="records-table">
              <thead>
                <tr>
                  <th>Pet &amp; Registration</th>
                  <th>Owner</th>
                  <th>Type &amp; Fee</th>
                  <th>Reg. Date</th>
                  <th>Registration</th>
                  <th>Payment</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => {
                  const regActive = rec.registrationStatus === 'Active';
                  const isPaid = rec.paymentStatus === 'Paid';
                  return (
                    <tr key={rec.petId}>
                      <td>
                        <div className="pet-cell">
                          <div className="pet-avatar">
                            {rec.photoData ? (
                              <img src={rec.photoData} alt={rec.petName} />
                            ) : (
                              rec.petName.slice(0, 1).toUpperCase()
                            )}
                          </div>
                          <div>
                            <div className="pet-cell-title">{rec.petName}</div>
                            <div className="pet-cell-sub">
                              {rec.species}
                              {rec.breed ? ` · ${rec.breed}` : ''}
                            </div>
                            <div className="pet-cell-id">{rec.registrationNumber}</div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="owner-cell-name">
                          <span>{rec.ownerName}</span>
                          <button
                            type="button"
                            className={`owner-pet-count-btn ${
                              rec.ownerPetCount === 1 ? 'single' : ''
                            }`}
                            onClick={() => openOwnerPetsModal(rec.ownerId)}
                            title="View owner profile and all linked pets"
                          >
                            {rec.ownerPetCount} {rec.ownerPetCount === 1 ? 'pet' : 'pets'}
                          </button>
                        </div>
                        <div className="owner-cell-phone">{rec.contactNumber}</div>
                      </td>

                      <td>
                        <div className="type-cell-main">{rec.registrationType}</div>
                        <div className="type-cell-fee">{formatCurrency(rec.applicableFee)}</div>
                      </td>

                      <td style={{ fontWeight: 600, color: '#1e293b' }}>
                        {formatDisplayDate(rec.registrationDate)}
                      </td>

                      <td>
                        <span className={`pill ${regActive ? 'pill-green' : 'pill-amber'}`}>
                          <span className="pill-dot" />
                          {rec.registrationStatus}
                        </span>
                      </td>

                      <td>
                        <span className={`pill ${isPaid ? 'pill-green' : 'pill-gray'}`}>
                          <span className="pill-dot" />
                          {rec.paymentStatus}
                        </span>
                      </td>

                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                          <button
                            type="button"
                            className="row-action-btn"
                            onClick={() => openEditModal(rec)}
                            aria-label={`View and update ${rec.petName}`}
                          >
                            Manage
                            <ChevronRight size={15} />
                          </button>
                          <button
                            type="button"
                            className="row-delete-btn"
                            onClick={() => setConfirmDeleteRecord(rec)}
                            title={`Delete ${rec.petName} (${rec.registrationNumber})`}
                            aria-label={`Delete ${rec.petName}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Multi-Pet Owner Profile Modal (UC-02 / AD-02) */}
      {(ownerModal || ownerModalLoading) && (
        <div
          className="modal-backdrop"
          onClick={() => !ownerModalLoading && setOwnerModal(null)}
        >
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Owner profile and linked pets"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3>
                  {ownerModalLoading
                    ? 'Loading owner profile...'
                    : `${ownerModal.fullName} — Linked Pets`}
                </h3>
                {!ownerModalLoading && (
                  <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
                    Multi-pet owner management · {ownerModal.petCount}{' '}
                    {ownerModal.petCount === 1 ? 'registered pet' : 'registered pets'}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => setOwnerModal(null)}
                aria-label="Close owner modal"
              >
                <X size={18} />
              </button>
            </div>

            {!ownerModalLoading && ownerModal && (
              <>
                <div className="modal-body stack-lg">
                  <div className="registered-owner-box">
                    <div className="registered-owner-top">
                      <span className="detail-kv-label" style={{ margin: 0 }}>
                        OWNER CONTACT &amp; ADDRESS
                      </span>
                      <span className="pill pill-blue">
                        {ownerModal.petCount}{' '}
                        {ownerModal.petCount === 1 ? 'pet linked' : 'pets linked'}
                      </span>
                    </div>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: '#0d2235' }}>
                      {ownerModal.fullName}
                    </div>
                    <div style={{ fontSize: '13.5px', color: '#475569', marginTop: '4px' }}>
                      {ownerModal.contactNumber}
                      {ownerModal.emailAddress ? ` · ${ownerModal.emailAddress}` : ''}
                    </div>
                    <div style={{ fontSize: '13.5px', color: '#475569', marginTop: '2px' }}>
                      {ownerModal.homeAddress || 'No address recorded'}
                    </div>
                  </div>

                  <div>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 800,
                        letterSpacing: '0.5px',
                        color: '#64748b',
                        textTransform: 'uppercase',
                        marginBottom: '10px',
                      }}
                    >
                      Associated Pet Records ({ownerModal.records.length})
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {ownerModal.records.map((petRec) => (
                        <div
                          key={petRec.petId}
                          style={{
                            border: '1px solid #e2e8f0',
                            borderRadius: '12px',
                            padding: '14px 16px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <div className="pet-cell">
                            <div className="pet-avatar">
                              {petRec.photoData ? (
                                <img src={petRec.photoData} alt={petRec.petName} />
                              ) : (
                                petRec.petName.slice(0, 1).toUpperCase()
                              )}
                            </div>
                            <div>
                              <div className="pet-cell-title">{petRec.petName}</div>
                              <div className="pet-cell-sub">
                                {petRec.species}
                                {petRec.breed ? ` · ${petRec.breed}` : ''}
                                {petRec.sex ? ` · ${petRec.sex}` : ''}
                              </div>
                              <div className="pet-cell-id">
                                {petRec.registrationNumber} · {petRec.registrationType} (
                                {formatCurrency(petRec.applicableFee)})
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span
                              className={`pill ${
                                petRec.registrationStatus === 'Active'
                                  ? 'pill-green'
                                  : 'pill-amber'
                              }`}
                            >
                              {petRec.registrationStatus}
                            </span>
                            <span
                              className={`pill ${
                                petRec.paymentStatus === 'Paid' ? 'pill-green' : 'pill-gray'
                              }`}
                            >
                              {petRec.paymentStatus}
                            </span>
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              onClick={() => {
                                setOwnerModal(null);
                                openEditModal(petRec);
                              }}
                            >
                              View / Update
                            </button>
                            <button
                              type="button"
                              className="row-delete-btn"
                              onClick={() => setConfirmDeleteRecord(petRec)}
                              title={`Delete ${petRec.petName}`}
                              aria-label={`Delete ${petRec.petName}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setOwnerModal(null)}
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      const targetId = ownerModal.id;
                      setOwnerModal(null);
                      onRegisterForOwner?.(targetId);
                    }}
                  >
                    <Plus size={16} />
                    Register another pet for {ownerModal.fullName.split(' ')[0]}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* View & Update Pet Record Modal (UC-02 / AD-02) */}
      {editingRecord && editForm && (
        <div className="modal-backdrop" onClick={() => !editSaving && setEditingRecord(null)}>
          <form
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Update record ${editingRecord.registrationNumber}`}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveUpdate}
          >
            <div className="modal-header">
              <div>
                <h3>
                  {editingRecord.petName} · {editingRecord.registrationNumber}
                </h3>
                <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
                  View QR identity and update pet, owner, or registration status fields
                </div>
              </div>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => setEditingRecord(null)}
                aria-label="Close edit modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body stack-lg">
              {/* Linked QR summary bar */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '13px',
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  {editingRecord.qrDataUrl && editingRecord.qrStatus === 'Active' && (
                    <img
                      src={editingRecord.qrDataUrl}
                      alt="Pet QR code"
                      style={{
                        width: '68px',
                        height: '68px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                      }}
                    />
                  )}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <strong style={{ color: '#0d2235' }}>
                        QR Payload: {editingRecord.codeValue || `REGIPAW:${editingRecord.registrationNumber}`}
                      </strong>
                      <span
                        className={`pill ${
                          editingRecord.qrStatus === 'Active' ? 'pill-green' : 'pill-amber'
                        }`}
                      >
                        QR {editingRecord.qrStatus}
                      </span>
                    </div>
                    <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '3px' }}>
                      Applicable Fee:{' '}
                      <strong>
                        {formatCurrency(
                          resolveFeeDisplay(
                            editForm.registration.registrationType,
                            editingRecord.applicableFee
                          )
                        )}
                      </strong>{' '}
                      ({editForm.registration.registrationType})
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {editingRecord.qrStatus === 'Active' && editingRecord.qrDataUrl ? (
                    <>
                      <a
                        className="btn-secondary btn-sm"
                        href={editingRecord.qrDataUrl}
                        download={`${editingRecord.registrationNumber}-${editingRecord.petName}-QR.png`}
                        style={{ textDecoration: 'none' }}
                      >
                        <Download size={14} />
                        QR PNG
                      </a>
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => {
                          const code = editingRecord.codeValue;
                          setEditingRecord(null);
                          onOpenScanner?.(code);
                        }}
                      >
                        <ScanLine size={14} />
                        Open in Scanner
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={handleRetryModalQr}
                      disabled={retryingQr}
                    >
                      <RefreshCw size={14} className={retryingQr ? 'spin' : ''} />
                      {retryingQr ? 'Generating...' : 'Retry QR Generation'}
                    </button>
                  )}
                </div>
              </div>

              {/* Pet fields */}
              <div className="field-grid">
                <Field label="Pet name" required>
                  <input
                    value={editForm.pet.petName}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        pet: { ...editForm.pet, petName: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="Species" required>
                  <select
                    value={editForm.pet.species}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        pet: { ...editForm.pet, species: e.target.value },
                      })
                    }
                  >
                    <option value="Dog">Dog</option>
                    <option value="Cat">Cat</option>
                    <option value="Other">Other</option>
                  </select>
                </Field>
                <Field label="Breed">
                  <input
                    value={editForm.pet.breed}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        pet: { ...editForm.pet, breed: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="Sex">
                  <select
                    value={editForm.pet.sex}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        pet: { ...editForm.pet, sex: e.target.value },
                      })
                    }
                  >
                    <option value="">Unspecified</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </Field>
                <Field label="Color / markings">
                  <input
                    value={editForm.pet.color}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        pet: { ...editForm.pet, color: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="Birth Date / Estimated Age">
                  <input
                    value={editForm.pet.birthDate}
                    placeholder="YYYY-MM-DD or estimated age"
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        pet: { ...editForm.pet, birthDate: e.target.value },
                      })
                    }
                  />
                </Field>
              </div>

              {/* Owner fields */}
              <div className="field-grid">
                <Field label="Owner's full name" required>
                  <input
                    value={editForm.owner.fullName}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        owner: { ...editForm.owner, fullName: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="Mobile number" required>
                  <input
                    value={editForm.owner.contactNumber}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        owner: { ...editForm.owner, contactNumber: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="Email address">
                  <input
                    type="email"
                    value={editForm.owner.emailAddress}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        owner: { ...editForm.owner, emailAddress: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="Address">
                  <input
                    value={editForm.owner.homeAddress}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        owner: { ...editForm.owner, homeAddress: e.target.value },
                      })
                    }
                  />
                </Field>
              </div>

              {/* Registration status & payment fields */}
              <div className="field-grid">
                <Field label="Registration type" required rightMeta="Annual: ₱200 · Perpetual: ₱600">
                  <select
                    value={editForm.registration.registrationType}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        registration: {
                          ...editForm.registration,
                          registrationType: e.target.value,
                        },
                      })
                    }
                  >
                    {!(editingRecord.registrationType in FEE_SCHEDULE) &&
                      editingRecord.registrationType && (
                        <option value={editingRecord.registrationType}>
                          {editingRecord.registrationType} (Historical —{' '}
                          {formatCurrency(editingRecord.applicableFee)})
                        </option>
                      )}
                    <option value="Annual Registration">Annual Registration — ₱200.00</option>
                    <option value="Perpetual Registration">Perpetual Registration — ₱600.00</option>
                  </select>
                </Field>
                <Field label="Registration date" required>
                  <input
                    type="date"
                    value={editForm.registration.registrationDate}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        registration: {
                          ...editForm.registration,
                          registrationDate: e.target.value,
                        },
                      })
                    }
                  />
                </Field>
                <Field label="Registration status" required>
                  <select
                    value={editForm.registration.registrationStatus}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        registration: {
                          ...editForm.registration,
                          registrationStatus: e.target.value,
                        },
                      })
                    }
                  >
                    <option value="Active">Active</option>
                    <option value="Pending verification">Pending verification</option>
                  </select>
                </Field>
                <Field label="Payment status" required>
                  <select
                    value={editForm.registration.paymentStatus}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        registration: {
                          ...editForm.registration,
                          paymentStatus: e.target.value,
                        },
                      })
                    }
                  >
                    <option value="Pending">Pending</option>
                    <option value="Paid">Paid</option>
                    <option value="Unpaid">Unpaid</option>
                  </select>
                </Field>
              </div>

              {editError && (
                <div className="alert-banner alert-error" role="alert">
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <div>{editError}</div>
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <button
                type="button"
                className="btn-danger-outline"
                onClick={() => setConfirmDeleteRecord(editingRecord)}
                disabled={editSaving}
              >
                <Trash2 size={16} />
                Delete record
              </button>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setEditingRecord(null)}
                  disabled={editSaving}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={editSaving}>
                  {editSaving ? (
                    <>
                      <LoaderCircle size={16} className="spin" />
                      Saving updates...
                    </>
                  ) : (
                    'Save changes'
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteRecord && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 60 }}
          onClick={() => !deleting && setConfirmDeleteRecord(null)}
        >
          <div
            className="modal-panel"
            style={{ width: 'min(480px, 100%)' }}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <AlertTriangle size={21} color="#dc2626" />
                <h3 id="delete-dialog-title">Delete pet record?</h3>
              </div>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => setConfirmDeleteRecord(null)}
                disabled={deleting}
                aria-label="Close delete confirmation"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <p style={{ margin: '0 0 12px', color: '#1e293b', fontSize: '14px' }}>
                Are you sure you want to permanently delete{' '}
                <strong>{confirmDeleteRecord.petName}</strong> (
                <code>{confirmDeleteRecord.registrationNumber}</code>) and its linked QR code?
              </p>
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '11px 14px',
                  fontSize: '13px',
                  color: '#475569',
                }}
              >
                {confirmDeleteRecord.ownerPetCount > 1 ? (
                  <>
                    Owner <strong>{confirmDeleteRecord.ownerName}</strong> has{' '}
                    <strong>{confirmDeleteRecord.ownerPetCount - 1}</strong> other registered{' '}
                    {confirmDeleteRecord.ownerPetCount - 1 === 1 ? 'pet' : 'pets'}, so the owner
                    profile will be kept.
                  </>
                ) : (
                  <>
                    This is the only pet linked to <strong>{confirmDeleteRecord.ownerName}</strong>,
                    so the owner profile will also be removed.
                  </>
                )}
              </div>

              {deleteError && (
                <div className="alert-banner alert-error" role="alert" style={{ marginTop: '12px' }}>
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <div>{deleteError}</div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setConfirmDeleteRecord(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? (
                  <>
                    <LoaderCircle size={16} className="spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Delete permanently
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
