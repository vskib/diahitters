import { photoUrl } from '../lib/site.js'

// Division photos in public/images. Until a file is there, a plain panel shows instead.
// position picks the part of the photo that stays visible: across, then down.
const PHOTOS = {
  Mens: { file: 'mens', position: 'center 20%' },
  Womens: { file: 'womens', position: 'center 20%' },
  Mixed: { file: 'mixed', position: 'center 20%' }
}

/** Fills its parent, which must be positioned. The label shows only while there is no photo. */
export default function DivisionPhoto({ division, label }) {
  const photo = PHOTOS[division]
  return (
    <div aria-hidden="true" className="absolute inset-0 bg-royal">
      {label && (
        <span className="dh-heading absolute inset-0 grid place-items-center text-[22px] text-white">
          {label}
        </span>
      )}
      {photo && (
        <div
          className="absolute inset-0 bg-cover bg-no-repeat"
          style={{ backgroundImage: photoUrl(photo.file), backgroundPosition: photo.position }}
        />
      )}
    </div>
  )
}
