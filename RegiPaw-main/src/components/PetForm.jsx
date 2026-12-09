import { Calendar, PawPrint, Upload } from 'lucide-react';
import Field from './Field.jsx';
import SectionHeading from './SectionHeading.jsx';

export default function PetForm({ pet, onPetChange, photoData, onPhotoSelect }) {
  return (
    <section className="portal-card" aria-labelledby="pet-heading">
      <SectionHeading
        number="02"
        title="Pet Information"
        description="Basic identifying information for the pet."
        id="pet-heading"
        icon={PawPrint}
      />

      <div className="field-grid">
        <Field label="Pet Name" required>
          <input
            value={pet.petName}
            onChange={(e) => onPetChange({ ...pet, petName: e.target.value })}
            placeholder="e.g. Bantay"
          />
        </Field>

        <Field label="Species" required>
          <select
            value={pet.species}
            onChange={(e) => onPetChange({ ...pet, species: e.target.value })}
          >
            <option value="">Select species</option>
            <option value="Dog">Dog</option>
            <option value="Cat">Cat</option>
            <option value="Other">Other</option>
          </select>
        </Field>

        <Field label="Breed" badge="CONFIRM FIELD WITH DVMF">
          <input
            value={pet.breed}
            onChange={(e) => onPetChange({ ...pet, breed: e.target.value })}
            placeholder="e.g. Aspin, Domestic shorthair"
          />
        </Field>

        <Field label="Sex">
          <select
            value={pet.sex}
            onChange={(e) => onPetChange({ ...pet, sex: e.target.value })}
          >
            <option value="">Select Male or Female (if known)</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
        </Field>

        <Field label="Color / Markings" badge="CONFIRM FIELD WITH DVMF">
          <input
            value={pet.color}
            onChange={(e) => onPetChange({ ...pet, color: e.target.value })}
            placeholder="e.g. Brown with white chest"
          />
        </Field>

        <Field label="Birth Date / Estimated Age" badge="IF KNOWN">
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              value={pet.birthDate}
              onChange={(e) => onPetChange({ ...pet, birthDate: e.target.value })}
              placeholder="YYYY-MM-DD or estimated age (e.g. 2 years)"
            />
            <label
              className="btn-secondary"
              style={{
                width: '44px',
                padding: 0,
                position: 'relative',
                flexShrink: 0,
                cursor: 'pointer',
              }}
              title="Pick a calendar date"
            >
              <Calendar size={16} />
              <input
                type="date"
                aria-label="Pick birth date from calendar"
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: 0,
                  cursor: 'pointer',
                  padding: 0,
                }}
                onChange={(e) => {
                  if (e.target.value) {
                    onPetChange({ ...pet, birthDate: e.target.value });
                  }
                }}
              />
            </label>
          </div>
        </Field>

        <Field label="Photo" rightMeta="Optional file upload" className="span-two">
          <label className="photo-picker">
            <input
              id="pet-photo"
              type="file"
              accept="image/*"
              onChange={(e) => onPhotoSelect(e.target.files?.[0])}
            />
            <Upload size={17} />
            <span>
              {photoData ? 'Pet photo attached (click to replace)' : 'Choose an optional pet photo'}
            </span>
            {photoData && <img src={photoData} alt="Selected pet preview" />}
          </label>
        </Field>
      </div>
    </section>
  );
}
