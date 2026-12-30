import type { CoverId, DocumentCover } from './types';

export const COVER_NAMES: Record<DocumentCover, string> = {
  vehicle: 'Vehicle',
  contents: 'Home contents',
  building: 'Building',
  'all-in-one': 'All-in-one policy',
};

export const COVER_IDS: CoverId[] = ['vehicle', 'contents', 'building'];

export interface FieldDef {
  id: string;
  label: string;
  /** First option of a dropdown, or the placeholder of a text box. */
  prompt: string;
  kind: 'select' | 'text';
  options?: string[];
}

const range = (from: number, to: number) =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + (to > from ? i : -i));

export const vehicleYears = (now = new Date()) => range(now.getFullYear(), 1957).map(String);

const YEARS_INSURED = [
  'No history', 'Less than 1 year', '1 year',
  ...range(2, 19).map((n) => `${n} years`), '20+ years',
];

const CLAIM_FREE = [
  'Never claimed', 'Less than 1 year', '1 year no claim',
  ...range(2, 8).map((n) => `${n} years no claim`), '9+ years no claim',
];

/** Year, make, model and variant depend on each other, so InsuredItems fills their options. */
export const VEHICLE_FIELDS: FieldDef[] = [
  { id: 'vehicleYear', label: 'Vehicle year', prompt: 'Select year', kind: 'select' },
  { id: 'vehicleMake', label: 'Vehicle make', prompt: 'Select make', kind: 'select' },
  { id: 'vehicleModel', label: 'Vehicle model', prompt: 'Select model', kind: 'select' },
  { id: 'vehicleVariant', label: 'Vehicle variant', prompt: 'Select variant', kind: 'select' },
  { id: 'yearsInsured', label: 'Years insured', prompt: 'Select years insured', kind: 'select', options: YEARS_INSURED },
  { id: 'claimFree', label: 'Time claim free', prompt: 'Select claim history', kind: 'select', options: CLAIM_FREE },
];

/** Asked once and shared by home contents and building. */
export const HOME_FIELDS: FieldDef[] = [
  { id: 'address', label: 'Building address', prompt: 'Street, suburb, city', kind: 'text' },
  { id: 'use', label: 'Use', prompt: 'Select use', kind: 'select', options: ['Business', 'Private'] },
  { id: 'ownership', label: 'Ownership', prompt: 'Select ownership', kind: 'select', options: ['Owner', 'Rent'] },
  {
    id: 'occupancy', label: 'Occupancy', prompt: 'Select occupancy', kind: 'select',
    options: ['Always Occupied', 'Occupied During Day', 'Occupied During Night', 'Not Occupied'],
  },
  {
    id: 'occupiedBy', label: 'Occupied by', prompt: 'Select who lives there', kind: 'select',
    options: ['Domestic Worker', 'Insured', 'Member Of Household', 'Tenant', 'Not Occupied', 'Staff member/s'],
  },
];

export const CONTENTS_FIELDS: FieldDef[] = [
  {
    id: 'areaType', label: 'Area type', prompt: 'Select area type', kind: 'select',
    options: [
      'CBD', 'Office Park', 'Commercial/Business Park', 'Farm', 'Plot', 'Residential Suburb',
      'Security Village - Full Title', 'Security Village - Sectional Title', 'Closed Suburb',
    ],
  },
  {
    id: 'neighbours', label: 'Neighbours', prompt: 'Select what is next door', kind: 'select',
    options: ['All Round', 'Vacant Stand', 'Golf Course', 'Park', 'Open Field', 'River', 'Informal Settlement'],
  },
  { id: 'bedrooms', label: 'Number of bedrooms', prompt: 'Select bedrooms', kind: 'select', options: ['1', '2', '3', '4', '5', '6'] },
];

export const BUILDING_FIELDS: FieldDef[] = [
  { id: 'buildingValue', label: 'Building value', prompt: 'R', kind: 'text' },
];
