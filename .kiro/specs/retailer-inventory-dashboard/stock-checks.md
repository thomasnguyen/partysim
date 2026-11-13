# Stock checks, 2026-11-12

Hand checks of Home Depot, Lowe's and Spirit Halloween for every product in `src/shop/catalog.ts`, read in a real browser on
2026-11-12. Online availability only (ship or deliver); no store, city or ZIP is recorded. This is the raw data Kiro
turns into `src/shop/stock.ts` entries. Nothing here is live.

Columns: **match** `same` = the identical item, `similar` = a substitute (see note), `none` = not carried.
**source** `page` = price from the product page's structured data, `search tile` = price and delivery read from a search
result, `not opened` = Lowe's blocked the browser before the page was read (no price, stock unknown).

## For Kiro

1. **Lowe's is out of scope in the spec today.** `Retailer` in `stock.ts`, `RETAILERS` and `RETAILER_NAME` in
   `stockCheck.ts`, and requirements 1.2 and "Out of scope" name only Home Depot and Spirit. To use the Lowe's rows, add
   `'lowes'` as a third retailer first (spec, types, the dashboard's third column).
2. **Only `same` rows with a price go into `STOCK`.** A `StockEntry` is for the same pack the catalog prices, so a
   `similar` row is a different product. Leave similar rows here for the owner to decide.
3. **Set `stock` from the `stock` column** (`in` / `out` / `unknown`) and `checkedOn: '2026-11-12'` for every row
   you enter. Lowe's `not opened` rows stay out until re-checked.
4. **Catalog prices that moved:** Home Depot jack-o'-lanterns are $75.98 today (catalog and current `STOCK` say $94.98, a
   sale). Do not change `catalog.ts` prices in this spec; the stock file is where the new price goes.

## Ready for `STOCK` (same item, price read)

| productId | retailer | price | stock | url | note |
|---|---|---|---|---|---|
| `jack-o-lanterns` | `home-depot` | 75.98 | `in` | https://www.homedepot.com/p/Northlight-LED-Lighted-Jack-O-Lantern-Outdoor-Halloween-Decorations-Set-of-3-35681652/330880111 | sale, was $94.98; ships free |
| `flying-ghost` | `spirit-halloween` | 19.99 | `in` | https://www.spirithalloween.com/product/small-flying-ghost-decorations/55717.uts | JSON-LD InStock, Add to Cart enabled |
| `fog-400` | `home-depot` | 72.99 | `in` | https://www.homedepot.com/p/Eliminator-Lighting-VF400EP-400-Watt-Fog-Machine-with-Remote-VF400EP/330335507 | delivery free |
| `path-lights` | `home-depot` | 27.85 | `in` | https://www.homedepot.com/p/GIGALUMI-Solar-Black-integrated-LED-Path-Light-with-Waterproof-8-Pack-P-L-YD-WH1/316609782 | sale, was $35.71 |
| `string-lights` | `home-depot` | 59.98 | `in` | https://www.homedepot.com/p/Westinghouse-24-Bulbs-48-ft-Indoor-Outdoor-Plug-in-Color-Changing-LED-Edison-String-Light-RMTHDSL009601HR/336065177 | sale, was $79.98 |
| `webbing` | `spirit-halloween` | 21.99 | `in` | https://www.spirithalloween.com/product/wicked-webbing/285558.uts | online only, InStock |
| `straw-bale` | `lowes` | 24.33 | `in` | https://www.lowes.com/pd/EZ-Straw-Decorative-Straw-Bale-Lightweight-No-Mess-Hay-Bale-for-Fall-Halloween-Decor/9035721 | JSON-LD price 24.33 verified; third-party seller; ships free (52 avail); pickup unavailable |
| `fire-pit` | `lowes` | 129.00 | `in` | https://www.lowes.com/pd/allen-roth-Aspen-32-In-Deep-Bowl-Fire-Pit/5005330887 | JSON-LD price 129 verified; free delivery listed; pickup 5 in stock locally |
| `reaper` | `home-depot` | 249.99 | `in` | https://www.homedepot.com/p/Joyfy-7-ft-Grim-Reaper-Skeleton-Halloween-Decoration-w-Scythe-Light-and-IR-Sensor-Animatronic-Indoor-Covered-Outdoor-Prop-16557/335367412 | delivery free; 10 available |
| `fog-1200` | `home-depot` | 199.00 | `in` | https://www.homedepot.com/p/Justincity-1200-Watt-Fog-Machine-with-1-Gallon-Tank-and-Remote-Control-for-Halloween-Party-and-Stage-Decor-025SA1128D/337827779 | delivery free, arrives Nov 23-25 |
| `fog-fluid` | `spirit-halloween` | 26.99 | `in` | https://www.spirithalloween.com/product/fog-machine-fluid-gallon/3739.uts | ground shipping only |
| `markers` | `home-depot` | 8.97 | `in` | https://www.homedepot.com/p/Sharpie-Fine-Point-Permanent-Markers-Assorted-Colors-5-Pack-30653PPA/312657383 | delivery free, next day; Target row is $4.89 |

