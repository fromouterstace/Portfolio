export type Bar = { label: string; value: number; text: string };

export default function Bars({ title, bars }: { title: string; bars: Bar[] }) {
  const max = Math.max(...bars.map((b) => b.value));
  return (
    <ul className="bars" aria-label={title}>
      {bars.map((b) => (
        <li key={b.label}>
          <span>{b.label}</span>
          <i style={{ width: (b.value / max) * 100 + "%" }} />
          <strong>{b.text}</strong>
        </li>
      ))}
    </ul>
  );
}
