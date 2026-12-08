export const VIEWPOINTS = [
  {
    id: 'overview',
    title: 'City Overview',
    description: 'Aerial perspective over central Chennai and the metro network.',
    stationId: null,
    preset: 'overview',
  },
  {
    id: 'central',
    title: 'Station Entrance',
    description: 'Street-level approach to the Chennai Central interchange.',
    stationId: 'central',
    preset: 'entrance',
  },
  {
    id: 'platform',
    title: 'Platform View',
    description: 'Close to the platform at Alandur, along the Blue/Green tracks.',
    stationId: 'alandur',
    preset: 'platform',
  },
  {
    id: 'trainfollowing',
    title: 'Train Following',
    description: 'Chase camera locked to a running metro train.',
    stationId: null,
    preset: 'follow',
  },
  {
    id: 'airport',
    title: 'Airport Approach',
    description: 'Elevated corridor toward Chennai International Airport.',
    stationId: 'chennai-international-airport',
    preset: 'airport',
  },
  {
    id: 'network',
    title: 'Network Top View',
    description: 'Top-down view of the full metro network.',
    stationId: null,
    preset: 'top',
  },
];
