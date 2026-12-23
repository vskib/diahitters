// The club's details on the About page. Anything left null shows as "Coming soon".

export const STORY = [
  { touch: 'The pass', about: 'How the club began', year: null, text: null },
  { touch: 'The set', about: 'How it became a team', year: null, text: null },
  { touch: 'The spike', about: 'Where the club is now', year: null, text: null }
]

/** Set this to true to show the members section, with the 3D jersey, on the About page. */
export const SHOW_MEMBERS = false

/** Until the real roster is in, there is one entry for each position. Add as many members as you like. */
export const MEMBERS = [
  { role: 'Setter', name: null, number: null, since: null },
  { role: 'Outside hitter', name: null, number: null, since: null },
  { role: 'Middle blocker', name: null, number: null, since: null },
  { role: 'Opposite hitter', name: null, number: null, since: null },
  { role: 'Libero', name: null, number: null, since: null }
]

export const DUTIES = {
  Setter: 'Takes the second touch and decides who gets to attack.',
  'Outside hitter': 'Attacks from the left side and helps receive serve.',
  'Middle blocker': 'Hits quick sets and leads the block at the net.',
  'Opposite hitter': 'Attacks from the right side, across from the setter.',
  Libero: 'The back-row defender, in a different color jersey.'
}
