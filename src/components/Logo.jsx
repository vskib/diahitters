export default function Logo({ size = 48, className = '' }) {
  return (
    <img
      src="/images/logo.png"
      alt=""
      width={size}
      height={size}
      className={`shrink-0 rounded-full object-cover ${className}`}
    />
  )
}
