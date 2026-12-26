import { useState, useEffect } from 'react'
import useStore, { BIKES, TRACK_LIST, MODES } from './store'
import { initAudio, setVolumes, startMusic, stopMusic, playClick } from './utils/audio'
import { Canvas } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette, SMAA, ChromaticAberration } from '@react-three/postprocessing'
import Game from './game/Game'
import HUD from './components/HUD'
import PauseMenu from './components/PauseMenu'
import GameOver from './components/GameOver'

function Button({ children, onClick, className = '' }) {
  return (
    <button onClick={() => { playClick(); onClick && onClick() }} className={`px-6 py-3 rounded-xl font-bold bg-gradient-to-r from-cyan-500 to-fuchsia-500 text-white shadow-lg hover:scale-105 transition ${className}`}>
      {children}
    </button>
  )
}

function Menu() {
  const setScreen = useStore(s => s.setScreen)
  useEffect(() => { startMusic() }, [])
  const coins = useStore(s => s.coins)
  const champ = useStore(s => s.championship)
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-indigo-950 via-purple-950 to-black text-white overflow-auto">
      <h1 className="text-5xl md:text-7xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-fuchsia-500 drop-shadow-lg mb-2 text-center">SUPERBIKE<br/>CHAMPIONSHIP X</h1>
      <p className="text-cyan-200 mb-8">Professional 3D motorcycle racing</p>
      <div className="flex flex-col gap-3 w-72">
        <Button onClick={() => setScreen('modes')}>Quick Race</Button>
        <Button onClick={() => { if (!champ || champ.finished) useStore.getState().startChampionship(); setScreen('championship') }}>Championship</Button>
        <Button onClick={() => setScreen('timeattack')}>Time Attack</Button>
        <Button onClick={() => setScreen('practice')}>Practice</Button>
        <Button onClick={() => setScreen('garage')}>Garage</Button>
        <Button onClick={() => setScreen('leaderboard')}>Leaderboard</Button>
        <Button onClick={() => setScreen('settings')}>Settings</Button>
      </div>
      <div className="absolute bottom-4 text-sm text-gray-400">Coins: {coins}</div>
    </div>
  )
}

function ModeSelect() {
  const setScreen = useStore(s => s.setScreen)
  const setMode = useStore(s => s.setMode)
  const setTrack = useStore(s => s.setSelectedTrack)
  const selectedTrack = useStore(s => s.selectedTrack)
  const opponents = useStore(s => s.opponents)
  const setOpps = useStore(s => s.setOpponents)
  const laps = useStore(s => s.laps)
  const setLaps = useStore(s => s.setLaps)
  const unlocked = useStore(s => s.championship.unlockedTracks)
  return (
    <div className="absolute inset-0 p-6 bg-gradient-to-b from-indigo-950 to-black text-white overflow-auto">
      <h2 className="text-3xl font-bold mb-4">Quick Race Setup</h2>
      <h3 className="font-bold mb-2">Track</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
        {TRACK_LIST.map(t => {
          const isUnlocked = unlocked.includes(t.id)
          return (
            <button key={t.id} disabled={!isUnlocked} onClick={() => isUnlocked && setTrack(t.id)}
              className={`p-3 rounded-xl border-2 text-left ${selectedTrack === t.id ? 'border-cyan-400 bg-cyan-900/40' : 'border-gray-600'} ${!isUnlocked ? 'opacity-40 cursor-not-allowed' : ''}`}>
              <div className="font-bold">{t.name}</div>
              <div className="text-xs text-gray-300">{t.desc}</div>
            </button>
          )
        })}
      </div>
      <h3 className="font-bold mb-2">Opponents: {opponents}</h3>
      <input type="range" min="1" max="8" value={opponents} onChange={e => setOpps(parseInt(e.target.value))} className="w-full mb-4" />
      <h3 className="font-bold mb-2">Laps: {laps}</h3>
      <input type="range" min="1" max="7" value={laps} onChange={e => setLaps(parseInt(e.target.value))} className="w-full mb-6" />
      <div className="flex gap-4">
        <Button onClick={() => setScreen('menu')}>Back</Button>
        <Button onClick={() => { setMode('quick'); useStore.getState().resetGame(); setScreen('game') }}>Start Race</Button>
      </div>
    </div>
  )
}

