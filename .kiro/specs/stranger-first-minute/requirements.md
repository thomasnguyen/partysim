# Stranger's first minute

## Summary

A first-time viewer opens the public URL with no prior context. Within one minute, they understand what Hauntplan is, see a haunted house, and reach "Preview my invite" - the core payoff - without confusion or dead ends.

## Scope

- In scope: the first load experience for a stranger (no saved house, no party id in URL)
- Out of scope: guest page (`?invite=1`), editing a house, Convex data migration, authenticated users

## Actors

- **Stranger**: a first-time visitor on a desktop browser (1440x900) or phone (390x844), arriving at the public URL with no local state

## Preconditions

- The production deployment is live (Netlify serving `dist/`, Convex prod deployment)
- The bundled sample house (cottage) ships in the build as the fallback when no backend answers
- No `?stage=` or `?invite=` parameters in the URL
- No saved house in localStorage

## Business rules

1. The first load shows the owner's real floor plan (`convex/homeHouse.ts`) in The Night stage, not an empty state and not a sample
2. The "Preview my invite" button is visible in the top-right corner within 2 seconds
3. No modal, tooltip, or tour blocks interaction - the house is immediately explorable
4. The FirstVisit hint ("A sample house - Make it yours") appears only when the fallback sample is the house, after it settles, but does not block the path to "Preview my invite"
5. A phone viewer sees the same house and UI, adapted for touch and smaller viewport

## Acceptance criteria

1. **Desktop (1440x900)**: A stranger loads the URL and within 60 seconds reaches the "Preview my invite" button, clicks it, and sees the trailer play without confusion
2. **Phone (390x844)**: Same as desktop, with touch-appropriate targets and no horizontal scroll
3. **No dead ends**: Every visible element either does something or is clearly decorative; no broken links or empty states
4. **Evidence**: Screenshots at both sizes showing the initial load, the house, the "Preview my invite" button, and the trailer playing

## Dependencies

- `convex-prod-deploy` spec must be complete (production URL is live)
