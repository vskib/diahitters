export function Skeleton({ className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`block animate-pulse rounded-md bg-[#DFE7F1] ${className}`}
    />
  )
}

export function Loading({ children, className = '' }) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  )
}

const many = (count, item) => Array.from({ length: count }, (_, i) => item(i))

export function SkeletonCards({
  count = 3,
  className = 'grid md:grid-cols-2 xl:grid-cols-3 gap-[14px] md:gap-[22px]'
}) {
  return (
    <Loading className={className}>
      {many(count, i => (
        <div key={i} className="dh-card p-5 sm:p-6 space-y-3.5">
          <Skeleton className="h-6 w-3/5" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
    </Loading>
  )
}

export function SkeletonRows({ count = 4 }) {
  return (
    <Loading className="dh-card divide-y divide-rule">
      {many(count, i => (
        <div key={i} className="flex items-center gap-4 px-4 sm:px-6 py-4">
          <Skeleton className="h-9 w-9 shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-8 w-20 shrink-0" />
        </div>
      ))}
    </Loading>
  )
}

export function SkeletonBracket() {
  return (
    <Loading className="flex gap-[62px] overflow-hidden">
      {[4, 2, 1].map((matches, column) => (
        <div
          key={column}
          className={`w-full md:w-[380px] shrink-0 flex-col gap-4 ${column ? 'hidden md:flex' : 'flex'}`}
        >
          <Skeleton className="h-[50px] w-full" />
          <div className="flex-1 flex flex-col justify-around gap-4">
            {many(matches, i => (
              <div key={i} className="dh-card p-4 space-y-3">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </Loading>
  )
}

export function SkeletonForm() {
  return (
    <Loading className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-[30px] items-start">
      <div className="dh-card p-5 sm:p-8 space-y-6">
        <Skeleton className="h-8 w-full" />
        {many(4, i => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-12 w-full" />
          </div>
        ))}
      </div>
      <div className="dh-card overflow-hidden hidden lg:block">
        <Skeleton className="h-[156px] w-full !rounded-none" />
        <div className="p-6 space-y-5">
          {many(4, i => (
            <Skeleton key={i} className="h-5 w-4/5" />
          ))}
        </div>
      </div>
    </Loading>
  )
}
