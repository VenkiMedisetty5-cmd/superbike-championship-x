import { create } from 'zustand'
import { defaultSave, loadSave, saveSave } from './utils/storage'
import { TRACKS } from './game/tracks'

const initial = loadSave() || defaultSave()

export const BIKES = [
  { id: 'street125', name: 'Street Sprint 125', tier: 'Entry Sport', price: 0, color: '#ff3366', rim: '#222', stats: { accel: 6, maxSpeed: 150, handling: 7, brake: 7, grip: 7 }, desc: 'Forgiving entry-level sport bike.' },
  { id: 'urbanx', name: 'UrbanX 600', tier: 'Street Superbike', price: 600, color: '#00e5ff', rim: '#111', stats: { accel: 8, maxSpeed: 185, handling: 6, brake: 8, grip: 6 }, desc: 'Agile street superbike.' },
  { id: 'tracklite', name: 'TrackLite R', tier: 'Lightweight Track', price: 1200, color: '#00ff88', rim: '#333', stats: { accel: 9, maxSpeed: 195, handling: 8, brake: 8, grip: 8 }, desc: 'Lightweight, flickable track bike.' },
  { id: 'apexpro', name: 'Apex Pro 1000', tier: 'Professional Racing', price: 2200, color: '#aa66ff', rim: '#222', stats: { accel: 8, maxSpeed: 215, handling: 9, brake: 9, grip: 9 }, desc: 'Balanced pro racing machine.' },
  { id: 'inferno', name: 'Inferno S', tier: 'High-Performance', price: 3500, color: '#ffaa00', rim: '#1a1a1a', stats: { accel: 9, maxSpeed: 230, handling: 7, brake: 7, grip: 7 }, desc: 'Raw acceleration and top speed.' },
  { id: 'phantom', name: 'Phantom X', tier: 'Premium Superbike', price: 5500, color: '#ff00ff', rim: '#0f0f0f', stats: { accel: 9, maxSpeed: 240, handling: 8, brake: 8, grip: 8 }, desc: 'Premium all-rounder.' },
  { id: 'prototype', name: 'ProtoType R', tier: 'Advanced Prototype', price: 8000, color: '#ffffff', rim: '#333', stats: { accel: 10, maxSpeed: 250, handling: 9, brake: 9, grip: 9 }, desc: 'Cutting-edge prototype racer.' },
  { id: 'legend', name: 'Legend X', tier: 'Ultimate Championship', price: 13000, color: '#ffd700', rim: '#222', stats: { accel: 10, maxSpeed: 265, handling: 10, brake: 10, grip: 10 }, desc: 'The ultimate championship bike.' },
]

export const MODES = [
  { id: 'quick', name: 'Quick Race', desc: 'Pick bike, track and opponents. Race now.' },
  { id: 'championship', name: 'Championship', desc: 'Multi-event season with points and unlocks.' },
  { id: 'timeattack', name: 'Time Attack', desc: 'Race against the clock. Beat your best lap.' },
  { id: 'practice', name: 'Practice', desc: 'Explore a circuit and learn corners.' },
]

export const TRACK_LIST = TRACKS

