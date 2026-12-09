export default function Field({
  label,
  required = false,
  badge = '',
  rightMeta = '',
  hint = '',
  className = '',
  children,
}) {
  return (
    <div className={`field ${className}`.trim()}>
      <div className="field-header">
        <span className="field-label">
          {label}
          {required && <i aria-hidden="true">*</i>}
        </span>
        {badge && <span className="field-badge">{badge}</span>}
        {!badge && rightMeta && <span className="field-right-meta">{rightMeta}</span>}
      </div>
      {children}
      {hint && <small className="field-note">{hint}</small>}
    </div>
  );
}
