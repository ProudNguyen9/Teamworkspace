import assert from 'node:assert/strict'
import test from 'node:test'

import type { CircuitDoc } from '../src/pages/iot/iotModel'
import { emptyModel } from '../src/pages/iot/model3d/modelDoc'
import {
  applyModelOp,
  describeModelCatalog,
  describeModelDoc,
  describeModelLive,
  modelOverviewLine,
  validateModelBatch,
} from '../src/pages/iot/model3d/agentModelOps'
import { newLive } from '../src/pages/iot/model3d/world'

function makeCircuit(): CircuitDoc {
  return {
    version: 1,
    parts: [
      { id: 'esp1', type: 'esp32-devkit', x: 200, y: 120, props: {} },
      { id: 'servo1', type: 'servo', x: 80, y: 120, props: {} },
      { id: 'led1', type: 'led', x: 400, y: 120, props: { color: 'yellow' } },
      { id: 'us1', type: 'ultrasonic', x: 80, y: 260, props: {} },
      { id: 'water1', type: 'water', x: 200, y: 260, props: {} },
      { id: 'soil1', type: 'soil', x: 320, y: 260, props: {} },
      { id: 'ldr1', type: 'ldr', x: 440, y: 260, props: {} },
    ],
    wires: [],
  }
}

test('set_base, clear_model, load_template', () => {
  const c = makeCircuit()
  let m = emptyModel()

  const r1 = applyModelOp(c, m, { op: 'set_base', w: 90, d: 70, mat: 'grass' })
  assert(!('error' in r1))
  m = r1.model
  assert.deepEqual(m.base, { w: 90, d: 70, mat: 'grass' })
  assert.equal(r1.visual.kind, 'scene')

  const badMat = applyModelOp(c, m, { op: 'set_base', mat: 'invalid_mat' })
  assert('error' in badMat)

  const tpl = applyModelOp(c, m, { op: 'load_template', templateId: 'nha' })
  assert(!('error' in tpl))
  assert(tpl.model.items.length > 5)

  const clr = applyModelOp(c, tpl.model, { op: 'clear_model', w: 60, d: 40, mat: 'fomex' })
  assert(!('error' in clr))
  assert.equal(clr.model.items.length, 0)
  assert.deepEqual(clr.model.base, { w: 60, d: 40, mat: 'fomex' })
})

test('add_item, update_item, move_item, rotate_item, duplicate_item, remove_item', () => {
  const c = makeCircuit()
  let m = emptyModel()

  const a1 = applyModelOp(c, m, { op: 'add_item', id: 'door1', type: 'door', p: [0, 0, 10], yaw: 90, color: '#8a5a34', name: 'Cửa chính' })
  assert(!('error' in a1))
  m = a1.model
  assert.equal(a1.visual.kind, 'add')
  assert.equal(m.items.length, 1)
  assert.equal(m.items[0].name, 'Cửa chính')
  assert.deepEqual(m.items[0].r, [0, 90, 0])

  const dupId = applyModelOp(c, m, { op: 'add_item', id: 'door1', type: 'door' })
  assert('error' in dupId)

  const a2 = applyModelOp(c, m, { op: 'add_item', id: 'lamp1', type: 'street-light' })
  assert(!('error' in a2))
  m = a2.model
  assert.equal(m.items.length, 2)

  const upd = applyModelOp(c, m, { op: 'update_item', id: 'door1', locked: true, hidden: true })
  assert(!('error' in upd))
  m = upd.model
  assert.equal(m.items[0].locked, true)
  assert.equal(m.items[0].hidden, true)

  const show = applyModelOp(c, m, { op: 'show_all' })
  assert(!('error' in show))
  m = show.model
  assert.equal(m.items[0].hidden, undefined)

  const mv = applyModelOp(c, m, { op: 'move_item', id: 'door1', dp: [5, 0, -2], drop: true })
  assert(!('error' in mv))
  m = mv.model
  assert.equal(mv.visual.kind, 'move')
  assert.equal(m.items[0].p[0], 5)
  assert.equal(m.items[0].p[2], 8)
  assert.equal(m.items[0].p[1], 0)

  const rot = applyModelOp(c, m, { op: 'rotate_item', id: 'door1', deg: 45 })
  assert(!('error' in rot))
  m = rot.model
  assert.equal(m.items[0].r[1], 135)

  const dup = applyModelOp(c, m, { op: 'duplicate_item', id: 'lamp1', dp: [10, 0, 0] })
  assert(!('error' in dup))
  m = dup.model
  assert.equal(m.items.length, 3)

  const rm = applyModelOp(c, m, { op: 'remove_item', ids: ['door1'] })
  assert(!('error' in rm))
  assert.equal(rm.model.items.length, 2)
})

