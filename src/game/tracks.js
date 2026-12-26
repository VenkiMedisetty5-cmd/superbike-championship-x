// 5 racing circuits as closed centerline waypoint loops (meters, XZ plane).
// Each track: id, name, env (sky/fog/road/accent/lighting), waypoints [{x,z}], laps default, unlock cost.

export const TRACKS = [
  {
    id: 'gp',
    name: 'International Grand Prix',
    desc: 'Long straights and technical corners. Wide racing surface.',
    env: { sky: '#87ceeb', fog: '#cfe8ff', road: '#2a2a2e', accent: '#ff3366', ambient: 0.7, sun: 1.1, night: false },
    laps: 3,
    width: 16,
    waypoints: [
      {x:0,z:0},{x:0,z:60},{x:20,z:90},{x:60,z:100},{x:100,z:90},
      {x:120,z:60},{x:120,z:0},{x:120,z:-60},{x:100,z:-90},{x:60,z:-100},
      {x:20,z:-90},{x:0,z:-60},{x:-20,z:-30},{x:-20,z:30}
    ],
  },
  {
    id: 'mountain',
    name: 'Mountain Racing Circuit',
    desc: 'Elevation changes, tight corners, beautiful mountains.',
    env: { sky: '#a8c8e8', fog: '#d6e6f5', road: '#3a3a3a', accent: '#4caf50', ambient: 0.65, sun: 1.0, night: false },
    laps: 3,
    width: 13,
    waypoints: [
      {x:0,z:0},{x:10,z:40},{x:40,z:60},{x:70,z:50},{x:90,z:20},
      {x:80,z:-20},{x:50,z:-50},{x:10,z:-60},{x:-30,z:-40},{x:-50,z:-10},
      {x:-40,z:20},{x:-20,z:40}
    ],
  },
  {
    id: 'desert',
    name: 'Desert International Circuit',
    desc: 'Desert environment, fast corners, long straights.',
    env: { sky: '#ff9966', fog: '#ffcc99', road: '#5a4a3a', accent: '#ffaa00', ambient: 0.8, sun: 1.3, night: false },
    laps: 3,
    width: 15,
    waypoints: [
      {x:0,z:0},{x:0,z:80},{x:30,z:110},{x:80,z:110},{x:110,z:80},
      {x:110,z:0},{x:110,z:-80},{x:80,z:-110},{x:30,z:-110},{x:0,z:-80},
      {x:-30,z:-40},{x:-30,z:40}
    ],
  },
  {
    id: 'coastal',
    name: 'Coastal Racing Circuit',
    desc: 'Ocean views, beautiful surroundings, challenging turns.',
    env: { sky: '#6ec6ff', fog: '#bfe7ff', road: '#303038', accent: '#00bcd4', ambient: 0.75, sun: 1.15, night: false },
    laps: 3,
    width: 14,
    waypoints: [
      {x:0,z:0},{x:20,z:50},{x:60,z:70},{x:100,z:55},{x:120,z:10},
      {x:100,z:-40},{x:60,z:-70},{x:20,z:-55},{x:-10,z:-10},{x:-20,z:25}
    ],
  },
  {
    id: 'night',
    name: 'Night Racing Circuit',
    desc: 'Nighttime lighting, illuminated track, dramatic atmosphere.',
    env: { sky: '#050510', fog: '#0a0a20', road: '#111122', accent: '#00ffff', ambient: 0.25, sun: 0.0, night: true },
    laps: 3,
    width: 14,
    waypoints: [
      {x:0,z:0},{x:0,z:50},{x:30,z:80},{x:70,z:85},{x:100,z:60},
      {x:105,z:10},{x:85,z:-40},{x:50,z:-75},{x:10,z:-70},{x:-20,z:-30},
      {x:-25,z:15}
    ],
  },
]

export function trackLength(wp) {
  let L = 0
  for (let i = 0; i < wp.length; i++) {
    const a = wp[i], b = wp[(i+1)%wp.length]
    L += Math.hypot(b.x-a.x, b.z-a.z)
  }
  return L
}

export function nearestOnTrack(wp, pos) {
  let best = { dist: Infinity, point: {x:wp[0].x,z:wp[0].z}, idx:0, t:0, segLen:1 }
  for (let i = 0; i < wp.length; i++) {
    const a = wp[i], b = wp[(i+1)%wp.length]
    const ax = b.x-a.x, az = b.z-a.z
    const len2 = ax*ax+az*az || 1
    let t = ((pos.x-a.x)*ax + (pos.z-a.z)*az)/len2
    t = Math.max(0, Math.min(1, t))
    const px = a.x + ax*t, pz = a.z + az*t
    const d = Math.hypot(pos.x-px, pos.z-pz)
    if (d < best.dist) best = { dist:d, point:{x:px,z:pz}, idx:i, t, segLen:Math.sqrt(len2) }
  }
  return best
}

export function pointAtProgress(wp, progress) {
  // progress in meters along centerline from start; returns {x,z,yaw}
  const n = wp.length
  let remaining = progress
  for (let lap = 0; lap < 10; lap++) {
    for (let i = 0; i < n; i++) {
      const a = wp[i], b = wp[(i+1)%n]
      const seg = Math.hypot(b.x-a.x, b.z-a.z)
      if (remaining <= seg) {
        const t = remaining / (seg || 1)
        const x = a.x + (b.x-a.x)*t
        const z = a.z + (b.z-a.z)*t
        const yaw = Math.atan2(b.x-a.x, b.z-a.z)
        return { x, z, yaw }
      }
      remaining -= seg
    }
  }
  const a = wp[0], b = wp[1]
  return { x:a.x, z:a.z, yaw: Math.atan2(b.x-a.x, b.z-a.z) }
}