const useStore = create((set, get) => ({
  ...initial,
  screen: 'menu',
  mode: 'quick',
  selectedTrack: 'gp',
  selectedBike: initial.selectedCar || 'street125',
  bikeColor: initial.carColor || '#ff3366',
  rimColor: '#222',
  numberPlate: '1',
  opponents: 5,
  laps: 3,
  quality: initial.settings?.quality || 'high',
  // runtime game
  game: {
    running: false, paused: false, speed: 0, distance: 0, score: 0, nitro: 100,
    gear: 1, timeLeft: 0, lap: 0, totalLaps: 3, position: 1, totalRiders: 6,
    coinsThisRun: 0, lastResult: null, bestLap: null, currentLapTime: 0,
  },
  runId: 0,
  // championship
  championship: initial.championship || { eventIndex: 0, points: 0, standings: [], unlockedTracks: ['gp'], finished: false },
  // actions
  setScreen: (s) => set({ screen: s }),
  setMode: (m) => set({ mode: m }),
  setSelectedTrack: (t) => set({ selectedTrack: t }),
  setSelectedBike: (b) => { set({ selectedBike: b }); const bike = BIKES.find(x=>x.id===b); if (bike) set({ bikeColor: bike.color }); persist(get()) },
  setBikeColor: (c) => { set({ bikeColor: c }); persist(get()) },
  setRimColor: (c) => { set({ rimColor: c }); persist(get()) },
  setNumberPlate: (n) => { set({ numberPlate: n }); persist(get()) },
  setOpponents: (n) => set({ opponents: n }),
  setLaps: (n) => set({ laps: n }),
  setQuality: (q) => { set({ quality: q }); persist(get()) },
  unlockBike: (id) => {
    const u = get().unlockedBikes || get().unlockedCars || []
    if (u.includes(id)) return
    set({ unlockedBikes: [...u, id] })
    persist(get())
  },
  addCoins: (n) => { set({ coins: get().coins + n }); persist(get()) },
  spendCoins: (n) => {
    if (get().coins < n) return false
    set({ coins: get().coins - n }); persist(get()); return true
  },
  upgrade: () => false,
  updateSettings: (s) => { set({ settings: { ...get().settings, ...s } }); persist(get()) },
  updateVolumes: () => {},
  setGame: (patch) => set({ game: { ...get().game, ...patch } }),
  resetGame: () => set((s) => ({ runId: s.runId + 1, game: { running: true, paused: false, speed: 0, distance: 0, score: 0, nitro: 100, gear: 1, timeLeft: (s.mode==='timeattack'? (s.laps? s.laps*90 : 180) : 0), lap: 0, totalLaps: s.mode==='practice'? 0 : (s.laps||3), position: 1, totalRiders: (s.mode==='practice'?1:(s.opponents||5)+1), coinsThisRun: 0, lastResult: null, bestLap: null, currentLapTime: 0 } })),
  addHighScore: (entry) => {
    const list = [...get().highScores, entry].sort((a,b)=> (b.score||0)-(a.score||0)).slice(0,20)
    set({ highScores: list })
    if ((entry.lapTime||0)>0 && (!get().bestLapTime || entry.lapTime < get().bestLapTime)) set({ bestLapTime: entry.lapTime })
    persist(get())
  },
  // championship
  startChampionship: () => set({ championship: { eventIndex: 0, points: 0, standings: [], unlockedTracks: ['gp'], finished: false } }),
  unlockTrack: (id) => {
    const c = get().championship
    if (c.unlockedTracks.includes(id)) return
    set({ championship: { ...c, unlockedTracks: [...c.unlockedTracks, id] } })
    persist(get())
  },
  addChampPoints: (pts) => {
    const c = get().championship
    set({ championship: { ...c, points: c.points + pts } })
    persist(get())
  },
  advanceChampEvent: () => {
    const c = get().championship
    const next = c.eventIndex + 1
    const finished = next >= TRACKS.length
    set({ championship: { ...c, eventIndex: Math.min(next, TRACKS.length-1), finished } })
    if (!finished) {
      const nextTrack = TRACKS[next]
      if (nextTrack && !c.unlockedTracks.includes(nextTrack.id)) {
        set({ championship: { ...get().championship, unlockedTracks: [...get().championship.unlockedTracks, nextTrack.id] } })
      }
    }
    persist(get())
  },
}))

function persist(state) {
  saveSave({
    coins: state.coins,
    highScores: state.highScores,
    unlockedBikes: state.unlockedBikes || state.unlockedCars || ['street125'],
    unlockedCars: state.unlockedBikes || state.unlockedCars || ['street125'],
    selectedBike: state.selectedBike,
    selectedCar: state.selectedBike,
    bikeColor: state.bikeColor,
    carColor: state.bikeColor,
    rimColor: state.rimColor,
    numberPlate: state.numberPlate,
    upgrades: state.upgrades || { engine:0, brakes:0, handling:0 },
    settings: { music: state.settings?.music ?? 0.6, sfx: state.settings?.sfx ?? 0.8, quality: state.quality },
    bestDistance: state.bestDistance || 0,
    bestLapTime: state.bestLapTime || null,
    championship: state.championship,
  })
}

export default useStore
export { useStore }