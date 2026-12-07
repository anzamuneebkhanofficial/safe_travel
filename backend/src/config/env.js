import 'dotenv/config';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  frontendOrigins: (process.env.FRONTEND_URL || 'http://localhost:3000')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/safe_travel',
  databaseSsl: process.env.DATABASE_SSL === 'true',
  googleMapsServerKey: process.env.GOOGLE_MAPS_SERVER_KEY || '',
  dailyLimits: {
    routes: Number(process.env.DAILY_ROUTES_LIMIT || 150),
    places: Number(process.env.DAILY_PLACES_LIMIT || 30),
    photos: Number(process.env.DAILY_PHOTOS_LIMIT || 30),
    weather: Number(process.env.DAILY_WEATHER_LIMIT || 300),
    air: Number(process.env.DAILY_AIR_LIMIT || 300),
  },
};