test('group_items, moveGroup, ungroup_items, weld_items', () => {
  const c = makeCircuit()
  let m = emptyModel()
  m = (applyModelOp(c, m, { op: 'add_item', id: 'b1', type: 'block', p: [0, 0, 0], s: [4, 4, 4] }) as { model: typeof m }).model
  m = (applyModelOp(c, m, { op: 'add_item', id: 'b2', type: 'block', p: [4, 0, 0], s: [4, 4, 4] }) as { model: typeof m }).model

  const weld = applyModelOp(c, m, { op: 'weld_items', id: 'b1', group: 'blkgrp' })
  assert(!('error' in weld))
  m = weld.model
  assert.equal(m.items[0].group, 'blkgrp')
  assert.equal(m.items[1].group, 'blkgrp')

  const mvg = applyModelOp(c, m, { op: 'move_item', id: 'b1', dp: [10, 0, 0], moveGroup: true })
  assert(!('error' in mvg))
  m = mvg.model
  assert.equal(m.items[0].p[0], 10)
  assert.equal(m.items[1].p[0], 14)

  const ung = applyModelOp(c, m, { op: 'ungroup_items', ids: ['b1', 'b2'] })
  assert(!('error' in ung))
  m = ung.model
  assert.equal(m.items[0].group, undefined)
  assert.equal(m.items[1].group, undefined)
})

test('mount_part with insertInto, mount_all_parts + gather_hub, link_slot & unlink_slot', () => {
  const c = makeCircuit()
  let m = emptyModel()
  m = (applyModelOp(c, m, { op: 'add_item', id: 'tank1', type: 'tank', p: [0, 0, 0] }) as { model: typeof m }).model
  m = (applyModelOp(c, m, { op: 'add_item', id: 'bed1', type: 'garden-bed', p: [20, 0, 0] }) as { model: typeof m }).model
  m = (applyModelOp(c, m, { op: 'add_item', id: 'door1', type: 'door', p: [-15, 0, 0] }) as { model: typeof m }).model

  const mw = applyModelOp(c, m, { op: 'mount_part', part: 'water1', insertInto: 'tank1' })
  assert(!('error' in mw))
  m = mw.model
  assert.equal(mw.visual.kind, 'mount')

  const mu = applyModelOp(c, m, { op: 'mount_part', part: 'us1', insertInto: 'tank1' })
  assert(!('error' in mu))
  m = mu.model

  const ms = applyModelOp(c, m, { op: 'mount_part', part: 'soil1', insertInto: 'bed1' })
  assert(!('error' in ms))
  m = ms.model

  const badInsert = applyModelOp(c, m, { op: 'mount_part', part: 'ldr1', insertInto: 'tank1' })
  assert('error' in badInsert)

  const all = applyModelOp(c, m, { op: 'mount_all_parts', gatherHub: true, scale: 80 })
  assert(!('error' in all))
  m = all.model
  assert(m.items.some(i => i.type === 'iot-hub'))

  const badLink = applyModelOp(c, m, { op: 'link_slot', id: 'door1', slot: 'drive', part: 'led1' })
  assert('error' in badLink)

  const goodLink = applyModelOp(c, m, { op: 'link_slot', id: 'door1', slot: 'drive', part: 'servo1' })
  assert(!('error' in goodLink))
  m = goodLink.model
  assert.equal(goodLink.visual.kind, 'link')
  assert.equal(m.items.find(i => i.id === 'door1')?.links?.drive, 'servo1')

  const un = applyModelOp(c, m, { op: 'unlink_slot', id: 'door1', slot: 'drive' })
  assert(!('error' in un))
  assert.equal(un.model.items.find(i => i.id === 'door1')?.links, undefined)
})

test('validateModelBatch catches errors cleanly', () => {
  const c = makeCircuit()
  const okBatch = validateModelBatch(c, [
    { op: 'add_item', id: 'door1', type: 'door', p: [0, 0, 0] },
    { op: 'link_slot', id: 'door1', slot: 'drive', part: 'servo1' },
    { op: 'set_view', bench: 'both', operate: true, camera: 'iso' },
  ])
  assert.equal(okBatch.errors.length, 0)

  const badBatch = validateModelBatch(c, [
    { op: 'add_item', id: 'door1', type: 'nonexistent' },
    { op: 'set_view', camera: 'mars' },
  ])
  assert.equal(badBatch.errors.length, 2)
})

test('describeModelCatalog, modelOverviewLine, describeModelDoc, describeModelLive', () => {
  const c = makeCircuit()
  const catItems = describeModelCatalog({ kind: 'model_items', types: ['door', 'traffic-light'] })
  assert(catItems.output.includes('slots:'))
  assert(catItems.output.includes('drive'))

  const catTpl = describeModelCatalog({ kind: 'templates', query: 'nha' })
  assert(catTpl.output.includes('nha'))

  const catMat = describeModelCatalog({ kind: 'materials' })
  assert(catMat.output.includes('fomex'))

  const m = (applyModelOp(c, emptyModel(), { op: 'load_template', templateId: 'nha' }) as { model: ReturnType<typeof emptyModel> }).model
  const ov = modelOverviewLine(m, c, 'both', true)
  assert(ov.includes('Mô hình 3D:'))

  const docTxt = describeModelDoc(c, m, { modelQuery: 'door', limit: 10 })
  assert(docTxt.includes('door'))

  const liveTxt = describeModelLive(c, m, { nets: new Map(), pinStates: {}, pwm: new Map(), elec: null, running: false, parts: c.parts }, newLive())
  assert(liveTxt.includes('Môi trường 3D:'))
})
