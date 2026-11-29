'use strict';
// Browser GPS access.

function locate() {
  if (!('geolocation' in navigator)) return Promise.resolve(G.gps = gpsMatch(null));
  return new Promise(res => navigator.geolocation.getCurrentPosition(
    p => res(G.gps = gpsMatch({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy })),
    () => res(G.gps = gpsMatch(null)),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }));
}
