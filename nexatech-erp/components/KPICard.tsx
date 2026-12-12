interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
}

export default function KPICard({ title, value, subtitle }: KPICardProps) {
  return (
    <div className="kpi-card">
      <p className="kpi-title">{title}</p>
      <p className="kpi-value">{value}</p>
      {subtitle && (
        <p className="text-xs text-nexatech-text-muted mt-1">{subtitle}</p>
      )}
    </div>
  );
}
