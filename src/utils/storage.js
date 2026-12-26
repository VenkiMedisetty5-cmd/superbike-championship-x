const KEY = 'superbike_x_v1'

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch (e) {
    return null
  }
}

export function saveSave(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch (e) {}
}

export function defaultSave() {
  return {
    coins: 0,
    highScores: [],
    unlockedBikes: ['street125'],
    unlockedCars: ['street125'],
    selectedBike: 'street125',
    selectedCar: 'street125',
    bikeColor: '#ff3366',
    carColor: '#ff3366',
    rimColor: '#222',
    numberPlate: '1',
    championship: { eventIndex: 0, points: 0, standings: [], unlockedTracks: ['gp'], finished: false },
    upgrades: { engine: 0, brakes: 0, handling: 0 },
    settings: { music: 0.6, sfx: 0.8, quality: 'high' },
    bestDistance: 0,
    bestLapTime: null,
  }
}
