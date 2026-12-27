import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import {
  createInitialOverlayState,
  isScrollLockRequired,
  overlayReducer,
} from '../src/lib/overlayState.ts'

test('overlay case 1: opens menu A and closes cleanly', () => {
  let state = createInitialOverlayState('/')
  state = overlayReducer(state, { type: 'OPEN', id: 'quick-menu', surface: 'bottom-sheet' })
  assert.equal(state.active?.id, 'quick-menu')
  assert.equal(isScrollLockRequired(state), true)

  state = overlayReducer(state, { type: 'CLOSE', id: 'quick-menu' })
  assert.equal(state.active, null)
  assert.equal(isScrollLockRequired(state), false)
})

test('overlay case 2: toggling or reopening menu A multiple times never duplicates', () => {
  let state = createInitialOverlayState('/')
  const opened = overlayReducer(state, {
    type: 'OPEN',
    id: 'quick-menu',
    surface: 'drawer',
    instanceToken: 'quick-menu',
  })
  // Re-opening same menu with identical token (simulating re-render) returns exact same state reference
  const reOpened = overlayReducer(opened, {
    type: 'OPEN',
    id: 'quick-menu',
    surface: 'drawer',
    instanceToken: 'quick-menu',
  })
  assert.equal(reOpened, opened)

  // Toggling same menu closes it
  state = overlayReducer(reOpened, { type: 'TOGGLE', id: 'quick-menu', surface: 'drawer' })
  assert.equal(state.active, null)
  // Toggling again opens it
  state = overlayReducer(state, { type: 'TOGGLE', id: 'quick-menu', surface: 'drawer' })
  assert.equal(state.active?.id, 'quick-menu')
})

test('overlay case 3: opening menu A then menu B replaces A with B (Single Active Overlay)', () => {
  let state = createInitialOverlayState('/analysis')
  state = overlayReducer(state, { type: 'OPEN', id: 'quick-menu', surface: 'drawer' })
  assert.equal(state.active?.id, 'quick-menu')

  state = overlayReducer(state, { type: 'OPEN', id: 'tool-menu', surface: 'drawer' })
  assert.equal(state.active?.id, 'tool-menu')
})

test('overlay case 4: browser Back (POPSTATE) closes open overlay without leaving orphan active state', () => {
  let state = createInitialOverlayState('/garden')
  state = overlayReducer(state, { type: 'OPEN', id: 'tool-menu', surface: 'drawer' })
  assert.equal(state.active?.id, 'tool-menu')

  state = overlayReducer(state, { type: 'POPSTATE', historyOverlayId: null })
  assert.equal(state.active, null)
  assert.equal(isScrollLockRequired(state), false)
})

test('overlay case 5: browser Forward (POPSTATE with residual tag when closed) never resurrects ghost overlay', () => {
  let state = createInitialOverlayState('/')
  // User pressed Forward into an older history entry that had __sfOverlay tag
  state = overlayReducer(state, { type: 'POPSTATE', historyOverlayId: 'quick-menu' })
  assert.equal(state.active, null)
  assert.equal(state.confirmation, null)
})

test('overlay case 6 & 7: navigating to another route closes overlays and returning lets user reopen cleanly', () => {
  let state = createInitialOverlayState('/analysis')
  state = overlayReducer(state, { type: 'OPEN', id: 'tool-menu', surface: 'drawer' })
  assert.equal(state.active?.id, 'tool-menu')

  // Case 6: Navigate away
  state = overlayReducer(state, { type: 'ROUTE_CHANGED', pathname: '/calculator' })
  assert.equal(state.active, null)
  assert.equal(state.lastPathname, '/calculator')
  assert.equal(isScrollLockRequired(state), false)

  // Case 7: Return to /analysis and reopen tool-menu
  state = overlayReducer(state, { type: 'ROUTE_CHANGED', pathname: '/analysis' })
  assert.equal(state.active, null)
  state = overlayReducer(state, { type: 'OPEN', id: 'tool-menu', surface: 'drawer' })
  assert.equal(state.active?.id, 'tool-menu')
})

test('overlay case 8: page refresh starts clean with no active overlays or scroll lock', () => {
  const fresh = createInitialOverlayState('/admin')
  assert.equal(fresh.active, null)
  assert.equal(fresh.confirmation, null)
  assert.equal(isScrollLockRequired(fresh), false)
})

test('overlay case 9 & 10: Escape / close order dismisses top confirmation first, then backdrop/active overlay', () => {
  let state = createInitialOverlayState('/admin')
  state = overlayReducer(state, { type: 'OPEN', id: 'approval-detail', surface: 'modal' })
  state = overlayReducer(state, { type: 'OPEN', id: 'confirmation-dialog', surface: 'confirm' })
  assert.equal(state.active?.id, 'approval-detail')
  assert.equal(state.confirmation?.id, 'confirmation-dialog')

  // First Escape closes confirmation only
  state = overlayReducer(state, { type: 'CLOSE' })
  assert.equal(state.confirmation, null)
  assert.equal(state.active?.id, 'approval-detail')

  // Second Escape / Backdrop closes main modal and releases scroll lock
  state = overlayReducer(state, { type: 'CLOSE' })
  assert.equal(state.active, null)
  assert.equal(isScrollLockRequired(state), false)
})

test('overlay case 11: rapid continuous open/close cycles settle cleanly without state or lock leaks', () => {
  let state = createInitialOverlayState('/')
  for (let i = 0; i < 50; i += 1) {
    state = overlayReducer(state, { type: 'TOGGLE', id: 'quick-menu', surface: 'bottom-sheet' })
    state = overlayReducer(state, { type: 'TOGGLE', id: 'tool-menu', surface: 'drawer' })
    state = overlayReducer(state, { type: 'CLOSE_ALL' })
  }
  assert.equal(state.active, null)
  assert.equal(state.confirmation, null)
  assert.equal(isScrollLockRequired(state), false)
})

test('overlay case 12: Mobile Bottom Sheet & z-index hierarchy stay above Leaflet panes', () => {
  let state = createInitialOverlayState('/')
  state = overlayReducer(state, { type: 'OPEN', id: 'quick-menu', surface: 'bottom-sheet' })
  assert.equal(state.active?.surface, 'bottom-sheet')
  assert.equal(isScrollLockRequired(state), true)

  const css = readFileSync(join(process.cwd(), 'src', 'styles', 'index.css'), 'utf8')
  const bottomNavMatch = css.match(/--z-bottom-nav:\s*(\d+)/)
  const drawerMatch = css.match(/--z-drawer:\s*(\d+)/)
  const modalMatch = css.match(/--z-modal:\s*(\d+)/)
  const confirmMatch = css.match(/--z-confirm:\s*(\d+)/)
  assert.ok(bottomNavMatch && drawerMatch && modalMatch && confirmMatch)
  assert.ok(Number(bottomNavMatch[1]) > 1000, 'Overlays/Nav must sit above Leaflet default 400-1000 panes')
  assert.ok(Number(drawerMatch[1]) > Number(bottomNavMatch[1]))
  assert.ok(Number(modalMatch[1]) > Number(drawerMatch[1]))
  assert.ok(Number(confirmMatch[1]) > Number(modalMatch[1]))
})
