import { Image as ImageIcon } from './icons.js'
import { photoUrl } from '../lib/site.js'

// Division photos in public/images. Until a file is there, a placeholder shows instead.
// position picks the part of the photo that stays visible: across, then down.
const PHOTOS = {
  Mens: { file: 'mens', position: 'center 20%' },
  Womens: { file: 'womens', position: 'center 20%' },
  Mixed: { file: 'mixed', position: 'center 20%' }
}

/** Fills its parent, which must be positioned. className adjusts the placeholder. */
export default function DivisionPhoto({ division, className = '' }) {
  const photo = PHOTOS[division]
  return (
    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-royal to-midnight">
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center gap-2 text-center text-white/70 ${className}`}
      >
        <ImageIcon size={34} />
        <span className="text-xs font-semibold">Photo coming soon</span>
      </div>
      {photo && (
        <div
          className="absolute inset-0 bg-cover bg-no-repeat"
          style={{ backgroundImage: photoUrl(photo.file), backgroundPosition: photo.position }}
        />
      )}
    </div>
  )
}
