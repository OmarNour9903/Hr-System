// Browser geolocation wrapped in a promise with readable error reasons.

export function getPosition({ timeout = 15000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) { reject(Object.assign(new Error('unsupported'), { reason: 'unsupported' })); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: Math.round(pos.coords.accuracy),
      }),
      (err) => {
        const reason = err.code === 1 ? 'permission' : err.code === 3 ? 'timeout' : 'unavailable';
        reject(Object.assign(new Error(reason), { reason }));
      },
      { enableHighAccuracy: true, timeout, maximumAge: 0 },
    );
  });
}
