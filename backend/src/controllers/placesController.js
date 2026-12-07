import { z } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../errors/AppError.js';
import { consumeDailyQuota } from '../services/usageService.js';
import { sendSuccess } from '../utils/response.js';

const nearbySchema = z.object({
  center: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  radius: z.number().int().min(500).max(50000).default(10000),
  category: z.string().min(1).max(40).default('restaurant'),
  query: z.string().max(80).optional(),
  openNow: z.boolean().optional(),
});

const alongRouteSchema = z.object({
  polyline: z.string().min(1),
  origin: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
  category: z.string().min(1).max(40).default('restaurant'),
  query: z.string().max(80).optional(),
  openNow: z.boolean().optional(),
});

function scorePlace(p, avgRating = 4.0) {
  const v = p.userRatingCount || 0;
  const R = p.rating || avgRating;
  const detour = p.detourMin || 0;
  return Number((((v * R + 50 * avgRating) / (v + 50)) - 0.02 * detour).toFixed(2));
}

function mapPlace(p, category, detourMin = 0) {
  return {
    id: p.id,
    name: p.displayName?.text || 'Unnamed place',
    category,
    address: p.formattedAddress || 'Address not listed',
    lat: p.location?.latitude ?? null,
    lng: p.location?.longitude ?? null,
    rating: p.rating ?? null,
    userRatingCount: p.userRatingCount ?? 0,
    openNow: p.currentOpeningHours?.openNow ?? null,
    priceLevel: p.priceLevel || null,
    detourMin,
  };
}

export async function postNearbyPlaces(req, res, next) {
  try {
    const input = nearbySchema.parse(req.body);
    await consumeDailyQuota('places');

    if (!env.googleMapsServerKey) {
      const sample = [
        {
          id: 'sample-fuel-1',
          name: 'PSO Highway Station',
          category: input.category,
          address: 'M-2 Motorway Service Area',
          lat: input.center.lat + 0.01,
          lng: input.center.lng + 0.01,
          rating: 4.3,
          userRatingCount: 180,
          openNow: true,
          detourMin: 1,
        },
        {
          id: 'sample-food-2',
          name: 'Bhera Rest & Food Court',
          category: input.category,
          address: 'Bhera Interchange, M-2',
          lat: input.center.lat + 0.02,
          lng: input.center.lng - 0.01,
          rating: 4.1,
          userRatingCount: 420,
          openNow: true,
          detourMin: 2,
        },
      ].map((p) => ({ ...p, score: scorePlace(p) }));

      return sendSuccess(res, { places: sample, simulated: true });
    }

    const resApi = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': env.googleMapsServerKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.currentOpeningHours.openNow,places.priceLevel',
      },
      body: JSON.stringify({
        textQuery: input.query ? `${input.category.replace('_', ' ')} ${input.query}` : input.category.replace('_', ' '),
        openNow: input.openNow || undefined,
        locationBias: {
          circle: {
            center: { latitude: input.center.lat, longitude: input.center.lng },
            radius: input.radius,
          },
        },
        maxResultCount: 15,
      }),
    });

    if (!resApi.ok) throw new AppError(502, 'UPSTREAM_FAILED', 'Google Places request failed.');
    const json = await resApi.json();
    const raw = (json.places || []).map((p) => mapPlace(p, input.category, 0));

    const avg = raw.length ? raw.reduce((s, p) => s + (p.rating || 4), 0) / raw.length : 4;
    const places = raw
      .map((p) => ({ ...p, score: scorePlace(p, avg) }))
      .sort((a, b) => b.score - a.score);

    return sendSuccess(res, { places });
  } catch (err) {
    next(err);
  }
}

export async function postAlongRoutePlaces(req, res, next) {
  try {
    const input = alongRouteSchema.parse(req.body);
    await consumeDailyQuota('places');

    if (!env.googleMapsServerKey) {
      return sendSuccess(res, { places: [], simulated: true });
    }

    const body = {
      textQuery: input.query ? `${input.category.replace('_', ' ')} ${input.query}` : input.category.replace('_', ' '),
      openNow: input.openNow || undefined,
      searchAlongRouteParameters: {
        polyline: { encodedPolyline: input.polyline },
      },
      ...(input.origin
        ? {
            routingParameters: {
              origin: { latitude: input.origin.lat, longitude: input.origin.lng },
            },
          }
        : {}),
      maxResultCount: 15,
    };

    const resApi = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': env.googleMapsServerKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.currentOpeningHours.openNow,places.priceLevel,routingSummaries',
      },
      body: JSON.stringify(body),
    });

    if (!resApi.ok) throw new AppError(502, 'UPSTREAM_FAILED', 'Google Places along-route request failed.');
    const json = await resApi.json();
    const summaries = json.routingSummaries || [];
    const raw = (json.places || []).map((p, idx) => {
      const durStr = summaries[idx]?.legs?.[0]?.duration || '0s';
      const mins = Math.round((Number(String(durStr).replace('s', '')) || 0) / 60);
      return mapPlace(p, input.category, mins);
    });

    const avg = raw.length ? raw.reduce((s, p) => s + (p.rating || 4), 0) / raw.length : 4;
    const places = raw
      .map((p) => ({ ...p, score: scorePlace(p, avg) }))
      .sort((a, b) => b.score - a.score);

    return sendSuccess(res, { places });
  } catch (err) {
    next(err);
  }
}

