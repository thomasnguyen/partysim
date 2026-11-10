# Tasks

- [x] 1. Write spec (requirements, design, tasks)

- [x] 2. Add photo plane to EventStage
  - _Requirements:_ When contest is live and winner has photo, display on stage
  - Add state ref for `{ photoUrl, photoTex }`
  - Add PlaneGeometry (1:1) and MeshBasicMaterial (transparent, double-sided)
  - Position at ring center + 1.5 m height
  - Render order after ring (renderOrder 3)

- [x] 3. Wire photo loading in useFrame
  - _Requirements:_ Load winner photo when contestLeader.photo changes, dispose old texture
  - Read `store.party.contestLeader?.photo` and `shown?.ev.preset === 'costume'`
  - Load via `THREE.TextureLoader`, set `colorSpace = SRGBColorSpace`
  - Dispose old texture when URL changes
  - Set `photoMat.opacity = vis` to fade with ring

- [x] 4. Handle cleanup and edge cases
  - _Requirements:_ Clear photo on house change, party restart, or no winner
  - `useEffect` cleanup: dispose texture and geometry on unmount
  - Reset `photoUrl` when contest is not live or no winner

- [ ] 5. Verify by looking
  - _Requirements:_ At 10:55 pm the winner's photo is on the event stage
  - `npm run check` passes
  - Screenshot at 10:55 pm (minute 165) with costume contest live
  - Check: no photo appears when winner has no photo
  - Check: reduced motion still shows photo
