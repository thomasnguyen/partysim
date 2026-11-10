# Requirements: The music

## Introduction

Roadmap row: "The music: the bar becomes movable (a second one allowed), a `dj` event preset with a booth, a
speaker yard prop with a reach ring, guests inside the ring bob on the beat." Acceptance: drag the speaker,
replay the same seed, more guests join the dance floor; the bar line shortens with a second bar; every caption
says "illustrative"; no dB figure anywhere.

Shipped in order, each a working stop: (1) the speaker and its dance floor; (2) a second, movable bar;
(3) the `dj` preset with a booth. `tasks.md` says which shipped (all three).

## Glossary

- **Speaker:** a yard prop (`kind: 'speaker'`) the simulation reacts to. Its box blocks walking.
- **Reach ring / dance floor:** the circle of `SPEAKER_REACH` metres round a speaker. A guest standing in it
  (not at an event, not leaving) is dancing.
- **Earshot:** `SPEAKER_HEAR` metres. A guest choosing what to do next inside it may head for the floor.
- **Danced:** guests who have danced at least once tonight; a running count, so two replays compare like with like.

## Requirement 1: the speaker

**User story:** As a host, I want to put a speaker in the yard and see where its music carries, so that I can
plan where people will dance.

1.1 WHEN the host taps `toy-speaker` in the Yard tray THE SYSTEM SHALL place a speaker on the back lawn, and a
second tap SHALL take it out.
1.2 WHILE a speaker is out THE SYSTEM SHALL draw its cabinet and a gold reach ring on the lawn, with ripples
travelling out on the beat; at night the ring and the cone's light strip brighten.
1.3 THE SYSTEM SHALL NOT show a loudness figure (dB or any other unit) anywhere.

## Requirement 2: dancing

**User story:** As a host, I want to see guests dance near the speaker, so that the music reads as a place.

2.1 WHILE a guest stands inside a reach ring (socializing or wandering, not at an event, not leaving) THE
SYSTEM SHALL mark them dancing, and the crowd SHALL hop and sway on one shared beat.
2.2 WHEN a guest within earshot picks their next goal THE SYSTEM SHALL send them to a reachable spot on the
floor `SPEAKER_PULL` of the time, drawn from the world's seeded rng.
2.3 WHILE dancing a guest's mood SHALL rise by `DANCE_BOOST` and they SHALL NOT turn bored.
2.4 WHEN `prefers-reduced-motion` is set THE SYSTEM SHALL hold the hop, the ripples and the cone still.
2.5 WHEN no speaker is out THE SYSTEM SHALL draw no extra randomness, so the night replays exactly as before.

## Requirement 3: move it, replay the same night

**User story:** As a host, I want to drag the speaker and see whether more guests dance, so that I can choose
the spot.

3.1 WHEN the host drags the speaker THE SYSTEM SHALL follow the pointer over lawns and the patio only; over any
other spot the ring SHALL turn lavender and the speaker SHALL stay at its last good spot.
3.2 WHEN the speaker is dropped past the night's first 20 minutes THE SYSTEM SHALL replay the same seed to the
same minute with the speaker in its new spot, and show "guests who danced by <time>: before → after" over it.
3.3 Every caption about the dance floor SHALL say "illustrative".
3.4 Same seed and same props SHALL replay identically.

## Requirement 4: honest shop

4.1 IF no retail page for a speaker has been opened and priced THEN THE SYSTEM SHALL leave the speaker off the
shopping list. A second drinks table is a table the host has, so it is left off too.

## Requirement 5: cost

5.1 THE SYSTEM SHALL keep simMs flat at 50 guests with a speaker out (no allocation in `step()` or `useFrame`).

## Requirement 6 (step 2): a second, movable bar

**User story:** As a host, I want to put out a second drinks table and move it, so that the line stops eating the night.

6.1 WHEN the host taps `toy-bar` THE SYSTEM SHALL put a second drinks table on the back lawn, across from the
site's own (one at most), and a second tap SHALL take it away.
6.2 WHEN a guest sets off for a drink THE SYSTEM SHALL send them to the table with the shorter line (the nearer
on a tie); with one table, to the site's own exactly as before.
6.3 WHEN the second table is put out or dropped in a new spot past the night's first 20 minutes THE SYSTEM SHALL
replay the same seed to the same minute and show "average wait by <time>: before min → after min", illustrative.
6.4 WHEN the second table is taken away THE SYSTEM SHALL send its line to the back of the first.
6.5 Bar-style events (the toast, last call) SHALL keep gathering at the site's own table.

## Requirement 7 (step 3): the DJ set

**User story:** As a host, I want to put a DJ set on the night and see the dance floor form round the booth, so that
I can plan where the music happens.

7.1 THE SYSTEM SHALL offer a `dj` event preset whose gathering stands round a booth at the speaker.
7.2 WHILE a speaker is out THE SYSTEM SHALL stand the booth against the first speaker's side; WHILE none is out, on
the open middle of the back lawn. The ring, the tag, the camera punch-in and the guests SHALL all take that spot from
`eventSpotOf`.
7.3 WHILE a DJ set is on the timeline THE SYSTEM SHALL draw the booth and block its footprint for walking.
7.4 WHILE the set plays its guests SHALL dance on the speakers' beat, the records SHALL spin and the booth's glow SHALL
pump on the beat; under `prefers-reduced-motion` the hop, the spin and the pump SHALL hold still.
7.5 WHEN the speaker is moved, put out or taken away THE SYSTEM SHALL move the booth and re-gather its crowd.
7.6 A night without a DJ set SHALL replay exactly as before.
7.7 THE SYSTEM SHALL NOT show a loudness figure for the set; its counts are captions.
