import { useMemo, useState } from 'react';
import { Search, UserRound } from 'lucide-react';
import Field from './Field.jsx';
import SectionHeading from './SectionHeading.jsx';

export default function OwnerForm({
  ownerMode,
  onModeChange,
  owner,
  onOwnerChange,
  ownerId,
  onOwnerIdChange,
  owners,
  loading,
}) {
  const [ownerFilter, setOwnerFilter] = useState('');

  const filteredOwners = useMemo(() => {
    const q = ownerFilter.trim().toLowerCase();
    if (!q) return owners;
    return owners.filter(
      (item) =>
        item.fullName.toLowerCase().includes(q) ||
        item.contactNumber.toLowerCase().includes(q) ||
        (item.emailAddress || '').toLowerCase().includes(q) ||
        (item.homeAddress || '').toLowerCase().includes(q) ||
        (item.pets || []).some(
          (p) =>
            p.petName.toLowerCase().includes(q) ||
            (p.registrationNumber || '').toLowerCase().includes(q)
        )
    );
  }, [owners, ownerFilter]);

  const selectedOwner = useMemo(
    () => owners.find((item) => item.id === ownerId) || null,
    [owners, ownerId]
  );

  const toggleControls = (
    <div className="segmented-toggle" role="group" aria-label="Owner selection mode">
      <button
        type="button"
        className={ownerMode === 'new' ? 'active' : ''}
        onClick={() => onModeChange('new')}
      >
        New Owner
      </button>
      <button
        type="button"
        className={ownerMode === 'existing' ? 'active' : ''}
        onClick={() => onModeChange('existing')}
      >
        Existing Owner
      </button>
    </div>
  );

  return (
    <section className="portal-card" aria-labelledby="owner-heading">
      <SectionHeading
        number="01"
        title="Owner Information"
        description={
          ownerMode === 'existing'
            ? 'Select an existing owner (for multi-pet registration) or add a new owner.'
            : 'Enter the pet owner contact details or link to an existing owner record.'
        }
        id="owner-heading"
        icon={UserRound}
        actions={toggleControls}
      />

      {ownerMode === 'existing' ? (
        <>
          <div className="field-grid" style={{ marginBottom: '18px' }}>
            <Field label="Filter existing owners" rightMeta="Name, contact, or pet">
              <input
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
                placeholder="Type owner name, contact number, or pet name..."
              />
            </Field>

            <Field label="Select existing owner" required>
              <select
                value={ownerId}
                onChange={(e) => onOwnerIdChange(e.target.value)}
              >
                <option value="">
                  {loading ? 'Loading owners...' : `Choose an owner (${filteredOwners.length})`}
                </option>
                {filteredOwners.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.fullName} · {item.contactNumber} ({item.petCount}{' '}
                    {item.petCount === 1 ? 'pet' : 'pets'})
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {selectedOwner && (
            <div className="linked-owner-banner">
              <div className="linked-owner-main">
                <Search size={18} className="linked-owner-icon" />
                <div>
                  <div className="linked-owner-title">
                    Linked Existing Owner: {selectedOwner.fullName} · {selectedOwner.contactNumber}
                  </div>
                  <div className="linked-owner-sub">
                    {selectedOwner.pets?.length > 0 ? (
                      <>
                        Existing pets linked:{' '}
                        {selectedOwner.pets
                          .map((p) => `${p.petName} (${p.registrationNumber})`)
                          .join(', ')}{' '}
                        — New pet will be associated under this owner record.
                      </>
                    ) : (
                      'No pets currently linked — New pet will be associated under this owner record.'
                    )}
                  </div>
                </div>
              </div>
              <span className="pill pill-green">Existing Owner Selected</span>
            </div>
          )}

          <div className="field-grid">
            <Field label="Full Name" required>
              <input value={selectedOwner?.fullName || ''} readOnly placeholder="Select an existing owner above" />
            </Field>
            <Field label="Contact Number" required badge="CONFIRM FIELD WITH DVMF">
              <input value={selectedOwner?.contactNumber || ''} readOnly placeholder="—" />
            </Field>
            <Field label="Email Address">
              <input value={selectedOwner?.emailAddress || ''} readOnly placeholder="—" />
            </Field>
            <Field label="Address" badge="CONFIRM FIELD WITH DVMF">
              <input value={selectedOwner?.homeAddress || ''} readOnly placeholder="—" />
            </Field>
          </div>
        </>
      ) : (
        <div className="field-grid">
          <Field label="Full Name" required>
            <input
              autoComplete="name"
              value={owner.fullName}
              onChange={(e) => onOwnerChange({ ...owner, fullName: e.target.value })}
              placeholder="e.g. Maria L. Santos"
            />
          </Field>

          <Field
            label="Contact Number"
            required
            badge="CONFIRM FIELD WITH DVMF"
            hint="Use digits, spaces, +, -, or parentheses (e.g. 0917 654 3210)."
          >
            <input
              type="tel"
              autoComplete="tel"
              value={owner.contactNumber}
              onChange={(e) => onOwnerChange({ ...owner, contactNumber: e.target.value })}
              placeholder="e.g. 0917 654 3210"
            />
          </Field>

          <Field label="Email Address" rightMeta="Optional">
            <input
              type="email"
              autoComplete="email"
              value={owner.emailAddress}
              onChange={(e) => onOwnerChange({ ...owner, emailAddress: e.target.value })}
              placeholder="e.g. maria.santos@example.com"
            />
          </Field>

          <Field label="Address" badge="CONFIRM FIELD WITH DVMF">
            <input
              autoComplete="street-address"
              value={owner.homeAddress}
              onChange={(e) => onOwnerChange({ ...owner, homeAddress: e.target.value })}
              placeholder="House number, street, barangay, Cebu City"
            />
          </Field>
        </div>
      )}
    </section>
  );
}