## Every product at every retailer

### `jack-o-lanterns`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | same | $75.98 | set of 3 | in | page | [Northlight LED Lighted Jack O' Lantern Outdoor Halloween Decorations (Set of 3) 35681652](https://www.homedepot.com/p/Northlight-LED-Lighted-Jack-O-Lantern-Outdoor-Halloween-Decorations-Set-of-3-35681652/330880111) | sale, was $94.98; ships free |
| Lowe's | similar | — | 3 | unknown | not opened | [National Tree Company 2.96 ft Pre-Lit Jack-o-lantern Yard Stake 3-Pack](https://www.lowes.com/pd/National-Tree-Company-2-96-ft-Pre-Lit-Jack-o-lantern-Yard-Decoration-Yard-Stake-3-Pack/5013933879) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). |
| Spirit Halloween | none | — |  |  |  |  | no set of 3 LED jack-o'-lanterns found (only 4-pack pathway markers, 2 ft stakes) |

### `led-tapers`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | similar | $20.41 | set of 4 | in | search tile | [LUMABASE White Battery Operated 3D Wick Flame Taper Candles (Set of 4) 59604](https://www.homedepot.com/p/LUMABASE-White-Battery-Operated-3D-Wick-Flame-Taper-Candles-Set-of-4-59604/331303504) | similar: different brand, same 4-pack; delivery listed in search results |
| Lowe's | similar | $26.39 | 4 candles | in | page | [Northlight Set of 4 Solid Cream Flameless LED Constant Wax Taper Candles 9.5 inch](https://www.lowes.com/pd/Northlight-Set-of-4-Solid-Cream-Flameless-LED-Constant-Wax-Taper-Candles-9-5-inch/7923538) | JSON-LD price 26.39 verified; ships (469 avail); pickup unavailable |
| Spirit Halloween | none | — |  |  |  |  | only drip taper candles and holders, no LED taper set |

