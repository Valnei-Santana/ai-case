interface PageHeaderProps {
  kicker: string;
  title: string;
  description?: string;
}

export function PageHeader({ kicker, title, description }: PageHeaderProps) {
  return (
    <div className="page-header">
      <p className="page-header__kicker">{kicker}</p>
      <h1 className="page-header__title">{title}</h1>
      {description && <p className="page-header__description">{description}</p>}
    </div>
  );
}
