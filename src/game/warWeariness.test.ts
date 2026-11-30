import { describe, expect, it } from 'vitest'
import {
  WAR_WEARINESS_ASSAULT_LAUNCH_GAIN,
  WAR_WEARINESS_CONTENTMENT_THRESHOLD,
  WAR_WEARINESS_FAILED_ASSAULT_GAIN,
  WAR_WEARINESS_RAID_BREACH_GAIN,
  applyAssaultLaunchWeariness,
  applyFailedAssaultWeariness,
  applyHullLossWeariness,
  applyRaidBreachWeariness,
  hullLossWearinessGain,
  tickWarWearinessDecay,
  warWearinessContentmentFactor,
  warWearinessContentmentPenalty,
  warWearinessThresholdEvents,
} from './warWeariness'
import { getContentmentFactors } from './contentment'
import { getTechModifiers } from './research'
import { makeFleet, makePlanet } from './testFixtures'
import { mergePersistedSave, SAVE_FILE_VERSION, buildMandateSaveFile, parseMandateSaveJson } from './saveFile'
import { createInitialState } from './initialState'

const NO_MODS = getTechModifiers([])

describe('war weariness rise', () => {
  it('gains on assault launch and resets quiet cycles', () => {
    const result = applyAssaultLaunchWeariness({ warWeariness: 10, warWearinessQuietCycles: 8 })
    expect(result.warWeariness).toBe(10 + WAR_WEARINESS_ASSAULT_LAUNCH_GAIN)
    expect(result.warWearinessQuietCycles).toBe(0)
  })

  it('gains extra on failed assault', () => {
    const result = applyFailedAssaultWeariness({ warWeariness: 20 })
    expect(result.warWeariness).toBe(20 + WAR_WEARINESS_FAILED_ASSAULT_GAIN)
  })

  it('gains from hull losses with a cap', () => {
    expect(hullLossWearinessGain(3)).toBe(3)
    expect(hullLossWearinessGain(20)).toBe(8)
    const before = makeFleet({ scout: 10, frigate: 4 })
    const after = makeFleet({ scout: 2, frigate: 1 })
    const result = applyHullLossWeariness({ warWeariness: 5 }, before, after)
    expect(result.warWeariness).toBeGreaterThan(5)
  })

  it('gains on breached border raid', () => {
    const result = applyRaidBreachWeariness({ warWeariness: 12 })
    expect(result.warWeariness).toBe(12 + WAR_WEARINESS_RAID_BREACH_GAIN)
  })
})

describe('war weariness decay', () => {
  it('decays each quiet cycle and accelerates after several', () => {
    const slow = tickWarWearinessDecay({ warWeariness: 20, warWearinessQuietCycles: 1 })
    expect(slow.warWeariness).toBe(19)
    expect(slow.warWearinessQuietCycles).toBe(2)

    const fast = tickWarWearinessDecay({ warWeariness: 20, warWearinessQuietCycles: 5 })
    expect(fast.warWeariness).toBe(18)
    expect(fast.warWearinessQuietCycles).toBe(6)
  })
})

describe('war weariness contentment penalty', () => {
  it('applies no penalty below the threshold', () => {
    expect(warWearinessContentmentPenalty(39)).toBe(0)
    expect(warWearinessContentmentFactor(39)).toBeNull()
  })

  it('scales to the cap at maximum weariness', () => {
    expect(warWearinessContentmentPenalty(100)).toBe(-4)
    const factor = warWearinessContentmentFactor(100)
    expect(factor?.delta).toBe(-4)
  })

  it('integrates as a separate contentment factor above threshold', () => {
    const planet = makePlanet({ id: 'home', owner: 'player' })
    const below = getContentmentFactors(planet, {
      planets: [planet],
      empireNetFood: 1,
      empireNetCredits: 1,
      mods: NO_MODS,
      warWeariness: WAR_WEARINESS_CONTENTMENT_THRESHOLD - 1,
    })
    expect(below.some((f) => f.id === 'war-weariness')).toBe(false)

    const above = getContentmentFactors(planet, {
      planets: [planet],
      empireNetFood: 1,
      empireNetCredits: 1,
      mods: NO_MODS,
      warWeariness: WAR_WEARINESS_CONTENTMENT_THRESHOLD + 15,
    })
    expect(above.find((f) => f.id === 'war-weariness')?.delta).toBeLessThan(0)
  })
})

describe('war weariness threshold chronicle', () => {
  it('logs crossing 40, 70, and falling below 40', () => {
    const up40 = warWearinessThresholdEvents(30, 42)
    expect(up40.some((e) => /weary of the long campaign/i.test(e.message))).toBe(true)

    const up70 = warWearinessThresholdEvents(55, 72)
    expect(up70.some((e) => /weighs heavily/i.test(e.message))).toBe(true)

    const down40 = warWearinessThresholdEvents(45, 38)
    expect(down40.some((e) => /season of quiet/i.test(e.message))).toBe(true)
  })
})

describe('war weariness save migration', () => {
  it('defaults missing fields to zero on older saves', () => {
    const merged = mergePersistedSave({ tickCount: 3 } as never, createInitialState())
    expect(merged.warWeariness).toBe(0)
    expect(merged.warWearinessQuietCycles).toBe(0)
  })

  it('round-trips through save export', () => {
    const state = createInitialState()
    state.warWeariness = 33
    state.warWearinessQuietCycles = 4
    const parsed = parseMandateSaveJson(JSON.stringify(buildMandateSaveFile(state)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.file.version).toBe(SAVE_FILE_VERSION)
    const merged = mergePersistedSave(parsed.file.state, createInitialState())
    expect(merged.warWeariness).toBe(33)
    expect(merged.warWearinessQuietCycles).toBe(4)
  })
})