import type { QeMotorRequest } from '@/lib/qe/types'
import { deepFreeze } from './freeze'

/**
 * QE External API test case — Shareen Boughan / 2013 Kia Picanto (portal Ref QE246927).
 *
 * Keep this payload in the **thin** External API shape that generate accepts
 * (policyholder + licence/noClaim + vehicle mead/year/colour/cover only).
 * Extra portal labels (parking text, VAPs, nightAddress objects) cause upstream 400
 * "One or more validation errors occurred".
 *
 * Night parking is validated from policyholder.address — Greenstone Hill must be 1609.
 */
export const SHAREEN_QE_TEST_REQUEST: Readonly<QeMotorRequest> = deepFreeze<QeMotorRequest>({
  hasITCConsent: true,
  source: 'ExternalAPI',
  policyholder: {
    name: 'Shareen',
    surname: 'Boughan',
    idNumber: '9107160028084',
    mobile: '0814773309',
    email: 'shareen16@gmail.com',
    address: {
      street: '1 Stoneridge drive',
      suburb: 'Greenstone Hill',
      postalCode: '1609',
    },
    licence: {
      code: '3',
      issueDate: '15 Feb 2010',
    },
    noClaim: {
      noClaimYears: 5,
      insuredYears: 13,
    },
  },
  vehicles: [
    {
      meadCode: '32105040',
      year: 2013,
      colour: 'White',
      cover: '0',
    },
  ],
})
