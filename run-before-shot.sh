#!/bin/bash
cd "$(dirname "$0")"
node scripts/shots.mjs --tag undone --url "/?stage=plan" --click rail-decor --click toy-pumpkin --eval "(() => { const s = __toyStore.getState(); window.__n0 = s.props.length; const r = s.layout.rooms[0]; s.placeProp(r.id, r.x + r.w / 2, r.y + r.d / 2) })()" --eval "(() => { document.querySelector('[data-testid=tray-undo]').click(); throw new Error('PROPS before ' + window.__n0 + ', now ' + __toyStore.getState().props.length) })()"