export async function getPlaceDetails(req, res, next) {
  try {
    const placeId = String(req.params.placeId || '');
    if (!placeId || placeId.length > 300) {
      throw new AppError(400, 'INVALID_INPUT', 'Invalid placeId.');
    }
    await consumeDailyQuota('places');

    if (!env.googleMapsServerKey) {
      return sendSuccess(res, {
        id: placeId,
        name: 'Sample Place Details',
        address: 'M-2 Motorway, Pakistan',
        rating: 4.3,
        userRatingCount: 180,
        phone: '+92 51 111 000 000',
        website: 'https://maps.google.com',
        googleMapsUri: `https://www.google.com/maps/place/?q=place_id:${placeId}`,
        reviews: [],
      });
    }

    const resApi = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
      headers: {
        'X-Goog-Api-Key': env.googleMapsServerKey,
        'X-Goog-FieldMask':
          'id,displayName,formattedAddress,location,rating,userRatingCount,nationalPhoneNumber,websiteUri,googleMapsUri,reviews',
      },
    });
    if (!resApi.ok) throw new AppError(404, 'NOT_FOUND', 'Place not found.');
    const p = await resApi.json();

    return sendSuccess(res, {
      id: p.id,
      name: p.displayName?.text || 'Place',
      address: p.formattedAddress || 'Not listed',
      lat: p.location?.latitude ?? null,
      lng: p.location?.longitude ?? null,
      rating: p.rating ?? null,
      userRatingCount: p.userRatingCount ?? 0,
      phone: p.nationalPhoneNumber || null,
      website: p.websiteUri || null,
      googleMapsUri: p.googleMapsUri || null,
      reviews: (p.reviews || []).slice(0, 3).map((r) => ({
        author: r.authorAttribution?.displayName || 'Google user',
        rating: r.rating,
        text: r.text?.text || '',
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function postAutocomplete(req, res, next) {
  try {
    const input = z
      .object({
        query: z.string().min(2).max(120),
        lat: z.number().min(-90).max(90).optional(),
        lng: z.number().min(-180).max(180).optional(),
        sessionToken: z.string().max(128).optional(),
      })
      .parse(req.body);

    await consumeDailyQuota('places');

    if (!env.googleMapsServerKey) {
      return sendSuccess(res, { suggestions: [], simulated: true });
    }

    const body = {
      input: input.query,
      includedRegionCodes: ['pk'],
      ...(input.sessionToken ? { sessionToken: input.sessionToken } : {}),
      ...(typeof input.lat === 'number' && typeof input.lng === 'number'
        ? {
            locationBias: {
              circle: {
                center: { latitude: input.lat, longitude: input.lng },
                radius: 50000.0,
              },
            },
          }
        : {}),
    };

    const resApi = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': env.googleMapsServerKey,
      },
      body: JSON.stringify(body),
    });

    if (!resApi.ok) {
      throw new AppError(502, 'UPSTREAM_FAILED', 'Google Places autocomplete failed.');
    }

    const json = await resApi.json();
    const suggestions = (json.suggestions || [])
      .map((s) => s.placePrediction)
      .filter(Boolean)
      .map((p) => ({
        placeId: p.placeId,
        mainText: p.structuredFormat?.mainText?.text || p.text?.text || 'Place',
        secondaryText: p.structuredFormat?.secondaryText?.text || '',
        fullText: p.text?.text || '',
      }));

    return sendSuccess(res, { suggestions });
  } catch (err) {
    next(err);
  }
}

export async function getReverseGeocode(req, res, next) {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      throw new AppError(400, 'INVALID_INPUT', 'Valid lat and lng are required.');
    }

    const fallback = `Current location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    if (!env.googleMapsServerKey) {
      return sendSuccess(res, { label: fallback });
    }

    // Use Places API (New) searchNearby to find nearest road/landmark if Geocoding API isn't enabled on server key
    try {
      const geoRes = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(env.googleMapsServerKey)}`
      );
      const geoJson = await geoRes.json();
      if (geoJson.status === 'OK' && geoJson.results?.[0]?.formatted_address) {
        return sendSuccess(res, { label: geoJson.results[0].formatted_address });
      }
    } catch {
      // ignore and try Places fallback
    }

    try {
      const nearbyRes = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': env.googleMapsServerKey,
          'X-Goog-FieldMask': 'places.displayName,places.shortFormattedAddress',
        },
        body: JSON.stringify({
          locationRestriction: {
            circle: { center: { latitude: lat, longitude: lng }, radius: 500.0 },
          },
          maxResultCount: 1,
        }),
      });
      if (nearbyRes.ok) {
        const nearbyJson = await nearbyRes.json();
        const p = nearbyJson.places?.[0];
        if (p) {
          return sendSuccess(res, {
            label: p.shortFormattedAddress || p.displayName?.text || fallback,
          });
        }
      }
    } catch {
      // ignore
    }

    return sendSuccess(res, { label: fallback });
  } catch (err) {
    next(err);
  }
}
