'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const DEFAULT_AVOID = {
  tolls: false,
  highways: false,
  ferries: true,
};

const DEFAULT_CONSIDER = {
  fog: true,
  rain: true,
  snow: true,
  heat: true,
  wind: true,
  smog: true,
  night: true,
  advisories: true,
  reports: true,
};

export const useTripStore = create(
  persist(
    (set) => ({
      origin: null,
      destination: null,
      stops: [],
      vehicle: 'car',
      mode: 'balanced',
      avoid: DEFAULT_AVOID,
      consider: DEFAULT_CONSIDER,
      rerouteMode: 'ask',
      recents: [],
      routesResult: null,
      selectedRouteIndex: 0,
      lastCompletedTrip: null,
      language: 'en',
      units: 'km',
      vehicleRangeKm: 450,

      setLanguage: (language) => set({ language }),
      setUnits: (units) => set({ units }),
      setVehicleRangeKm: (vehicleRangeKm) => set({ vehicleRangeKm }),

      setOrigin: (origin) => set({ origin }),
      setDestination: (destination) => set({ destination }),
      swapEndpoints: () =>
        set((s) => ({ origin: s.destination, destination: s.origin, routesResult: null })),
      setVehicle: (vehicle) => set({ vehicle }),
      setMode: (mode) => set({ mode }),
      setAvoid: (avoid) => set((s) => ({ avoid: { ...s.avoid, ...avoid } })),
      setConsider: (consider) => set((s) => ({ consider: { ...s.consider, ...consider } })),
      setRerouteMode: (rerouteMode) => set({ rerouteMode }),

      addStop: (stop) =>
        set((s) => {
          if (s.stops.length >= 10) return s;
          return {
            stops: [
              ...s.stops,
              {
                id: crypto.randomUUID(),
                label: stop.label || 'Stop',
                point: stop.point,
                stayMin: stop.stayMin ?? 15,
                optional: Boolean(stop.optional),
              },
            ],
          };
        }),

      removeStop: (id) =>
        set((s) => ({ stops: s.stops.filter((st) => st.id !== id) })),

      moveStop: (fromIndex, toIndex) =>
        set((s) => {
          const next = [...s.stops];
          const [moved] = next.splice(fromIndex, 1);
          next.splice(toIndex, 0, moved);
          return { stops: next };
        }),

      updateStop: (id, patch) =>
        set((s) => ({
          stops: s.stops.map((st) => (st.id === id ? { ...st, ...patch } : st)),
        })),

      addRecent: (place) =>
        set((s) => {
          const filtered = s.recents.filter((r) => r.label !== place.label);
          return { recents: [place, ...filtered].slice(0, 8) };
        }),

      clearRecents: () => set({ recents: [] }),
      setRoutesResult: (routesResult) => set({ routesResult, selectedRouteIndex: 0 }),
      setSelectedRouteIndex: (selectedRouteIndex) => set({ selectedRouteIndex }),
      setLastCompletedTrip: (lastCompletedTrip) => set({ lastCompletedTrip }),

      loadSavedTrip: (trip) =>
        set(() => {
          const all = trip.stops || [];
          const first = all[0];
          const last = all[all.length - 1];
          const mid = all.slice(1, -1).map((s) => ({
            id: crypto.randomUUID(),
            label: s.label || 'Stop',
            point: s.placeId ? { placeId: s.placeId } : { lat: s.ownLat, lng: s.ownLng },
            stayMin: s.stayMin ?? 15,
            optional: Boolean(s.isOptional),
          }));
          return {
            origin: first
              ? {
                  label: first.label || 'Start',
                  point: first.placeId ? { placeId: first.placeId } : { lat: first.ownLat, lng: first.ownLng },
                }
              : null,
            destination: last
              ? {
                  label: last.label || 'Destination',
                  point: last.placeId ? { placeId: last.placeId } : { lat: last.ownLat, lng: last.ownLng },
                }
              : null,
            stops: mid,
            vehicle: trip.vehicle || 'car',
            routesResult: null,
          };
        }),

      resetTrip: () =>
        set({
          origin: null,
          destination: null,
          stops: [],
          routesResult: null,
          selectedRouteIndex: 0,
        }),
    }),
    {
      name: 'safe-travel-storage',
      partialize: (state) => ({
        vehicle: state.vehicle,
        mode: state.mode,
        avoid: state.avoid,
        consider: state.consider,
        rerouteMode: state.rerouteMode,
        recents: state.recents,
        lastCompletedTrip: state.lastCompletedTrip,
        language: state.language,
        units: state.units,
        vehicleRangeKm: state.vehicleRangeKm,
      }),
    }
  )
);
