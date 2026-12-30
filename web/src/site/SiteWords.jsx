// A line of a large heading. Its words come up one after another, as if out of water. A reader hears one plain line.
export default function SiteWords({ children, from = 0 }) {
  const all = children.split(' ');
  return (
    <span className="s-w-line">
      {all.map((w, i) => (
        <span key={`${i}${w}`} className="s-w" style={{ '--n': from + i }}>
          <span>{w}</span>
          {i < all.length - 1 && ' '}
        </span>
      ))}
    </span>
  );
}