### `flying-ghost`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | none | — |  |  |  |  | no small flying ghost; only 4.5 ft inflatable and larger animatronics |
| Lowe's | similar | — | 5 | unknown | not opened | [Pacrigo 5-Pack Halloween Hanging Ghosts 27.5 Inch Flying Ghost](https://www.lowes.com/pd/Pacrigo-5-Pack-Halloween-Hanging-Ghosts-27-5-Inch-Flying-Ghost-Decorations-with-Semi-Sheer-Mesh-and-Bendable-Arms-for-Front-Yard-Patio-Lawn-Garden-Indoor-Outdoor-Party/106203091) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). 5-pack, not single |
| Spirit Halloween | same | $19.99 | 1 ghost | in | page | [Small Flying Ghost Decoration](https://www.spirithalloween.com/product/small-flying-ghost-decorations/55717.uts) | JSON-LD InStock, Add to Cart enabled |

### `fog-400`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | same | $72.99 | each | in | page | [Eliminator Lighting VF400EP 400-Watt Fog Machine with Remote VF400EP](https://www.homedepot.com/p/Eliminator-Lighting-VF400EP-400-Watt-Fog-Machine-with-Remote-VF400EP/330335507) | delivery free |
| Lowe's | similar | — | 1 | unknown | not opened | [Wudkey 400W Metal Fog Machine with Wired and Wireless Remote](https://www.lowes.com/pd/Wudkey-400W-Metal-Fog-Machine-with-Wired-and-Wireless-Remote-Control-Smoke-Generator-for-Halloween-Party-Stage-Events/6383462) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). |
| Spirit Halloween | similar | $49.99 | 1 machine | in | page | [400 Watt Fog Machine](https://www.spirithalloween.com/product/400-watt-fog-machine/174711.uts) | different model; wired remote not mentioned; low stock, only 1 left |

### `path-lights`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | same | $27.85 | 8-pack | in | page | [GIGALUMI Solar Black integrated LED Path Light with Waterproof (8-Pack) P-L-YD-WH1](https://www.homedepot.com/p/GIGALUMI-Solar-Black-integrated-LED-Path-Light-with-Waterproof-8-Pack-P-L-YD-WH1/316609782) | sale, was $35.71 |
| Lowe's | similar | — | 6 | unknown | not opened | [C-Cattleya 6-Pack 100 Lumens Black Solar LED Outdoor Path Light Kit](https://www.lowes.com/pd/C-Cattleya-6-Pack-100-Lumens-1-Watt-Black-Solar-LED-Outdoor-Path-Light-Kit-3000-K/7185455) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). 6-pack, not 8 |
| Spirit Halloween | similar | $34.99 | 4 battery-powered markers | in | page | [LED Jack-O-Lantern Pathway Markers - 4 Pack](https://www.spirithalloween.com/product/led-jack-o-lantern-pathway-markers-4-pack/284420.uts) | 4-pack not 8, battery not solar; need 2 for 8 |

### `string-lights`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | same | $59.98 | 48 ft strand | in | page | [Westinghouse 24 Bulbs 48 ft. Indoor/Outdoor Plug-in Color Changing LED Edison String-Light RMTHDSL009601HR](https://www.homedepot.com/p/Westinghouse-24-Bulbs-48-ft-Indoor-Outdoor-Plug-in-Color-Changing-LED-Edison-String-Light-RMTHDSL009601HR/336065177) | sale, was $79.98 |
| Lowe's | similar | — | 48 ft | unknown | not opened | [Harbor Breeze 48 ft Plug-in Black Indoor/Outdoor String Light with 24 White LED Edison Bulbs](https://www.lowes.com/pd/Harbor-Breeze-48-ft-Plug-in-Black-Indoor-Outdoor-String-Light-with-24-White-Light-LED-Edison-Bulbs/5015819375) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). white bulbs, not color-changing |
| Spirit Halloween | none | — |  |  |  |  | only novelty strings (orange, ghost, candy corn), no 48 ft Edison strand |

### `solar-lanterns`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | similar | $58.49 | 4-pack | in | search tile | [C Cattleya 1-Light Black Solar Outdoor Lantern with Flame-Style Light Bulb, Handle, Clip (4-Pack) HCA2669-4WF](https://www.homedepot.com/p/C-Cattleya-1-Light-Black-Solar-Outdoor-Lantern-with-Flame-Style-Light-Bulb-Handle-Clip-for-Garden-Camping-4-Pack-HCA2669-4WF/341417249) | similar: same brand and 4-pack as Target row but different model (flame bulb); delivery listed in search results |
| Lowe's | similar | — | 4 | unknown | not opened | [MOEPISY 4-Pack Outdoor Waterproof Solar Lanterns Flickering Flame LED](https://www.lowes.com/pd/MOEPISY-4-Pack-Outdoor-Waterproof-Solar-Lanterns-Flickering-Flame-LED-Lights-IP65-Weather-Resistant-800mAh-Battery-10-to-12-Hours-Runtime-Auto-Dusk-to-Dawn-Hanging-and-Tabletop-Decor-for-Patio-Garden-Halloween-Housewarming/106137278) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). |
| Spirit Halloween | none | — |  |  |  |  | no solar lantern set; lanterns are single hanging or glass ones |

### `tombstones`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | similar | $34.98 | 5-pack | in | search tile | [Joyfy 5 Pieces 17 in. Halloween Foam RIP Graveyard Tombstones 16455](https://www.homedepot.com/p/Joyfy-5-Pieces-17-in-Halloween-Foam-RIP-Graveyard-Tombstones-Not-Powered-Halloween-Yard-Decoration-16455/345442957) | similar: 5-pack not 6 |
| Lowe's | similar | — | unknown | unknown | not opened | [Joyfy 17 inches Halloween Decorations Outdoor Tombstones](https://www.lowes.com/pd/Joyfy-17-inches-Halloween-Decorations-Outdoor-Tombstones/9337076) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). pack size not read |
| Spirit Halloween | none | — |  |  |  |  | only single tombstones ($9.99 to $24.99), no multi-pack of foam stones |

### `webbing`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | none | — |  |  |  |  | only lighted spider-and-web props; no stretch webbing |
| Lowe's | similar | — | 400 sq ft | unknown | not opened | [Fun World 400 Sq Ft Super Stretch Spider Web](https://www.lowes.com/pd/Fun-World-400-Sq-Ft-Super-Stretch-Spider-Web/5014123541) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). |
| Spirit Halloween | same | $21.99 | 300 sq ft | in | page | [Wicked Webbing](https://www.spirithalloween.com/product/wicked-webbing/285558.uts) | online only, InStock |

### `straw-bale`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | none | — |  |  |  |  | only pine straw mulch bales, not decorative |
| Lowe's | same | $24.33 | each | in | page | [EZ Straw Decorative Straw Bale (item 9035721)](https://www.lowes.com/pd/EZ-Straw-Decorative-Straw-Bale-Lightweight-No-Mess-Hay-Bale-for-Fall-Halloween-Decor/9035721) | JSON-LD price 24.33 verified; third-party seller; ships free (52 avail); pickup unavailable |
| Spirit Halloween | none | — |  |  |  |  | search returned nothing |

### `fire-pit`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | similar | $128.79 | each | in | search tile | [Hampton Bay Arlington 32 in. Black Steel Wood Burning Fire Pit with Cover and Poker 735.4010.100](https://www.homedepot.com/p/Hampton-Bay-Arlington-32-in-Black-Steel-Wood-Burning-Fire-Pit-with-Cover-and-Poker-735-4010-100/341457724) | similar: 32 in steel wood-burning, includes cover and poker; delivery listed in search results |
| Lowe's | same | $129.00 | each | in | page | [allen + roth 31.5-in W Steel Round Portable Wood-Burning Fire Pit (item 4083934)](https://www.lowes.com/pd/allen-roth-Aspen-32-In-Deep-Bowl-Fire-Pit/5005330887) | JSON-LD price 129 verified; free delivery listed; pickup 5 in stock locally |
| Spirit Halloween | none | — |  |  |  |  | search returned only pit crew costumes |

### `reaper`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | same | $249.99 | each | in | page | [Joyfy 7 ft. Grim Reaper Skeleton Halloween Decoration w/ Scythe, Light and IR Sensor, Animatronic 16557](https://www.homedepot.com/p/Joyfy-7-ft-Grim-Reaper-Skeleton-Halloween-Decoration-w-Scythe-Light-and-IR-Sensor-Animatronic-Indoor-Covered-Outdoor-Prop-16557/335367412) | delivery free; 10 available |
| Lowe's | similar | — | 1 | unknown | not opened | [Joyfy 7 ft Freestanding Talking Lighted Happy Halloween Animatronic](https://www.lowes.com/pd/Joyfy-7-ft-Freestanding-Talking-Lighted-Happy-Halloween-Animatronic/5016921681) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). may not be a reaper; Haunted Hill Farm 7.4ft reaper is /pd/.../5021480455 |
| Spirit Halloween | similar | $329.99 | 1 animatronic | in | page | [7 Ft 6 In Jack the Reaper Animatronic](https://www.spirithalloween.com/product/7-ft-6-in-jack-the-reaper-animatronic/280556.uts) | taller and pricier than the 7 ft model; oversize shipping fee |

### `fog-1200`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | same | $199.00 | each | in | page | [Justincity 1200-Watt Fog Machine with 1-Gallon Tank and Remote Control 025SA1128D](https://www.homedepot.com/p/Justincity-1200-Watt-Fog-Machine-with-1-Gallon-Tank-and-Remote-Control-for-Halloween-Party-and-Stage-Decor-025SA1128D/337827779) | delivery free, arrives Nov 23-25 |
| Lowe's | similar | — | 1 | unknown | not opened | [Misopily Hurricane 1200 Fog Machine with Timer Remote](https://www.lowes.com/pd/Misopily-Hurricane-1200-Fog-Machine-Compact-Lightweight-Smoke-Machine-with-Timer-Remote-Fast-Two-Minute-Heat-Up-Manual-Fog-Button-and-High-Output/105930597) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). |
| Spirit Halloween | none | — |  |  |  |  | only 1500 W and 1550 W Froggy's Fog machines at $449.99 and $649.99, not equivalent |

### `fog-fluid`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | none | — |  |  |  |  | search returns only the 1200 W machine and cleaners; no fog fluid |
| Lowe's | similar | — | 1 gallon | unknown | not opened | [Froggy's Fog Swamp Juice Extreme Hang Time Fog Fluid 1 Gallon](https://www.lowes.com/pd/Froggy-s-Fog-Froggys-Fog-Swamp-Juice-Extreme-Hang-Time-Longest-Lasting-Fog-Fluid-Fog-Juice-1-Gallon/5013971607) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). |
| Spirit Halloween | same | $26.99 | 1 US gallon | in | page | [Fog Machine Fluid - Gallon](https://www.spirithalloween.com/product/fog-machine-fluid-gallon/3739.uts) | ground shipping only |

### `party-cups`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | none | — |  |  |  |  | no 18 oz disposable party cups in small packs; only 2400-case or 100-pack clear cups at much higher unit cost |
| Lowe's | similar | — | 100 cups | unknown | not opened | [TRUE Party 16 oz Plastic Cups in Red Set of 100](https://www.lowes.com/pd/TRUE-Party-16-oz-Plastic-Cups-in-Red-Set-of-100/8851967) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). 16 oz not 18 oz |
| Spirit Halloween | none | — |  |  |  |  | only themed 22 oz cups in 4-packs, no bulk party cups |

### `pong-balls`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | similar | $9.57 | 24 balls | in | search tile | [Viper 40 mm One Star Table Tennis Balls (24-Count) 70-1020](https://www.homedepot.com/p/Viper-40-mm-One-Star-Table-Tennis-Balls-24-Count-70-1020/310126570) | similar: 24-count not 12; delivery listed in search results |
| Lowe's | similar | — | 12 balls | unknown | not opened | [Franklin Sports 1-Star Table Tennis Balls Official 40mm 12-Pack White](https://www.lowes.com/pd/Franklin-Sports-1-Star-Table-Tennis-Balls-Official-40mm-12-Pack-White/8935353) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). likely same Franklin 40mm 12ct but item id not compared |
| Spirit Halloween | none | — |  |  |  |  | search for ping pong found nothing |

### `glow-balls`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | none | — |  |  |  |  | no glow ping pong balls |
| Lowe's | similar | — | 12 balls | unknown | not opened | [ITOPFOX Glow in the Dark Ping Pong Balls 12 pcs](https://www.lowes.com/pd/ITOPFOX-Glow-in-the-Dark-Ping-Pong-Balls-3-Star-ABS-Material-High-Bounce-Durable-12-pcs-for-Table-Tennis-Night-Games-Party-Training-Pet-Toy/9344828) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). 12 not 6 |
| Spirit Halloween | none | — |  |  |  |  | search for ping pong found nothing |

### `toilet-paper`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | similar | $14.48 | 12 rolls | in | search tile | [Scott White Toilet Tissue (1000-Sheet 12 Rolls Per Pack) 10060](https://www.homedepot.com/p/Scott-White-Toilet-Tissue-1000-Sheet-12-Rolls-Per-Pack-10060/312631958) | similar: different brand, same 12 rolls; delivery listed in search results |
| Lowe's | similar | — | 12 mega rolls | unknown | not opened | [Charmin Ultra Soft Mega XL 12 Pack 2-ply Toilet Paper](https://www.lowes.com/pd/Charmin-Ultra-Soft-with-Smooth-Tear-Mega-XL-12-Pack-2-ply-Toilet-Paper/5016769827) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). |
| Spirit Halloween | none | — |  |  |  |  | no toilet paper |

### `carving-kit`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | similar | $49.98 | 10-piece kit | in | search tile | [Professional Stainless Steel Pumpkin Carving Kit w/ 10-Piece Tools OGSA05692](https://www.homedepot.com/p/Professional-Stainless-Steel-Pumpkin-Carving-Kit-w-10-Piece-Tools-Ergonomic-Handle-for-Safe-Easy-DIY-Halloween-Decor-OGSA05692/338461453) | similar but weak: third-party seller, price far above $13.99; arrives Nov 23-25 |
| Lowe's | similar | — | 1 kit | unknown | not opened | [KIWDZFU Halloween Pumpkin Carving Kit 18-Piece Set](https://www.lowes.com/pd/KIWDZFU-2025-Upgraded-Halloween-Pumpkin-Carving-Kit-18-Piece-Set-with-Stencils-Hammer-Saws-and-Scoops-Safe-for-Kids-durable-home-and-garden/105484160) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). |
| Spirit Halloween | similar | $7.99 | 10-piece kit, 6 stencils | in | page | [Colossal Carving Kit](https://www.spirithalloween.com/product/colossal-carving-kit/20170.uts) | only 1 left in stock |

### `apples`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | none | — |  |  |  |  | no fresh apples; only apple trees |
| Lowe's | none | — |  |  |  |  | Lowe's search for gala apples returns only apple trees |
| Spirit Halloween | none | — |  |  |  |  | food not sold |

### `bobbing-tub`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | none | — |  |  |  |  | only multi-packs of storage bins and metal beverage tubs |
| Lowe's | similar | — | 1 | unknown | not opened | [IRIS 4.25 Gallon Clear Tote with Snap Lid](https://www.lowes.com/pd/IRIS-4-25-Gallon-17-Quart-Clear-Tote-with-Standard-Snap-Lid/1001842380) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). tote with lid, not a beverage tub |
| Spirit Halloween | none | — |  |  |  |  | search returned nothing |

### `karaoke-mic`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | similar | $26.67 | each | in | search tile | [Tzumi Pop Solo LED Karaoke Microphone in Rose Gold 8389HD](https://www.homedepot.com/p/Tzumi-Pop-Solo-LED-Karaoke-Microphone-in-Rose-Gold-8389HD/324604935) | similar: different model; delivery listed in search results |
| Lowe's | similar | — | 1 | unknown | not opened | [Lukvuzo Wireless Bluetooth Karaoke Microphone](https://www.lowes.com/pd/Lukvuzo-Wireless-Bluetooth-Karaoke-Microphone-Portable-Handheld-Mic-Speaker-with-Dynamic-RGB-Lights-Mini-Karaoke-Machine-for-Car-Travel-Home/105420415) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). |
| Spirit Halloween | none | — |  |  |  |  | only a Marshmello replica microphone and amplifier accessory (costume props) |

### `photo-backdrop`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | none | — |  |  |  |  | no castle backdrop; only haunted cemetery banner ($59.04) and stands |
| Lowe's | similar | — | 2 sheets | unknown | not opened | [LAIFUCAM 2 pcs Stone Wall Scene Setter Sheet Castle Backdrop 4.5 x 9 ft](https://www.lowes.com/pd/LAIFUCAM-2-pcs-4-Point-5-x-9-Feet-Stone-Wall-Scene-Setter-Sheet-Removable-Tablecloth-for-Castle-Halloween-Christmas-Party-Photo-Backdrop-Decor/9605792) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). |
| Spirit Halloween | none | — |  |  |  |  | no photo backdrop; only door and garage covers |

### `glow-sticks`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | none | — |  |  |  |  | only emergency light sticks in 2-packs; no party glow stick 200-pack |
| Lowe's | similar | — | 400 sticks | unknown | not opened | [Linder Glow Sticks 400 pcs 8 inch Assorted](https://www.lowes.com/pd/Linder-Group-Inc-Glow-Sticks-400-pcs-Pack-8-inch-Assorted-Colors-with-Connectors-Long-Lasting-Glow-in-the-Dark-Party-Favors-for-Birthday-Concert-Rave-Halloween/105444667) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). no 200-pack found |
| Spirit Halloween | none | — |  |  |  |  | glow sticks search returned only glow-in-the-dark costumes |

### `markers`

| retailer | match | price | pack | stock | source | listing | note |
|---|---|---|---|---|---|---|---|
| Home Depot | same | $8.97 | 5-pack | in | search tile | [Sharpie Fine Point Permanent Markers Assorted Colors (5-Pack) 30653PPA](https://www.homedepot.com/p/Sharpie-Fine-Point-Permanent-Markers-Assorted-Colors-5-Pack-30653PPA/312657383) | delivery free, next day; Target row is $4.89 |
| Lowe's | similar | — | 5 markers | unknown | not opened | [Sharpie 5-Pack Fine Point Assorted Colors Permanent Marker](https://www.lowes.com/pd/Sharpie-5-Pack-Fine-Point-Assorted-Colors-Permanent-Marker/5015540277) | Search-result candidate only; PDP not opened (site Access Denied after rate limit). |
| Spirit Halloween | none | — |  |  |  |  | no Sharpie-style markers |

## How it was checked

Three browser sessions, one per retailer, on 2026-11-12. Products whose catalog row links that retailer were opened
directly; the rest were searched on the retailer's site (about three page loads each). Lowe's returned "Access Denied"
after the first few pages and stayed blocked for 15+ minutes, so 21 Lowe's rows are search candidates only. Re-check
those one page at a time, not in parallel.
