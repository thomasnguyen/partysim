# Tasks: invite countdown

- [ ] 1. Add countdown logic to GuestCard
  - Import `nightsAway` from `src/sim/clock.ts`.
  - Compute `nights = nightsAway(date)` inside `GuestCard`.
  - Render countdown line below `gcard__when`:
    - 3+: `{nights} nights to go.`
    - 2: `2 nights to go.`
    - 1: `1 night to go.`
    - 0: `Tonight.`
    - Negative: no line.
  - _Requirements: 1, 2, 3_

- [ ] 2. Style the countdown line
  - Add `.gcard__countdown` in `src/ui/invite.css`.
  - Match `gcard__events` typography: same font size, weight, color, stagger via `--i`.
  - _Requirements: 1, 4_

- [ ] 3. Verify in both contexts
  - Open `/?invite=1&to=Priya` on a phone viewport: countdown shows under the date.
  - Open stage 3 (`/?stage=invite`): phone preview shows the same countdown.
  - Set `party.date` to today: shows "Tonight."
  - Set `party.date` to a past date: no countdown line.
  - Screenshot at 390x844 for evidence.
  - _Requirements: 1, 2, 3, 4_
