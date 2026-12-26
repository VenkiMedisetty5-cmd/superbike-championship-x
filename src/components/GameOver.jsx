import useStore from '../store'
import { playClick } from '../utils/audio'

export default function GameOver({ onMenu, onRetry }) {
  const result = useStore(s => s.game.lastResult)
  const coins = useStore(s => s.coins)
  return (
    <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-30">
      <div className="bg-gray-900 p-8 rounded-2xl text-center min-w-[320px]">
        <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-fuchsia-500 mb-4">
          {result?.win ? 'FINISH!' : 'GAME OVER'}
        </h2>
        <div className="text-white space-y-2 mb-6">
          <div>Score: <span className="text-cyan-300 font-bold">{result?.score ?? 0}</span></div>
          <div>Distance: <span className="text-cyan-300 font-bold">{result?.distance ?? 0} m</span></div>
          <div>Coins: <span className="text-yellow-300 font-bold">{result?.coins ?? 0}</span></div>
        </div>
        <div className="text-gray-400 text-sm mb-4">Total coins: {coins}</div>
        <div className="flex gap-3 justify-center">
          <button onClick={() => { playClick(); onRetry() }} className="px-6 py-3 rounded-xl bg-cyan-500 text-white font-bold">Retry</button>
          <button onClick={() => { playClick(); onMenu() }} className="px-6 py-3 rounded-xl bg-gray-700 text-white font-bold">Menu</button>
        </div>
      </div>
    </div>
  )
}
