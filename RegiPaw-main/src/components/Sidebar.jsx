import { FileSpreadsheet, PawPrint, Plus, ScanLine, Sparkles } from 'lucide-react';

const NAV_ITEMS = [
  {
    id: 'registration',
    title: 'Pet Registration',
    subtitle: 'Register a new pet',
    icon: Plus,
  },
  {
    id: 'records',
    title: 'Pet Records',
    subtitle: 'Search and update',
    icon: FileSpreadsheet,
  },
  {
    id: 'scanner',
    title: 'QR Scanner',
    subtitle: 'Retrieve a pet profile',
    icon: ScanLine,
  },
];

export default function Sidebar({ activePage, onNavigate }) {
  return (
    <aside className="portal-sidebar" aria-label="Primary navigation">
      <div className="sidebar-brand">
        <div className="sidebar-logo" aria-hidden="true">
          <PawPrint size={22} strokeWidth={2.3} />
        </div>
        <div>
          <div className="sidebar-brand-title">RegiPaw</div>
          <div className="sidebar-brand-sub">Cebu City DVMF</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`sidebar-nav-item ${active ? 'active' : ''}`}
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
            >
              <span className="sidebar-nav-icon" aria-hidden="true">
                <Icon size={18} strokeWidth={2.1} />
              </span>
              <span className="sidebar-nav-copy">
                <strong>{item.title}</strong>
                <small>{item.subtitle}</small>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="agency-seal" aria-hidden="true">
          <Sparkles size={15} />
        </div>
        <div>
          <div className="agency-city">CITY OF CEBU</div>
          <div className="agency-dept">Department of Veterinary Medicine and Fisheries</div>
        </div>
      </div>
    </aside>
  );
}
