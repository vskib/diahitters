/**
 * Shuffle Game team generator.
 *
 * mode: 'random'   - pure random
 *       'position' - spreads each position evenly over the teams
 *       'skill'    - evens out total skill (A = 3, B = 2, C = 1)
 *
 * Teams are always built in pairs, so every team has an opponent. Everyone
 * left over goes to the sit-out queue, and is first in line next time.
 */

const WEIGHT = { A: 3, B: 2, C: 1 }
// Players who left their skill out count as average.
const weight = p => WEIGHT[p.skill_tier] ?? WEIGHT.B

export const teamSkill = team => team.reduce((sum, p) => sum + weight(p), 0)

function shuffled(list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * @param players       every player; only checked-in ones are used
 * @param previousTeams current teams (arrays of players), used for locks
 * @param lockedIds     Set of player ids that must stay on their current team
 * @param waitingIds    Set of player ids that sat out last time
 * @returns {{ teams: object[][], sitOut: object[] }}
 */
export function generateTeams(
  players,
  {
    teamSize = 6,
    mode = 'random',
    previousTeams = [],
    lockedIds = new Set(),
    waitingIds = new Set()
  } = {}
) {
  const present = players.filter(p => p.checked_in)
  const teamCount = Math.floor(present.length / (teamSize * 2)) * 2
  if (!teamCount) return { teams: [], sitOut: present }

  const byId = new Map(present.map(p => [p.id, p]))
  const teams = Array.from({ length: teamCount }, (_, i) =>
    (previousTeams[i] || [])
      .filter(p => lockedIds.has(p.id) && byId.has(p.id))
      .slice(0, teamSize)
      .map(p => byId.get(p.id))
  )

  const seated = new Set(teams.flat().map(p => p.id))
  const free = shuffled(present.filter(p => !seated.has(p.id))).sort(
    (a, b) => waitingIds.has(b.id) - waitingIds.has(a.id)
  )
  const openSeats = teamCount * teamSize - seated.size
  const sitOut = free.slice(openSeats)

  let drafting = shuffled(free.slice(0, openSeats))
  if (mode === 'position') {
    drafting.sort((a, b) => (a.position || '').localeCompare(b.position || ''))
  }
  if (mode === 'skill') {
    drafting.sort((a, b) => weight(b) - weight(a))
  }

  const cost = (team, player) => {
    if (mode === 'position') return team.filter(p => p.position === player.position).length
    if (mode === 'skill') return teamSkill(team)
    return 0
  }

  for (const player of drafting) {
    const target = shuffled(teams.filter(t => t.length < teamSize)).sort(
      (a, b) => cost(a, player) - cost(b, player) || a.length - b.length
    )[0]
    target.push(player)
  }

  return { teams, sitOut }
}
