export default function SectionHeading({
  number,
  title,
  description,
  id,
  icon: Icon,
  actions = null,
}) {
  return (
    <div className="section-heading">
      {Icon && (
        <div className="section-icon" aria-hidden="true">
          <Icon size={20} />
        </div>
      )}
      <div className="section-heading-text">
        <h2 id={id}>{title}</h2>
        <p>{description}</p>
      </div>
      <div className="section-heading-right">
        {actions}
        {number && <span className="section-step">{number}</span>}
      </div>
    </div>
  );
}
