# Diamond Hitters

Tournament registration, live brackets and Shuffle Game for a volleyball organization.
React (Vite), Tailwind CSS, lucide-react and Supabase.

## Setup

1. Run `npm install`, then copy `.env.example` to `.env`.
2. In Supabase, open the SQL Editor and run all of `SUPABASE_SCHEMA.sql`. It creates the tables,
   security rules, functions, realtime and the private `payment-screenshots` storage bucket.
   It is safe to run again after an update.
3. In Supabase, go to Authentication > Users and add yourself with an email and password.
   Then run the last statement in `SUPABASE_SCHEMA.sql` with that email. Only accounts in the
   `admins` table can use the dashboard.
4. Put the project URL and anon key (Project Settings > API) in `.env`, along with your payment details.
5. Run `npm run dev` and open http://localhost:5173.

## Database updates

Each feature added after the schema has its own numbered file in `supabase-updates`. Run them in order in the Supabase
SQL Editor, after `SUPABASE_SCHEMA.sql`. All are safe to run again. If you ever rerun the schema or an older file, run every file after it again too, in order.

## Images

| File in `public/images`               | Used for                                                    |
| ------------------------------------- | ----------------------------------------------------------- |
| `logo.png`                            | Logo (square, shown in a circle)                            |
| `hero.jpg`                            | Home page hero                                              |
| `team.jpg`                            | Banners and the admin seeding panel                         |
| `mens.jpg`, `womens.jpg`, `mixed.jpg` | Division cards. A placeholder shows until you add each file |

The hero and banner photos come from Wikimedia Commons. Sources and licences are in `PHOTO_CREDITS` in `src/lib/site.js` and on
`/credits`. Set `SHOW_ATHLETE_PHOTOS` there to `false` to turn them off.

### Before you publish

Set `ORGANIZER_CONTACT` in `src/lib/site.js`, and have someone qualified review the text of `/privacy` and `/terms`.

The licences cover copyright only. They don't give you the athletes' consent to appear in advertising, and
Philippine law asks for the agency's approval before government works are used for profit. Ask first if the site
earns money.

## Awards

Run `1_awards.sql` to give individual awards.
Champion, runner-up and third place come from the bracket and work without it.

## About page

`/about` introduces the club. Fill in the story and the members in `src/about/club.js`; anything left `null` shows as "Coming soon".
The members section is hidden for now. Set `SHOW_MEMBERS` to `true` in the same file to show it.
The 3D scenes are in `src/about/scene.js` and load only on that page.

## Start time and player limit

Run `3_start_time_and_player_limit.sql` to give tournaments a start time and a limit of
6 to 20 players per team.

## Rules

Run `4_scoring_and_rules.sql`. Each tournament then has a points limit (such as 21), an optional
win-by-2 rule and a list of house rules, set in the form that creates or edits it. A new ODL starts with first to 25, win by 2.

## Game day

Run `8_team_checkin.sql` and `9_announcements.sql`. In the dashboard:

- **Teams** lists approved teams with rosters, marks arrivals, and prints team lists and score sheets.
- **Announcements** puts a message at the top of every public page until you remove it.

Run `10_schedule.sql` for one schedule across divisions. New brackets go around courts that other divisions already
have. In **Bracket & Scorekeeper**, **Change time** moves one match and **Running late** moves the rest of a day.

Run `11_payment_fix.sql` so a rejected team can send a new reference number and screenshot from the Check Status page.
It asks for the captain's contact number, because tracking codes are short enough to guess.

The QR code on a ticket opens the team's status page. When a signed-in organizer scans it, that page also shows
**Check in this team**. **Scan tickets** in the Teams and Shuffle Game tabs checks in one ticket after another. The code holds the address the team registered on, so it only works from phones once the
site is online.

## My Team

Run `12_my_team.sql`. A captain or player enters the tracking code once on `/team`, and the device remembers it. The page
shows the ticket, status, next match, results and road to the final. It never shows phone numbers or payment details.

## Sets and scorekeepers

Run `13_sets.sql`, then `14_scorekeepers.sql`.

- A tournament is one set or best of 3, chosen under Rules in its form. It can't change once a match has started.
- `/score` is a full-screen scoreboard: tap a team's half to add a point.
- In the dashboard, **Scorekeepers** adds people by email. Create their account first in Supabase, under
  Authentication > Users. They can score matches and nothing else.

Run `24_offline_scoring.sql` for scoring on weak Wi-Fi. Points are kept on the phone and sent once the signal is back, and
one that is sent twice counts once. Starting a match and ending a set or match still need a connection, and so does opening
the page. The screen stays on while a match is being scored.

## Waitlist

Run `15_waitlist.sql`. When a division is full, teams can join its waitlist without paying. When a spot opens, offer it
in **Pending Payments** and call or text the captain, who then pays from the My Team page. An offer that isn't paid in
time frees the spot. New teams can't take a free spot while others are waiting.

## Cash payments and registration links

Run `21_team_cash.sql` so teams can choose **Cash in person** when they register or fix a payment. The team holds its spot while
you wait for the money. Press **Cash received** in **Pending Payments** once you have it, or reject the team to free the spot.

