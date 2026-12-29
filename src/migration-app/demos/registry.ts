export const DEMO_PROCESSES = [
  {
    key: 'call_me_back',
    title: 'Call me back — targeted quote',
    description: 'Choose one or more insurers → select vehicles → request callback with packaged details.',
    to: '/app/demos/call-me-back',
    badge: '3 steps',
    processing_mode: 'grouped',
  },
  {
    key: 'fleet_prospects',
    title: 'Fleet lead discovery',
    description: 'Ask Ava for Cape Town fleet prospects → actionable collection.',
    to: '/app/ava',
    badge: 'Ava',
    processing_mode: 'parallel',
  },
  {
    key: 'my_vehicles',
    title: 'My Vehicles collection',
    description: 'Open demo vehicle items (Hilux, Polo) as Universal Item views.',
    to: '/app/demos/my-vehicles',
    badge: 'Collection',
    processing_mode: 'same_action',
  },
] as const