function TimeAttackSetup() {
  const setScreen = useStore(s => s.setScreen)
  const setMode = useStore(s => s.setMode)
  const setTrack = useStore(s => s.setSelectedTrack)
  const selectedTrack = useStore(s => s.selectedTrack)
  const laps = useStore(s => s.laps)
  const setLaps = useStore(s => s.setLaps)
  const unlocked = useStore(s => s.championship.unlockedTracks)
  return (
    <div className="absolute inset-0 p-6 bg-gradient-to-b from-indigo-950 to-black text-white overflow-auto">
      <h2 className="text-3xl font-bold mb-4">Time Attack Setup</h2>
      <h3 className="font-bold mb-2">Track</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
        {TRACK_LIST.map(t => {
          const isUnlocked = unlocked.includes(t.id)
          return (
            <button key={t.id} disabled={!isUnlocked} onClick={() => isUnlocked && setTrack(t.id)}
              className={`p-3 rounded-xl border-2 text-left ${selectedTrack === t.id ? 'border-cyan-400 bg-cyan-900/40' : 'border-gray-600'} ${!isUnlocked ? 'opacity-40' : ''}`}>
              <div className="font-bold">{t.name}</div>
              <div className="text-xs text-gray-300">{t.desc}</div>
            </button>
          )
        })}
      </div>
      <h3 className="font-bold mb-2">Laps: {laps}</h3>
      <input type="range" min="1" max="5" value={laps} onChange={e => setLaps(parseInt(e.target.value))} className="w-full mb-6" />
      <div className="flex gap-4">
        <Button onClick={() => setScreen('menu')}>Back</Button>
        <Button onClick={() => { setMode('timeattack'); useStore.getState().resetGame(); setScreen('game') }}>Start</Button>
      </div>
    </div>
  )
}

function PracticeSetup() {
  const setScreen = useStore(s => s.setScreen)
  const setMode = useStore(s => s.setMode)
  const setTrack = useStore(s => s.setSelectedTrack)
  const selectedTrack = useStore(s => s.selectedTrack)
  const unlocked = useStore(s => s.championship.unlockedTracks)
  return (
    <div className="absolute inset-0 p-6 bg-gradient-to-b from-indigo-950 to-black text-white overflow-auto">
      <h2 className="text-3xl font-bold mb-4">Practice Setup</h2>
      <h3 className="font-bold mb-2">Track</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
        {TRACK_LIST.map(t => {
          const isUnlocked = unlocked.includes(t.id)
          return (
            <button key={t.id} disabled={!isUnlocked} onClick={() => isUnlocked && setTrack(t.id)}
              className={`p-3 rounded-xl border-2 text-left ${selectedTrack === t.id ? 'border-cyan-400 bg-cyan-900/40' : 'border-gray-600'} ${!isUnlocked ? 'opacity-40' : ''}`}>
              <div className="font-bold">{t.name}</div>
              <div className="text-xs text-gray-300">{t.desc}</div>
            </button>
          )
        })}
      </div>
      <div className="flex gap-4">
        <Button onClick={() => setScreen('menu')}>Back</Button>
        <Button onClick={() => { setMode('practice'); useStore.getState().resetGame(); setScreen('game') }}>Start</Button>
      </div>
    </div>
  )
}

function ChampionshipScreen() {
  const setScreen = useStore(s => s.setScreen)
  const champ = useStore(s => s.championship)
  const track = TRACK_LIST[champ.eventIndex] || TRACK_LIST[0]
  const setMode = useStore(s => s.setMode)
  const setSelectedTrack = useStore(s => s.setSelectedTrack)
  return (
    <div className="absolute inset-0 p-6 bg-gradient-to-b from-indigo-950 to-black text-white overflow-auto">
      <h2 className="text-3xl font-bold mb-4">Championship</h2>
      {champ.finished ? (
        <div>
          <p className="text-2xl text-yellow-400 mb-4">Season Complete! Points: {champ.points}</p>
          <Button onClick={() => { useStore.getState().startChampionship(); setScreen('menu') }}>New Season</Button>
        </div>
      ) : (
        <div>
          <p className="mb-2">Event {champ.eventIndex + 1} / {TRACK_LIST.length}</p>
          <p className="text-xl font-bold text-cyan-300 mb-2">{track.name}</p>
          <p className="text-gray-300 mb-4">Season Points: {champ.points}</p>
          <div className="mb-4">
            <h3 className="font-bold mb-2">Unlocked Tracks</h3>
            <div className="flex flex-wrap gap-2">
              {champ.unlockedTracks.map(id => {
                const t = TRACK_LIST.find(x => x.id === id)
                return <span key={id} className="px-3 py-1 rounded bg-cyan-900/50 border border-cyan-700 text-sm">{t?.name}</span>
              })}
            </div>
          </div>
          <div className="flex gap-4">
            <Button onClick={() => setScreen('menu')}>Back</Button>
            <Button onClick={() => {
              setMode('championship')
              setSelectedTrack(track.id)
              useStore.getState().resetGame()
              setScreen('game')
            }}>Start Event</Button>
          </div>
        </div>
      )}
    </div>
  )
}

