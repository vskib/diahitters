import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { divisionLabel, formatDateTime, formatWhen } from '../../utils/format.js'
import { scoringText } from '../../utils/scoring.js'

/** Opens the print window for its children, then calls onDone. Hidden on screen; see .dh-print in index.css. */
export function PrintPage({ onDone, children }) {
  useEffect(() => {
    document.body.classList.add('dh-printing')
    window.addEventListener('afterprint', onDone)
    const timer = setTimeout(() => window.print(), 100)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('afterprint', onDone)
      document.body.classList.remove('dh-printing')
    }
  }, [])
  return createPortal(<div className="dh-print">{children}</div>, document.body)
}

export function TeamSheets({ tournament, teams }) {
  return tournament.divisions.map(division => {
    const list = teams.filter(t => t.division === division)
    return (
      list.length > 0 && (
        <section key={division} className="dh-sheet">
          <h1>
            {tournament.name}: {divisionLabel(division)}
          </h1>
          <p>
            {formatWhen(tournament)} · {tournament.venue || 'Venue to be announced'} · {list.length}{' '}
            {list.length === 1 ? 'team' : 'teams'}
          </p>
          {list.map(t => (
            <div key={t.id} className="dh-sheet-block">
              <h2>
                ☐ {t.team_name} <small>{t.tracking_code}</small>
              </h2>
              <p>
                Captain: {t.captain_name} · {t.contact_number}
              </p>
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '12%' }}>Jersey #</th>
                    <th>Player</th>
                    <th style={{ width: '20%' }}>Position</th>
                    <th style={{ width: '14%' }}>Present</th>
                  </tr>
                </thead>
                <tbody>
                  {t.players.map(p => (
                    <tr key={p.id}>
                      <td>{p.jersey_number ?? ''}</td>
                      <td>{p.player_name}</td>
                      <td>{p.position}</td>
                      <td />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>
      )
    )
  })
}

const BLANK = { id: 'blank', division: '', round_name: '' }
const line = '____________________'

export function ScoreSheets({ tournament, matches, teams }) {
  const points = Math.ceil(((tournament.points_to_win || 25) + 10) / 10) * 10
  const thirdPoints = Math.ceil(((tournament.third_set_points || 15) + 5) / 10) * 10
  const sets = tournament.best_of === 3 ? [1, 2, 3] : [0]
  const jerseys = id =>
    (teams.find(t => t.id === id)?.players || [])
      .map(p => p.jersey_number)
      .filter(n => n != null)
      .join(', ')

  return (matches.length ? matches : [BLANK]).map(m => (
    <section key={m.id} className="dh-sheet">
      <h1>Score sheet</h1>
      <p>
        <b>{tournament.name}</b> · {scoringText(tournament) || 'No point limit'}
      </p>
      <p>
        Division: {divisionLabel(m.division) || line} · Round: {m.round_name || line} · Court:{' '}
        {m.court_number ?? '____'} · Time: {m.scheduled_at ? formatDateTime(m.scheduled_at) : line}
      </p>
      {[
        ['A', m.team_a],
        ['B', m.team_b]
      ].map(([side, team]) => (
        <div key={side} className="dh-sheet-block">
          <h2>
            Team {side}: {team?.team_name || line}
          </h2>
          <p>Jersey numbers: {jerseys(team?.id) || line + line}</p>
          {sets.map(set => (
            <div key={set}>
              {set > 0 && (
                <p>
                  <b>Set {set}</b> &nbsp;&nbsp; Time-outs: ☐ ☐ &nbsp;&nbsp; Set score: ________
                </p>
              )}
              <div className={`dh-points ${set ? 'dh-points-set' : ''}`}>
                {Array.from({ length: set === 3 ? thirdPoints : points }, (_, i) => (
                  <span key={i}>{i + 1}</span>
                ))}
              </div>
              {!set && <p>Time-outs: ☐ ☐ &nbsp;&nbsp; Final score: ________</p>}
            </div>
          ))}
        </div>
      ))}
      <p className="dh-sign">
        Winner: {line}
        {line}
      </p>
      <p className="dh-sign">
        Referee: {line} &nbsp; Scorer: {line}
      </p>
      <p className="dh-sign">
        Captain A: {line} &nbsp; Captain B: {line}
      </p>
      <p className="dh-sign">Notes:</p>
    </section>
  ))
}
