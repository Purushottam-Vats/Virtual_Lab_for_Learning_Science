// Laws of reflection (plane mirror): angle of incidence = angle of reflection; image distance = object distance.
export const I_MIN = 0;
export const I_MAX = 85;
export const D_MIN = 2;
export const D_MAX = 15;

const rad = (d) => (d * Math.PI) / 180;

export const reflectedAngle = (i) => i;
export const imageDistance = (objectDistance) => objectDistance;

export const clampAngle = (a) => Math.max(I_MIN, Math.min(I_MAX, Math.round(a)));

// Geometry in a coordinate system with the origin at the point of incidence, x to the right, y up.
// The incident ray comes from the upper left, the reflected ray leaves to the upper right.
export function rayGeometry(iDeg, length = 150) {
  const r = reflectedAngle(iDeg);
  return {
    source: { x: -length * Math.sin(rad(iDeg)), y: length * Math.cos(rad(iDeg)) },
    reflectedEnd: { x: length * Math.sin(rad(r)), y: length * Math.cos(rad(r)) },
  };
}

// Angle of incidence for a pointer at (x, y) relative to the point of incidence (y up).
export function angleFromPointer(x, y) {
  return clampAngle((Math.atan2(-x, y) * 180) / Math.PI);
}

export function angleObservation(i) {
  const r = reflectedAngle(i);
  return { label: `Angle of reflection for i = ${i}°`, value: String(r), unit: '°', data: { i, r } };
}

export function imageObservation(d) {
  const di = imageDistance(d);
  return { label: `Image distance for object at ${d} cm`, value: String(di), unit: 'cm', data: { do: d, di } };
}

const num = (x) => typeof x === 'number' && Number.isFinite(x);

export function analyse(observations) {
  const angles = observations.filter((o) => o.data && num(o.data.i) && num(o.data.r));
  const images = observations.filter((o) => o.data && num(o.data.do) && num(o.data.di));
  const calculations = [];
  let result = '';
  if (angles.length) {
    const mean = angles.reduce((s, o) => s + Math.abs(o.data.i - o.data.r), 0) / angles.length;
    calculations.push({ label: `Mean difference between ∠i and ∠r (${angles.length} readings)`, expression: 'mean of |∠i - ∠r|', value: `${mean.toFixed(1)}°` });
    if (angles.length >= 3) result = `In all ${angles.length} readings the angle of reflection equalled the angle of incidence (∠i = ∠r), and both rays lay in one plane with the normal.`;
  }
  if (images.length) {
    const mean = images.reduce((s, o) => s + Math.abs(o.data.do - o.data.di), 0) / images.length;
    calculations.push({ label: 'Mean difference between object and image distance', expression: 'mean of |object - image|', value: `${mean.toFixed(1)} cm` });
    if (images.length >= 2) result += `${result ? ' ' : ''}The image formed by a plane mirror is virtual and as far behind the mirror as the object is in front of it.`;
  }
  return { calculations, result };
}
