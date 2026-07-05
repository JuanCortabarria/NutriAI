export default function AppLoading() {
  return (
    <div className="flex flex-1 items-center justify-center py-24">
      <div
        className="size-6 animate-spin rounded-full border-2 border-muted border-t-primary"
        role="status"
        aria-label="Loading"
      />
    </div>
  );
}
