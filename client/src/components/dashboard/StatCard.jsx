import KpiCard from '../ui/KpiCard';

export default function StatCard({ label, value, helper, icon, tone = 'primary', to = '' }) {
  const mappedTone =
    tone === 'accent'
      ? 'warning'
      : tone === 'danger'
        ? 'danger'
        : tone === 'success' || tone === 'teal'
          ? 'teal'
          : 'blue';

  return <KpiCard label={label} value={value} helper={helper} icon={icon} tone={mappedTone} to={to} />;
}
