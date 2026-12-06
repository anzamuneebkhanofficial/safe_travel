export const COUNTRIES = {
  PK: {
    code: 'PK',
    name: 'Pakistan',
    units: {
      distance: 'km',
      temperature: 'C',
      speed: 'km/h',
    },
    currency: 'PKR',
    languages: ['en', 'ur'],
    emergencyNumbers: [
      { label: 'Motorway & Highway Police', number: '130' },
      { label: 'Police', number: '15' },
      { label: 'Rescue', number: '1122' },
      { label: 'Fire Brigade', number: '16' },
    ],
    features: {
      twoWheelerRoutes: true,
      weather: true,
      airQuality: true,
      speedLimits: false,
      tollEstimates: false,
    },
    roadRulesNote: 'Emergency numbers verified for Pakistan. Speed limits are not listed by Google for Pakistan.',
  },
};
