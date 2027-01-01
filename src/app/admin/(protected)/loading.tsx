export default function AdminLoading() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-6">
      <div className="bg-surface-raised h-8 w-64 rounded-lg" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div className="bg-surface-raised h-28 rounded-2xl" key={index} />
        ))}
      </div>
      <div className="bg-surface-raised h-72 rounded-2xl" />
    </div>
  );
}