function Garage() {
  const setScreen = useStore(s => s.setScreen)
  const selectedBike = useStore(s => s.selectedBike)
  const unlockedBikes = useStore(s => s.unlockedBikes || s.unlockedCars || ['street125'])
  const coins = useStore(s => s.coins)
  const bikeColor = useStore(s => s.bikeColor)
  const rimColor = useStore(s => s.rimColor)
  const numberPlate = useStore(s => s.numberPlate)
  const setSelectedBike = useStore(s => s.setSelectedBike)
  const setBikeColor = useStore(s => s.setBikeColor)
  const setRimColor = useStore(s => s.setRimColor)
  const setNumberPlate = useStore(s => s.setNumberPlate)
  const spendCoins = useStore(s => s.spendCoins)
  const unlockBike = useStore(s => s.unlockBike)
  const bike = BIKES.find(b => b.id === selectedBike) || BIKES[0]

  return (
    <div className="absolute inset-0 p-6 bg-gradient-to-b from-indigo-950 to-black text-white overflow-auto">
      <h2 className="text-3xl font-bold mb-4">Garage</h2>
      <div className="mb-2 text-cyan-300">Coins: {coins}</div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {BIKES.map(b => {
          const unlocked = unlockedBikes.includes(b.id)
          return (
            <button key={b.id} onClick={() => {
              if (unlocked) setSelectedBike(b.id)
              else if (coins >= b.price) { spendCoins(b.price); unlockBike(b.id); setSelectedBike(b.id) }
            }} className={`p-3 rounded-xl border-2 ${selectedBike === b.id ? 'border-cyan-400 bg-cyan-900/40' : 'border-gray-600'}`}>
              <div className="font-bold">{b.name}</div>
              <div className="text-xs text-gray-300">{b.tier}</div>
              <div className="text-xs text-gray-400">Spd {b.stats.maxSpeed} Acc {b.stats.accel} Hnd {b.stats.handling}</div>
              {!unlocked && <div className="text-yellow-400 text-sm mt-1">Unlock: {b.price}</div>}
            </button>
          )
        })}
      </div>
      <div className="mb-4 flex flex-wrap gap-6 items-center">
        <div>
          <h3 className="font-bold mb-2">Body Paint</h3>
          <input type="color" value={bikeColor} onChange={e => setBikeColor(e.target.value)} />
        </div>
        <div>
          <h3 className="font-bold mb-2">Rim Color</h3>
          <input type="color" value={rimColor} onChange={e => setRimColor(e.target.value)} />
        </div>
        <div>
          <h3 className="font-bold mb-2">Number Plate</h3>
          <input type="text" maxLength={3} value={numberPlate} onChange={e => setNumberPlate(e.target.value)} className="px-2 py-1 rounded text-black w-16" />
        </div>
      </div>
      <div className="mb-4 text-gray-300 text-sm">{bike.desc}</div>
      <div className="flex gap-4">
        <Button onClick={() => setScreen('menu')}>Back</Button>
      </div>
    </div>
  )
}

function Settings() {
  const setScreen = useStore(s => s.setScreen)
  const settings = useStore(s => s.settings) || { music: 0.6, sfx: 0.8 }
  const updateSettings = useStore(s => s.updateSettings)
  const quality = useStore(s => s.quality)
  const setQuality = useStore(s => s.setQuality)
  useEffect(() => { setVolumes(settings.music, settings.sfx) }, [settings])
  return (
    <div className="absolute inset-0 p-6 bg-gradient-to-b from-indigo-950 to-black text-white overflow-auto">
      <h2 className="text-3xl font-bold mb-4">Settings</h2>
      <div className="mb-4">
        <label>Music: {Math.round(settings.music * 100)}</label>
        <input type="range" min="0" max="1" step="0.05" value={settings.music} onChange={e => updateSettings({ music: parseFloat(e.target.value) })} className="w-full" />
      </div>
      <div className="mb-4">
        <label>SFX: {Math.round(settings.sfx * 100)}</label>
        <input type="range" min="0" max="1" step="0.05" value={settings.sfx} onChange={e => updateSettings({ sfx: parseFloat(e.target.value) })} className="w-full" />
      </div>
      <div className="mb-4">
        <label className="block mb-2">Graphics Quality</label>
        <div className="flex gap-2">
          {['low', 'medium', 'high'].map(q => (
            <button key={q} onClick={() => setQuality(q)} className={`px-4 py-2 rounded-lg ${quality === q ? 'bg-cyan-500' : 'bg-gray-700'}`}>{q}</button>
          ))}
        </div>
      </div>
      <Button onClick={() => setScreen('menu')}>Back</Button>
    </div>
  )
}

