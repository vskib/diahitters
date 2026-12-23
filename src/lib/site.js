/**
 * Photos of real athletes. Set this to false to stop showing them all at once (plain navy is
 * shown instead), for example if permission to use them is refused. Files in public/images stay
 * reachable by URL, so delete hero, team, mens and womens.jpg there as well.
 */
export const SHOW_ATHLETE_PHOTOS = true

/** Shown on the legal pages, e.g. 'hello@example.com'. Leave empty until there is one. */
export const ORGANIZER_CONTACT = ''

/** Where each photo came from and the licence stated there. Update this when a photo changes. */
export const PHOTO_CREDITS = [
  { where: 'Home page banner', what: 'Philippines vs Tunisia, 2025 World Championship', by: 'Presidential Communications Office', licence: 'Public domain (Philippine government work)', url: 'https://commons.wikimedia.org/wiki/File:2025-09-12_%E2%80%93_PBBM_officially_opens_FIVB_Volleyball_Men%E2%80%99s_World_Championship_2025_(04).jpg' },
  { where: 'Team banners', what: 'Alas Pilipinas, 2025 World Championship', by: 'Presidential Communications Office', licence: 'Public domain (Philippine government work)', url: 'https://commons.wikimedia.org/wiki/File:2025-09-12_%E2%80%93_PBBM_officially_opens_FIVB_Volleyball_Men%E2%80%99s_World_Championship_2025_(05).jpg' },
  { where: "Men's and Mixed divisions", what: 'Bryan Bagunas, 2025 SEA Games', by: 'Philippine Sports Commission', licence: 'Public domain (Philippine government work)', url: 'https://commons.wikimedia.org/wiki/File:Bryan_Bagunas_2025_SEA_Games.jpg' },
  { where: "Women's and Mixed divisions", what: 'Alyssa Valdez, 2025 PVL Invitational Conference', by: 'Phil2011.13', licence: 'CC0', url: 'https://commons.wikimedia.org/wiki/File:2025_PVL_IC_Creamline_AlyssaValdez_1.jpg' }
]

export const photoUrl = name => (SHOW_ATHLETE_PHOTOS ? `url(/images/${name}.jpg)` : 'none')
