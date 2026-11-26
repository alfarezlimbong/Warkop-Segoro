// Skeleton.jsx
export default function Skeleton({ baris = 3 }) {
  return (
    <div>
      {Array.from({ length: baris }).map((_, i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  );
}