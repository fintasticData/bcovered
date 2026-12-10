import { describe, expect, it, beforeEach } from 'vitest'
import {
  DEMO_BUSINESS_A,
  DEMO_BUSINESS_B,
  addMileageReading,
  applyImportJob,
  fleetCounts,
  getVehicle,
  listMileage,
  listVehicles,
  prepareQuotes,
  profileSyntheticWorkbook,
  resetFleetSampleStore,
  scaleReport,
} from '../fleetStore'
import { buildBusinessMotorRequest, proposeAverageKmsFromAnnual } from '@/lib/qe/businessMotor'
import { createResume, resolveResume, consumeResume } from '../resumeHandoff'

describe('business fleet sample store', () => {
  beforeEach(() => {
    resetFleetSampleStore()
  })

  it('isolates vehicles by business', () => {
    const a = listVehicles(DEMO_BUSINESS_A)
    const b = listVehicles(DEMO_BUSINESS_B)
    expect(a.every((v) => v.businessId === DEMO_BUSINESS_A)).toBe(true)
    expect(b.every((v) => v.businessId === DEMO_BUSINESS_B)).toBe(true)
    expect(a.some((v) => v.businessId === DEMO_BUSINESS_B)).toBe(false)
    expect(scaleReport(DEMO_BUSINESS_A).isolationCheck).toBe(true)
  })

  it('profiles synthetic workbook with 9 create / 1 unchanged / 1 update / 1 held', () => {
    const job = profileSyntheticWorkbook(DEMO_BUSINESS_A)
    const tally = Object.fromEntries(
      (['create', 'unchanged', 'update', 'held'] as const).map((k) => [
        k,
        job.rows.filter((r) => r.outcome === k).length,
      ]),
    )
    expect(tally).toEqual({ create: 9, unchanged: 1, update: 1, held: 1 })
    expect(job.rows).toHaveLength(12)
  })

  it('applies ready rows idempotently without duplicating', () => {
    const before = listVehicles(DEMO_BUSINESS_A).length
    const job = profileSyntheticWorkbook(DEMO_BUSINESS_A)
    applyImportJob(DEMO_BUSINESS_A, job.id)
    const mid = listVehicles(DEMO_BUSINESS_A).length
    applyImportJob(DEMO_BUSINESS_A, job.id)
    const after = listVehicles(DEMO_BUSINESS_A).length
    expect(mid).toBe(before + 9)
    expect(after).toBe(mid)
  })

  it('keeps newer odometer when older miles reading is imported', () => {
    const newer = addMileageReading(DEMO_BUSINESS_A, {
      vehicleId: 'v-er-04',
      originalValue: 46000,
      originalUnit: 'km',
      observedAt: '2026-12-08T10:00:00+02:00',
      sourceType: 'manual',
      validationState: 'accepted',
    })
    addMileageReading(DEMO_BUSINESS_A, {
      vehicleId: 'v-er-04',
      originalValue: 20000,
      originalUnit: 'mi',
      observedAt: '2026-01-01T10:00:00+02:00',
      sourceType: 'import',
      validationState: 'accepted',
    })
    const v = getVehicle(DEMO_BUSINESS_A, 'v-er-04')
    expect(v?.latestOdometerKm).toBe(newer.canonicalKm)
    expect(listMileage(DEMO_BUSINESS_A, 'v-er-04').length).toBeGreaterThanOrEqual(2)
  })

  it('prepares partial quote batch with held gaps', () => {
    const ids = ['v-er-01', 'v-er-04', 'v-er-05', 'v-er-03']
    const preview = prepareQuotes(DEMO_BUSINESS_A, ids)
    expect(preview.quoteReadyIds.length).toBeGreaterThan(0)
    expect(preview.heldIds.length).toBeGreaterThan(0)
    expect(preview.selectedIds).toHaveLength(4)
    expect(preview.providerMode).toBe('sample')
  })

  it('exposes fleet count definitions from scoped data', () => {
    const c = fleetCounts(DEMO_BUSINESS_A)
    expect(c.vehicles).toBe(listVehicles(DEMO_BUSINESS_A).length)
    expect(c.quoteReady).toBe(listVehicles(DEMO_BUSINESS_A, { quoteReadiness: 'quote_ready' }).length)
  })
})

describe('QE Business Motor builder', () => {
  const policyholder = {
    name: 'Lerato',
    surname: 'Molefe',
    idNumber: '8501015800082',
    address: { postalCode: '1609', suburb: 'Greenstone Hill' },
    company: { registeredName: 'Ubuntu Foods (Pty) Ltd', businessType: '01' },
    hasITCConsent: true,
  }

  it('holds unknown tracker instead of omitting fitment', () => {
    const result = buildBusinessMotorRequest({
      policyholder,
      vehicles: [
        {
          id: 'v1',
          meadCode: '45012010',
          year: 2021,
          averageKms: '4500',
          trackerStatus: 'unknown',
        },
      ],
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.held[0]?.reason).toMatch(/Tracker unknown/i)
  })

  it('never treats odometer as averageKms; proposes band from annual', () => {
    expect(proposeAverageKmsFromAnnual(48000)).toBe('4500')
    const result = buildBusinessMotorRequest({
      policyholder,
      vehicles: [
        {
          id: 'v1',
          meadCode: '45012010',
          year: 2021,
          averageKms: '4500',
          trackingDeviceInstalled: false,
          odometerKm: 82100,
        },
      ],
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.request.businessVehicles[0]?.averageKms).toBe('4500')
      expect(result.request.businessVehicles[0]?._source?.odometerKm).toBe(82100)
      expect(result.request).toHaveProperty('businessVehicles')
      expect(result.request).not.toHaveProperty('vehicles')
    }
  })
})

describe('resume handoff', () => {
  it('stores opaque token without putting PII in path beyond token', () => {
    const { path, token } = createResume({ intent: 'fleet_upload', companyLabel: 'Ubuntu Foods' })
    expect(path).toContain(`resume=${encodeURIComponent(token)}`)
    expect(path).not.toContain('Ubuntu')
    expect(resolveResume(token)?.intent).toBe('fleet_upload')
    expect(consumeResume(token)?.intent).toBe('fleet_upload')
    expect(resolveResume(token)).toBeNull()
  })
})
