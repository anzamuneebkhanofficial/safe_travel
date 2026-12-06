import { Router } from 'express';
import { postRoutes, postDepartureOptions, postOptimizeOrder } from '../controllers/routesController.js';
import {
  getHealth,
  getCountry,
  getAdvisories,
  postConditions,
} from '../controllers/infoController.js';
import { createTrip, getTrip, updateTrip, deleteTrip } from '../controllers/tripsController.js';
import { postNearbyPlaces, postAlongRoutePlaces, getPlaceDetails, postAutocomplete, getReverseGeocode } from '../controllers/placesController.js';
import { getReports, postReport, postReportVote } from '../controllers/reportsController.js';
import { createShare, getShare, patchShare, deleteShare } from '../controllers/sharesController.js';
import {
  postAdminSession,
  deleteAdminSession,
  getAdminReports,
  patchAdminReport,
  getAdminSources,
  postAdminSource,
  postAdminAdvisory,
} from '../controllers/adminController.js';
import { requireAdmin } from '../middleware/adminAuth.js';
import {
  routesLimiter,
  conditionsLimiter,
  readsLimiter,
} from '../middleware/rateLimiters.js';

export const apiRouter = Router();

// Core & R1
apiRouter.get('/health', getHealth);
apiRouter.get('/countries/:code', readsLimiter, getCountry);
apiRouter.get('/advisories', readsLimiter, getAdvisories);
apiRouter.post('/routes', routesLimiter, postRoutes);
apiRouter.post('/routes/optimize-order', routesLimiter, postOptimizeOrder);
apiRouter.post('/departure-options', routesLimiter, postDepartureOptions);
apiRouter.post('/conditions', conditionsLimiter, postConditions);

// R2: Trips & Places
apiRouter.post('/trips', readsLimiter, createTrip);
apiRouter.get('/trips/:id', readsLimiter, getTrip);
apiRouter.put('/trips/:id', readsLimiter, updateTrip);
apiRouter.delete('/trips/:id', readsLimiter, deleteTrip);
apiRouter.post('/places/autocomplete', readsLimiter, postAutocomplete);
apiRouter.get('/places/reverse', readsLimiter, getReverseGeocode);
apiRouter.post('/places/nearby', readsLimiter, postNearbyPlaces);
apiRouter.post('/places/along-route', readsLimiter, postAlongRoutePlaces);
apiRouter.get('/places/:placeId', readsLimiter, getPlaceDetails);

// R3: Reports & Sharing
apiRouter.get('/reports', readsLimiter, getReports);
apiRouter.post('/reports', conditionsLimiter, postReport);
apiRouter.post('/reports/:id/votes', readsLimiter, postReportVote);
apiRouter.post('/shares', readsLimiter, createShare);
apiRouter.get('/shares/:token', readsLimiter, getShare);
apiRouter.patch('/shares/:token', readsLimiter, patchShare);
apiRouter.delete('/shares/:token', readsLimiter, deleteShare);

// Admin
apiRouter.post('/admin/session', postAdminSession);
apiRouter.delete('/admin/session', deleteAdminSession);
apiRouter.get('/admin/reports', requireAdmin, getAdminReports);
apiRouter.patch('/admin/reports/:id', requireAdmin, patchAdminReport);
apiRouter.get('/admin/sources', requireAdmin, getAdminSources);
apiRouter.post('/admin/sources', requireAdmin, postAdminSource);
apiRouter.post('/admin/advisories', requireAdmin, postAdminAdvisory);
