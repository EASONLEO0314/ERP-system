export default function DashboardLoading() {
  return (
    <div className="flex h-screen bg-muted/30">
      {/* Sidebar skeleton */}
      <div className="hidden md:block fixed left-0 top-0 h-screen w-64 border-r bg-card">
        <div className="border-b px-6 py-5">
          <div className="h-6 w-32 bg-muted rounded animate-pulse" />
          <div className="mt-2 h-4 w-24 bg-muted rounded animate-pulse" />
          <div className="mt-2 h-5 w-20 bg-muted rounded animate-pulse" />
        </div>
        <div className="p-4 space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-9 w-full bg-muted rounded animate-pulse" />
          ))}
        </div>
      </div>
      {/* Main content skeleton */}
      <div className="flex flex-1 flex-col md:ml-64">
        <div className="p-6 space-y-4">
          <div className="h-8 w-48 bg-muted rounded animate-pulse" />
          <div className="h-4 w-96 bg-muted rounded animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
            <div className="h-32 bg-muted rounded animate-pulse" />
            <div className="h-32 bg-muted rounded animate-pulse" />
            <div className="h-32 bg-muted rounded animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}