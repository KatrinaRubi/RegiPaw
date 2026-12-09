import { useState } from 'react';
import Sidebar from './components/Sidebar.jsx';
import PetRegistration from './pages/PetRegistration.jsx';
import PetRecords from './pages/PetRecords.jsx';
import QrScanner from './pages/QrScanner.jsx';

const PAGE_META = {
  registration: {
    title: 'Pet Registration',
    subtitle: 'Create a new pet registration and QR identity.',
  },
  records: {
    title: 'Pet Records',
    subtitle: 'Find, review, and update registered pet records and multi-pet owners.',
  },
  scanner: {
    title: 'QR Scanner',
    subtitle: 'Retrieve a pet profile using its RegiPaw QR code.',
  },
};

export default function App() {
  const [activePage, setActivePage] = useState('registration');
  const [preselectedOwnerId, setPreselectedOwnerId] = useState('');
  const [preselectedQrCode, setPreselectedQrCode] = useState('');
  const [recordsOwnerFilter, setRecordsOwnerFilter] = useState('');

  function navigateTo(page, options = {}) {
    if (options.ownerId !== undefined) setPreselectedOwnerId(options.ownerId);
    if (options.qrCode !== undefined) setPreselectedQrCode(options.qrCode);
    if (options.recordsOwnerId !== undefined) setRecordsOwnerFilter(options.recordsOwnerId);
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const meta = PAGE_META[activePage] || PAGE_META.registration;

  return (
    <div className="portal-shell">
      <Sidebar
        activePage={activePage}
        onNavigate={(page) => {
          if (page !== 'records') setRecordsOwnerFilter('');
          navigateTo(page);
        }}
      />

      <div className="portal-workspace">
        <header className="portal-topbar">
          <div className="topbar-titles">
            <p className="topbar-eyebrow">REGIPAW STAFF PORTAL</p>
            <h1>{meta.title}</h1>
            <p className="topbar-subtitle">{meta.subtitle}</p>
          </div>

          <div className="staff-badge" aria-label="Signed-in staff member">
            <div className="staff-avatar" aria-hidden="true">JD</div>
            <div className="staff-info">
              <strong>Juan Dela Cruz</strong>
              <span>DVMF Registration Staff</span>
            </div>
          </div>
        </header>

        <main className="portal-main">
          {activePage === 'registration' && (
            <PetRegistration
              preselectedOwnerId={preselectedOwnerId}
              onConsumePreselectedOwner={() => setPreselectedOwnerId('')}
              onOpenRecords={(ownerId = '') => navigateTo('records', { recordsOwnerId: ownerId })}
              onOpenScanner={(codeValue = '') => navigateTo('scanner', { qrCode: codeValue })}
            />
          )}

          {activePage === 'records' && (
            <PetRecords
              initialOwnerId={recordsOwnerFilter}
              onClearInitialOwner={() => setRecordsOwnerFilter('')}
              onRegisterForOwner={(ownerId) => navigateTo('registration', { ownerId })}
              onOpenScanner={(codeValue) => navigateTo('scanner', { qrCode: codeValue })}
            />
          )}

          {activePage === 'scanner' && (
            <QrScanner
              initialCode={preselectedQrCode}
              onConsumeInitialCode={() => setPreselectedQrCode('')}
              onOpenOwnerRecords={(ownerId) => navigateTo('records', { recordsOwnerId: ownerId })}
            />
          )}
        </main>

        <footer className="portal-footer">
          <span>RegiPaw · Cebu City DVMF staff prototype</span>
          <span>Authorized personnel use only</span>
        </footer>
      </div>
    </div>
  );
}
