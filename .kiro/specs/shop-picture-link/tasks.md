# Tasks: the picture is the shopping list

- [x] 1. Store the current highlight and one-shot shop focus.
  - Code verified: `src/state/store.ts:172-207` declares the two ids and setters; `src/state/store.ts:509-510` and
    `src/state/store.ts:560-561` initialise and update them.
  - _Requirements: 1.1, 1.3, 2.1_

- [x] 2. Send shop-line hover into the highlight store.
  - Code verified: `src/ui/ShopList.tsx:89-99` writes the line's product id on enter and clears it on leave.
  - _Requirements: 1.1, 1.3_

- [x] 3. Animate matching props and honour reduced motion.
  - Code verified: `src/scene/props/PropsLayer.tsx:57-59` selects by product id; `src/scene/props/PropsLayer.tsx:67-117`
    updates the transform in `useFrame` and sets no lift when reduced motion is on; `src/scene/props/PropsLayer.tsx:178-183`
    forwards the highlight to the prop visual.
  - _Requirements: 1.2, 3.1, 3.2_

- [x] 4. Open and scroll the shop from a placed toy.
  - Code verified: `src/scene/props/PropsLayer.tsx:168-180` opens and focuses a mapped product; `src/ui/ShopList.tsx:311-321`
    scrolls its mounted line and clears focus.
  - _Requirements: 2.1, 2.2_

- [ ] 5. Verify the visible connection at real size.
  - Open because this cleanup did not run the app, hover a live shop line, or record reduced motion. Capture desktop
    and phone evidence before marking this task done.
  - _Requirements: 1.2, 2.2, 3.1_
