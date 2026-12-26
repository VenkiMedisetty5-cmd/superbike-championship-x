import useStore from '../store'

export default function HUD() {
  const game = useStore(s => s.game)
  const mode = useStore(s => s.mode)
  const setIn = (k, v) => { if (window.__neonInput) window.__neonInput[k] = v }

  return (
    <div className="absolute inset-0 pointer-events-none">
      <div className="absolute top-4 left-4 right-4 flex justify-between text-white font-bold text-sm md:text-base">
        <div>Speed: {Math.round(game.speed)} km/h</div>
        {game.totalLaps > 0 && <div>Lap: {Math.min(game.lap + 1, game.totalLaps)} / {game.totalLaps}</div>}
        <div>Pos: {game.position} / {game.totalRiders}</div>
        <div>Score: {game.score}</div>
        {game.timeLeft > 0 && <div>Time: {Math.ceil(game.timeLeft)}</div>}
      </div>
      <div className="absolute top-12 left-4 text-cyan-200 text-sm">
        {game.currentLapTime != null && <span>Lap Time: {game.currentLapTime.toFixed(2)}s</span>}
        {game.bestLap && <span className="ml-4">Best: {game.bestLap.toFixed(2)}s</span>}
      </div>
      <div className="absolute bottom-6 left-6 w-32 h-32 rounded-full border-4 border-cyan-400 flex items-center justify-center text-2xl font-black text-cyan-300 bg-black/30">
        {Math.round(game.speed)}
      </div>
      <div className="absolute bottom-6 left-44 w-40">
        <div className="text-xs text-cyan-200 mb-1">NITRO</div>
        <div className="h-3 bg-gray-700 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-500" style={{ width: game.nitro + '%' }} />
        </div>
        <div className="text-xs text-gray-300 mt-1">Gear {game.gear}</div>
      </div>
      <div className="absolute bottom-6 right-6 flex flex-col gap-2 pointer-events-auto md:hidden">
        <button className="w-16 h-16 rounded-full bg-cyan-500/60 text-white text-2xl" onPointerDown={() => setIn('accel', true)} onPointerUp={() => setIn('accel', false)} onPointerLeave={() => setIn('accel', false)}>▲</button>
        <div className="flex gap-2">
          <button className="w-16 h-16 rounded-full bg-gray-500/60 text-white text-2xl" onPointerDown={() => setIn('left', true)} onPointerUp={() => setIn('left', false)} onPointerLeave={() => setIn('left', false)}>◀</button>
          <button className="w-16 h-16 rounded-full bg-red-500/60 text-white text-2xl" onPointerDown={() => setIn('brake', true)} onPointerUp={() => setIn('brake', false)} onPointerLeave={() => setIn('brake', false)}>▼</button>
          <button className="w-16 h-16 rounded-full bg-gray-500/60 text-white text-2xl" onPointerDown={() => setIn('right', true)} onPointerUp={() => setIn('right', false)} onPointerLeave={() => setIn('right', false)}>▶</button>
        </div>
        <div className="flex gap-2">
          <button className="w-16 h-12 rounded-full bg-yellow-500/60 text-white text-xs" onPointerDown={() => setIn('handbrake', true)} onPointerUp={() => setIn('handbrake', false)} onPointerLeave={() => setIn('handbrake', false)}>HB</button>
          <button className="w-16 h-12 rounded-full bg-fuchsia-500/60 text-white text-xs" onPointerDown={() => setIn('nitro', true)} onPointerUp={() => setIn('nitro', false)} onPointerLeave={() => setIn('nitro', false)}>NITRO</button>
        </div>
      </div>
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs text-gray-400 hidden md:block">
        W/S accel/brake · A/D steer · Space handbrake · Shift nitro · P pause
      </div>
    </div>
  )
}