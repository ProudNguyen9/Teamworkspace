import assert from 'node:assert/strict'
import test from 'node:test'
import { blynkMapping, blynkSignals } from '../src/pages/iot/blynkSignals'
import { IOT_LABS } from '../src/pages/iot/iotLabs'
import { buildNets, parseCircuit, type CircuitPart } from '../src/pages/iot/iotModel'
import { buildSimSpec } from '../src/pages/iot/simSpec'

const board = (type: string): CircuitPart => ({ id: 'board', type, x: 0, y: 0, props: {} })

test('the saved Blynk lab routes V0 into GPIO23 and publishes the simulated DHT22 on V1/V2', () => {
  const doc = parseCircuit(IOT_LABS.find(lab => lab.id === 'blynk')!.circuit)
  assert.ok(doc.blynk)
  assert.deepEqual(buildSimSpec(doc, buildNets(doc)).dhtParts, [{ partId: 'dht1', gpio: 27 }])
  const sample = () => blynkMapping(doc.blynk!, blynkSignals(doc.parts), { 2: 1 })
  assert.deepEqual(sample(), { inputs: { 0: 23 }, readings: { 1: 23.5, 2: 60 }, issue: '' })
  doc.parts.find(part => part.id === 'dht1')!.props = { temp: -4.5, hum: 0 }
  assert.deepEqual(sample().readings, { 1: -4.5, 2: 0 })
})

test('custom Uno mappings distinguish an unobserved output from a LOW level', () => {
  const signals = blynkSignals([board('arduino-uno')])
  const links = [{ pin: 4, signal: 'input:7' }, { pin: 5, signal: 'gpio:13' }]
  assert.deepEqual(blynkMapping(links, signals, {}), { inputs: { 4: 7 }, readings: {}, issue: '' })
  assert.deepEqual(blynkMapping(links, signals, { 13: 0 }).readings, { 5: 0 })
  assert.deepEqual(blynkMapping(links, signals, { 13: 1 }).readings, { 5: 1 })
})

test('removing the selected sensor or replacing the board invalidates stale connections', () => {
  const esp = board('esp32-devkit')
  const links = [{ pin: 1, signal: 'sensor:outside:temp' }]
  const sensor = { id: 'inside', type: 'dht22', x: 0, y: 0, props: {} }
  assert.ok(blynkMapping(links, blynkSignals([esp, sensor]), {}).issue)
  assert.ok(blynkMapping([{ pin: 0, signal: 'input:23' }], blynkSignals([board('arduino-nano')]), {}).issue)
})

test('a virtual pin cannot feed itself and two switches cannot drive one input', () => {
  const signals = blynkSignals([board('esp32-devkit')])
  const control = { pin: 0, signal: 'input:23' }
  assert.ok(blynkMapping([control, { pin: 0, signal: 'gpio:2' }], signals, { 2: 1 }).issue)
  assert.ok(blynkMapping([control, { ...control, pin: 1 }], signals, {}).issue)
  for (const pin of [-1, 0.5, 256]) assert.ok(blynkMapping([{ ...control, pin }], signals, {}).issue)
})
