// The moments in the 3D scenes that have a sound. The opening whoosh isn't here: it plays as soon as a replay starts.

export const HIT = 1.5 // Seconds until the ball hits the diamond.
export const TOUCHES = [0.1, 0.42, 0.74] // How far through the story the ball is passed, set and spiked.

export const OPENING = [[HIT, 'smash'], [HIT + 0.1, 'title']]
export const RALLY = [[TOUCHES[0], 'pass'], [TOUCHES[1], 'set'], [TOUCHES[2], 'spike']]

const JUMP = 0.25 // A bigger step than this is a jump or a paused tab, not the scene playing.

/** The names of the marks reached going from `last` to `now`. Going backwards reaches none. */
export const passed = (marks, last, now) =>
  last === null || now - last > JUMP ? [] : marks.filter(([at]) => last < at && at <= now).map(([, name]) => name)
