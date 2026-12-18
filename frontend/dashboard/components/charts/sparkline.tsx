export function Sparkline({
  values,
  color = "#8b5cf6",
  height = 32,
  className,
  label,
}: {
  values: number[];
  color?: string;
  height?: number;
  className?: string;
  label?: string;
}) {
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${height - 2 - (v / max) * (height - 4)}`).join(" ");
  return (
    <svg
      viewBox={`0 0 100 ${height}`}
      preserveAspectRatio="none"
      className={className ?? "h-8 w-full"}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <polygon points={`0,${height} ${pts} 100,${height}`} fill={color} fillOpacity={0.15} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
