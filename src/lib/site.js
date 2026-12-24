/**
 * Photos of real athletes. Set this to false to stop showing them all at once (plain navy is
 * shown instead), for example if permission to use them is refused. Files in public/images stay
 * reachable by URL, so delete hero, team, mens, womens and mixed.jpg there as well.
 */
export const SHOW_ATHLETE_PHOTOS = true

/** Shown on the legal pages, e.g. 'hello@example.com'. Leave empty until there is one. */
export const ORGANIZER_CONTACT = ''

/** Where each photo came from and the licence stated there. Add an entry for each division photo you add. */
export const PHOTO_CREDITS = [
  {
    where: 'Home page banner',
    what: 'Philippines vs Tunisia, 2025 World Championship',
    by: 'Presidential Communications Office',
    licence: 'Public domain (Philippine government work)',
    url: 'https://commons.wikimedia.org/wiki/File:2025-09-12_%E2%80%93_PBBM_officially_opens_FIVB_Volleyball_Men%E2%80%99s_World_Championship_2025_(04).jpg'
  },
  {
    where: 'Team banners',
    what: 'Alas Pilipinas, 2025 World Championship',
    by: 'Presidential Communications Office',
    licence: 'Public domain (Philippine government work)',
    url: 'https://commons.wikimedia.org/wiki/File:2025-09-12_%E2%80%93_PBBM_officially_opens_FIVB_Volleyball_Men%E2%80%99s_World_Championship_2025_(05).jpg'
  }
]

/** The league whose clubs appear in the demo tournament (src/utils/sample.js). */
export const TEAM_CREDITS = [
  {
    league: 'Premier Volleyball League (PVL)',
    teams: '2026 All-Filipino Conference',
    url: 'https://en.wikipedia.org/wiki/2026_Premier_Volleyball_League_All-Filipino_Conference'
  }
]

export const photoUrl = name => (SHOW_ATHLETE_PHOTOS ? `url(/images/${name}.jpg)` : 'none')
