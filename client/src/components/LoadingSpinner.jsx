export default function LoadingSpinner({ size = 'md' }) {
  const spinnerClass = size === 'lg' ? 'spinner-lg' : 'spinner'

  return (
    <div className="flex items-center justify-center py-12">
      <div className={spinnerClass} />
    </div>
  )
}
