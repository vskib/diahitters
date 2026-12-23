import { photoUrl } from '../lib/site.js'

// Division photos in public/images. Until a file is there, plain club blue shows instead.
// position picks the part of the photo that stays visible: across, then down.
const PHOTOS = {
  Mens: { file: 'mens', position: 'center 20%' },
  Womens: { file: 'womens', position: 'center 20%' },
  Mixed: { file: 'mixed', position: 'center 20%' }
}

/** Fills its parent, which must be positioned. */
export default function DivisionPhoto ({ division }) {
  const photo = PHOTOS[division]
  return (
    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-royal to-midnight">
      {photo && (
        <div className="absolute inset-0 bg-cover bg-no-repeat"
          style={{ backgroundImage: photoUrl(photo.file), backgroundPosition: photo.position }} />
      )}
    </div>
  )
}