function Leaderboard() {
  const setScreen = useStore(s => s.setScreen)
  const highScores = useStore(s => s.highScores)
  return (
    <div className="absolute inset-0 p-6 bg-gradient-to-b from-indigo-950 to-black text-white overflow-auto">
      <h2 className="text-3xl font-bold mb-4">Leaderboard</h2>
      <table className="w-full text-left">
        <thead><tr><th>#</th><th>Rider</th><th>Score</th><th>Distance</th><th>Mode</th></tr></thead>
        <tbody>
          {highScores.map((h, i) => (
            <tr key={i} className="border-t border-gray-700">
              <td>{i + 1}</td><td>{h.name}</td><td>{h.score}</td><td>{h.distance}</td><td>{h.mode}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {highScores.length === 0 && <p className="text-gray-400 mt-4">No scores yet.</p>}
      <div className="mt-6"><Button onClick={() => setScreen('menu')}>Back</Button></div>
    </div>
  )
}

function GameScreen() {
  const screen = useStore(s => s.screen)
  const mode = useStore(s => s.mode)
  const selectedTrack = useStore(s => s.selectedTrack)
  const championship = useStore(s => s.championship)
  const selectedBike = useStore(s => s.selectedBike)
  const bikeColor = useStore(s => s.bikeColor)
  const upgrades = useStore(s => s.upgrades) || { engine: 0, brakes: 0, handling: 0 }
  const setScreen = useStore(s => s.setScreen)
  const [result, setResult] = useState(null)
  const runId = useStore(s => s.runId)
  const bike = BIKES.find(b => b.id === selectedBike) || BIKES[0]
  const paused = useStore(s => s.game.paused)
  const quality = useStore(s => s.quality)

  const trackId = mode === 'championship' ? (TRACK_LIST[championship.eventIndex]?.id || 'gp') : selectedTrack

  useEffect(() => {
    initAudio()
  }, [])

  if (screen !== 'game') return null

  return (
    <div className="absolute inset-0">
      <Canvas shadows dpr={[1, 1.5]} gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }} camera={{ position: [0, 5, -10], fov: 60, near: 0.1, far: 500 }}>
        <Game key={runId} mode={mode} env={null} car={bike} color={bikeColor} upgrades={upgrades} track={trackId} onEnd={(r) => { setResult(r); setScreen('gameover') }} />
        {quality !== 'low' && (
          <EffectComposer multisampling={0}>
            <Bloom intensity={0.6} luminanceThreshold={0.6} luminanceSmoothing={0.3} />
            <ChromaticAberration offset={[0.0005, 0.0005]} />
            <Vignette eskil={false} offset={0.3} darkness={0.6} />
            <SMAA />
          </EffectComposer>
        )}
      </Canvas>
      <HUD />
      {paused && <PauseMenu />}
    </div>
  )
}

export default function App() {
  const screen = useStore(s => s.screen)
  const setScreen = useStore(s => s.setScreen)
  const mode = useStore(s => s.mode)
  return (
    <div className="w-full h-full relative">
      {screen === 'menu' && <Menu />}
      {screen === 'modes' && <ModeSelect />}
      {screen === 'timeattack' && <TimeAttackSetup />}
      {screen === 'practice' && <PracticeSetup />}
      {screen === 'championship' && <ChampionshipScreen />}
      {screen === 'garage' && <Garage />}
      {screen === 'settings' && <Settings />}
      {screen === 'leaderboard' && <Leaderboard />}
      {screen === 'game' && <GameScreen />}
      {screen === 'gameover' && <GameOver onMenu={() => {
        // if championship, advance event
        if (mode === 'championship') {
          const g = useStore.getState().game
          const result = g.lastResult
          if (result?.win) useStore.getState().advanceChampEvent()
        }
        setScreen('menu')
      }} onRetry={() => { useStore.getState().resetGame(); setScreen('game') }} />}
    </div>
  )
}