While a tournament takes registrations, its card in **Tournaments** has a **Copy link** button. Paste the link in a Facebook post
to open that tournament's form. Copy it from the live site, because the link uses the address you are on.

## Registration deadline

Registration closes at the end of the **Registration closes** date, Philippine time, or after the tournament's date when none
is set. Visitors then see the tournament as CLOSED. Run `23_registration_deadline.sql` so the database enforces it too.

## Forfeits

Run `16_forfeits.sql`. **Forfeit** on a match sends the opponent through without a made-up score. **Withdraw team** in
**Teams** forfeits every match a team still has to play. It doesn't free the team's spot in the division.

## Pool standings

Teams are ranked by wins. Teams with equal wins are ranked by the matches between them, then set difference, point difference
and points scored.

## Demo tournament

**Demo** in the menu shows a made-up tournament (`/demo`) and ODL (`/demo?type=odl`), so you can demonstrate the site before the first real one. It uses the names of the real
PVL clubs with invented results, credited on `/credits` (`TEAM_CREDITS` in `src/lib/site.js`). The data is in
`src/utils/sample.js` and never touches the database.

## Money report

Run `17_money.sql`. **Money Report** adds up fees, refunds and expenses, and downloads as a CSV file for Excel. A team's fee is
saved when you approve it. Teams approved before you run the file count at their tournament's current fee.
Shuffle Game fees and refunds are counted per player once you run `20_shuffle_registration.sql`.

## Team history

Run `18_team_history.sql`. `/history` shows each team's results, titles and head-to-head records. In **Team History**, confirm which
registrations from different tournaments are the same team.

## Player stats

Run `19_player_stats.sql`. **Stats** on `/score` records aces, kills and blocks. The Awards page shows the top five of each
per division, and **Awards** in the dashboard suggests an MVP. Seeding a bracket again deletes its matches' stats.

## TV scoreboard

Open **TV scoreboard** in **Bracket & Scorekeeper** on the venue's screen. It shows live courts, the next matches and
announcements, and refreshes by itself.

## Hosting on Vercel

Import the repository and add the values from `.env` under Settings > Environment Variables. Run new SQL files before
deploying the version that uses them.

`vercel.json` makes ticket QR codes and shared links open the right page. `api/preview.js` gives Messenger, Facebook and
similar apps an event's name, date and venue. They use `public/images/share.png` as the picture.

## Shuffle Game

Create a tournament with the type Shuffle Game and a fee per player. While it is OPEN, players register and pay one by
one on the Register page, with a GCash receipt or cash in person. Approve them in **Pending Payments**, where **Cash
received** confirms cash. Approving puts the player in that game's pool. A free game needs no approval.

In the dashboard's **Shuffle Game** tab, mark who is present, draw teams and save scores. **Add a player** is for people who
turn up without registering; tick **Paid in cash** to count their fee.

After a draw, players see their team by entering their code on Check Status or scanning their ticket. Everyone, including
walk-ins, can find the full lineups under Teams on `/shuffle`.

Run `2_shuffle_draw.sql`, `5_tournament_type.sql`, `6_optional_skill.sql`, `7_shuffle_checkin.sql`,
`20_shuffle_registration.sql` and `22_shuffle_my_team.sql`, in that order.

## Who can do what

|                                                     | Public                                          | Admin                                                                |
| --------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------- |
| Match scores                                        | View                                            | Edit, and so can scorekeepers                                        |
| Tournaments, match schedule, shuffle players        | View                                            | Edit                                                                 |
| Teams                                               | View name and division of approved teams        | Everything                                                           |
| Phone numbers, payment references, screenshots      | No access                                       | View                                                                 |
| Rosters                                             | Award winners and top five in each stat         | View. Scorekeepers see names and jersey numbers when recording stats |
| Refunds and expenses                                | No access                                       | Everything                                                           |
| Arrivals, waitlist position                         | Own team, with its tracking code                | View                                                                 |
| Register a team                                     | Through the form                                |                                                                      |
| Look up a status                                    | With the tracking code                          |                                                                      |
| Fix a rejected payment                              | With the tracking code and the captain's number |                                                                      |
| Register for a shuffle game                         | Through the form                                | Add players directly                                                 |
| Shuffle attendance, teams, scores, removing players | View                                            | Everything                                                           |

## Tournament formats

- **Single Elimination**: top seeds get the byes when the team count isn't 4, 8, 16 and so on.
- **Double Elimination**: a lower bracket feeds one deciding final (no second final if the unbeaten
  team loses). Needs 3 teams; with 2 it is a single match.
- **Round Robin + Knockout**: seeding creates the pools. When every pool match is finished, the
  scorekeeper tab offers to create the knockout from the top two of each pool.

## Tests

`npm test` checks the scheduling and runs the SQL files in a temporary database on your computer. It never touches Supabase.

## Code

```
src/lib/          Supabase client, realtime data hooks, payment details
src/utils/        Brackets, scheduling, scoring, shuffle and formatting
src/components/   Shared UI; admin/ holds the dashboard tabs
src/pages/        One file per page
```
