import useStore from '../store'
import { playClick } from '../utils/audio'

export default function PauseMenu() {
  const setGame = useStore(s => s.setGame)
  const setScreen = useStore(s => s.setScreen)
  return (
    <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-20">
      <div className="bg-gray-900 p-8 rounded-2xl text-center">
        <h2 className="text-3xl font-bold text-white mb-6">Paused</h2>
        <div className="flex flex-col gap-3">
          <button onClick={() => { playClick(); setGame({ paused: false }) }} className="px-6 py-3 rounded-xl bg-cyan-500 text-white font-bold">Resume</button>
          <button onClick={() => { playClick(); setGame({ paused: false }); useStore.getState().resetGame(); setScreen('game') }} className="px-6 py-3 rounded-xl bg-gray-700 text-white font-bold">Restart</button>
          <button onClick={() => { playClick(); setGame({ paused: false }); setScreen('menu') }} className="px-6 py-3 rounded-xl bg-red-500 text-white font-bold">Quit</button>
        </div>
      </div>
    </div>
  )
}
