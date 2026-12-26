import { useRef, useState, useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Sky, Stars, ContactShadows } from '@react-three/drei'
import useStore, { BIKES, TRACK_LIST } from '../store'
import { TRACKS, trackLength, nearestOnTrack, pointAtProgress } from './tracks'
import { playCoin, playCrash, playNitro, updateEngine, startEngine, stopEngine } from '../utils/audio'

const MAX_AI = 8
const MAX_OBS = 12
const WHEEL_R = 0.32

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)) }
function lerp(a, b, t) { return a + (b - a) * t }

export default function Game({ mode, env, car, color, upgrades, track, onEnd }) {
  const store = useStore()
  const trackId = track || store.selectedTrack || 'gp'
  const trackData = useMemo(() => TRACKS.find(t => t.id === trackId) || TRACKS[0], [trackId])
  const wp = trackData.waypoints
  const trackLen = useMemo(() => trackLength(wp), [wp])
  const halfW = trackData.width / 2
  const envData = trackData.env
  const { camera, scene } = useThree()

  const quality = store.quality || 'high'

  // input
  const input = useRef({ accel: false, brake: false, left: false, right: false, handbrake: false, nitro: false })
  const bikeColor = color || car.color
  const rimColor = store.rimColor || '#222'

  // player physics
  const pos = useRef(new THREE.Vector3(wp[0].x, 0.5, wp[0].z))
  const yaw = useRef(0)
  const speed = useRef(0)
  const lean = useRef(0)
  const nitro = useRef(100)
  const nitroActive = useRef(false)
  const wheelRot = useRef(0)
  const distance = useRef(0)
  const score = useRef(0)
  const coinsRun = useRef(0)
  const collisions = useRef(0)
  const crashedCd = useRef(0)
  const shake = useRef(0)
  const hudAccum = useRef(0)
  const camTarget = useRef(new THREE.Vector3())
  const camLook = useRef(new THREE.Vector3())
  const ended = useRef(false)
  const lap = useRef(0)
  const lapProgress = useRef(0) // cumulative meters along track
  const prevProg = useRef(0)
  const lapStartTime = useRef(0)
  const bestLap = useRef(Infinity)
  const currentLapTime = useRef(0)
  const raceTime = useRef(0)
  const timeLeft = useRef(mode === 'timeattack' ? (store.laps || 3) * 90 : (mode === 'championship' ? 0 : 0))
  const totalLaps = mode === 'practice' ? 0 : (store.laps || 3)
  const aiFinishedCount = useRef(0)

  // entities
  const aiCount = mode === 'practice' ? 0 : (mode === 'timeattack' ? 0 : (store.opponents || 5))
  const aiRefs = useRef([])
  const aiWheelRefs = useRef([])
  const aiState = useRef([])
  const playerBikeRef = useRef()
  const playerWheelRefs = useRef([])
  const smokeRefs = useRef([])
  const smokeState = useRef(Array.from({ length: 8 }, () => ({ age: 999, x: 0, y: 0, z: 0 })))
  const smokeTimer = useRef(0)
  const obsRefs = useRef([])
  const obsState = useRef([])

  // stats
  const carStats = car.stats
  const maxSpeedBase = carStats.maxSpeed + 0 // upgrades removed
  const accelBase = carStats.accel * 8
  const brakeBase = carStats.brake * 18
  const handlingBase = carStats.handling
  const gripBase = carStats.grip

  // track obstacles positions (a few cones)
  const obsPositions = useMemo(() => {
    const arr = []
    const n = 6
    for (let i = 0; i < n; i++) {
      const prog = (i + 1) * (trackLen / (n + 1))
      const pt = pointAtProgress(wp, prog)
      const side = (i % 2 === 0 ? 1 : -1)
      arr.push({ x: pt.x + side * (halfW - 2), z: pt.z, progress: prog })
    }
    return arr
  }, [wp, trackLen, halfW])

  // AI init
  useEffect(() => {
    // scene env
    scene.background = new THREE.Color(envData.sky)
    scene.fog = new THREE.Fog(envData.fog, 40, 220)

    // init player at start
    const startPt = pointAtProgress(wp, 0)
    pos.current.set(startPt.x, 0.5, startPt.z)
    yaw.current = startPt.yaw
    speed.current = 0
    lap.current = 0
    lapProgress.current = 0
    prevProg.current = 0
    currentLapTime.current = 0
    lapStartTime.current = 0
    raceTime.current = 0
    ended.current = false
    collisions.current = 0

    // init AI
    const states = []
    for (let i = 0; i < aiCount; i++) {
      // pick a bike (random-ish by index)
      const bike = BIKES[(i + 1) % BIKES.length]
      const offset = (i % 2 === 0 ? 1 : -1) * (2 + (i % 3))
      const startProgress = - (i + 1) * 4 // stagger start behind player
      const prog = ((startProgress % trackLen) + trackLen) % trackLen
      const pt = pointAtProgress(wp, prog)
      states.push({
        id: i,
        bike,
        progress: prog,
        speed: 0,
        lap: startProgress < 0 ? -1 : 0,
        finished: false,
        finishTime: 0,
        lateral: offset,
        lean: 0,
        wheelRot: 0,
        color: bike.color,
      })
    }
    aiState.current = states
    // reset refs arrays
    aiRefs.current = []
    aiWheelRefs.current = []

    // obstacles
    obsState.current = obsPositions.map((p, i) => ({ ...p, active: true, idx: i }))
    obsState.current.forEach((o, i) => {
      if (obsRefs.current[i]) {
        obsRefs.current[i].position.set(o.x, 0.6, o.z)
        obsRefs.current[i].visible = true
      }
    })

    startEngine()
    return () => { stopEngine() }
  }, [])

  // input
  useEffect(() => {
    const down = (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') input.current.accel = true
      if (e.code === 'KeyS' || e.code === 'ArrowDown') input.current.brake = true
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.current.left = true
      if (e.code === 'KeyD' || e.code === 'ArrowRight') input.current.right = true
      if (e.code === 'Space') { input.current.handbrake = true; e.preventDefault() }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.current.nitro = true
      if (e.code === 'KeyP') {
        const g = useStore.getState().game
        useStore.getState().setGame({ paused: !g.paused })
      }
    }
    const up = (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') input.current.accel = false
      if (e.code === 'KeyS' || e.code === 'ArrowDown') input.current.brake = false
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.current.left = false
      if (e.code === 'KeyD' || e.code === 'ArrowRight') input.current.right = false
      if (e.code === 'Space') input.current.handbrake = false
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.current.nitro = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  useEffect(() => { window.__neonInput = input.current }, [])

  const endRun = (win, reason) => {
    if (ended.current) return
    ended.current = true
    stopEngine()
    const finalScore = Math.floor(score.current + distance.current * 0.5 + coinsRun.current * 25 + (win ? 500 : 0))
    store.addCoins(coinsRun.current + Math.floor(score.current / 200))
    const lapTime = bestLap.current === Infinity ? null : bestLap.current
    store.addHighScore({ name: car.name + ' - ' + trackData.name, score: finalScore, distance: Math.floor(distance.current), mode, lapTime, win })
    // championship points
    if (mode === 'championship') {
      // award points by finish position
      const ptsTable = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]
      const posRank = computePosition()
      const pts = ptsTable[Math.min(ptsTable.length - 1, posRank - 1)] || 1
      store.addChampPoints(pts)
    }
    store.setGame({ lastResult: { score: finalScore, distance: Math.floor(distance.current), coins: coinsRun.current, win, position: computePosition(), lapTime } })
    onEnd({ score: finalScore, distance: Math.floor(distance.current), coins: coinsRun.current, win })
  }

  function computePosition() {
    // build progress list
    const entries = [{ progress: lap.current * trackLen + lapProgress.current, isPlayer: true }]
    for (const a of aiState.current) {
      const aiLap = a.lap < 0 ? 0 : a.lap
      entries.push({ progress: aiLap * trackLen + a.progress, isPlayer: false })
    }
    entries.sort((x, y) => y.progress - x.progress)
    const idx = entries.findIndex(e => e.isPlayer)
    return idx + 1
  }

  // curvature helper for AI speed
  function curvatureAt(prog) {
    const p1 = pointAtProgress(wp, prog)
    const p2 = pointAtProgress(wp, prog + 15)
    let dy = p2.yaw - p1.yaw
    while (dy > Math.PI) dy -= Math.PI * 2
    while (dy < -Math.PI) dy += Math.PI * 2
    return Math.abs(dy) / 15
  }

  useFrame((state, delta) => {
    const paused = useStore.getState().game.paused
    if (paused || ended.current) return
    const dt = Math.min(delta, 0.05)

    // timers
    raceTime.current += dt
    currentLapTime.current += dt
    if (mode === 'timeattack') {
      timeLeft.current -= dt
      if (timeLeft.current <= 0) { timeLeft.current = 0; endRun(false); return }
    }

    // nitro active
    nitroActive.current = input.current.nitro && nitro.current > 0

    // physics
    let sp = speed.current
    const accel = accelBase * (nitroActive.current ? 1.5 : 1)
    if (input.current.accel) sp += accel * dt
    if (input.current.brake) sp -= brakeBase * dt
    if (!input.current.accel && !input.current.brake) sp *= (1 - 2.0 * dt)
    if (input.current.handbrake) sp *= (1 - 4.0 * dt)
    const ms = maxSpeedBase + (nitroActive.current ? 35 : 0)
    sp = clamp(sp, -20, ms)
    // grip: reduce max speed off-track handled later
    speed.current = sp

    if (nitroActive.current) {
      nitro.current = Math.max(0, nitro.current - 22 * dt)
      if (nitro.current <= 0) { nitroActive.current = false; input.current.nitro = false }
    } else {
      nitro.current = Math.min(100, nitro.current + 5 * dt)
    }

    // steering
    const steer = (input.current.right ? 1 : 0) - (input.current.left ? 1 : 0)
    const speedRatio = Math.abs(sp) / Math.max(1, ms)
    const steerRate = (0.6 + handlingBase * 0.12) * (0.4 + 0.6 * speedRatio)
    const yawRate = steer * steerRate * (input.current.handbrake ? 2.0 : 1)
    // grip affects steering
    const gripFactor = gripBase / 10
    yaw.current += yawRate * dt * gripFactor

    // position update
    pos.current.x += Math.sin(yaw.current) * sp * dt
    pos.current.z += Math.cos(yaw.current) * sp * dt

    // track constraint
    const near = nearestOnTrack(wp, pos.current)
    if (near.dist > halfW) {
      // push inside
      const dx = pos.current.x - near.point.x
      const dz = pos.current.z - near.point.z
      const d = Math.hypot(dx, dz) || 1
      const excess = near.dist - (halfW - 0.6)
      pos.current.x -= (dx / d) * excess
      pos.current.z -= (dz / d) * excess
      speed.current *= (1 - 3 * dt) // off-track friction
      sp = speed.current
    }

    // lean
    const leanTarget = steer * clamp(speedRatio, 0, 1) * (0.45 + handlingBase * 0.04)
    lean.current = lerp(lean.current, leanTarget, 0.12)

    // wheel spin
    wheelRot.current += (sp / WHEEL_R) * dt

    // exhaust smoke spawn/update
    smokeTimer.current += dt
    const smokeArr = smokeState.current
    for (const p of smokeArr) { if (p.age < 2) p.age += dt }
    if (Math.abs(sp) > 8 && smokeTimer.current > 0.12) {
      smokeTimer.current = 0
      const free = smokeArr.find(p => p.age >= 2)
      if (free) {
        const lx = 0.32, lz = -0.9
        free.x = pos.current.x + lx * Math.cos(yaw.current) + lz * Math.sin(yaw.current)
        free.y = 0.35
        free.z = pos.current.z - lx * Math.sin(yaw.current) + lz * Math.cos(yaw.current)
        free.age = 0
      }
    }
    for (let i = 0; i < smokeArr.length; i++) {
      const p = smokeArr[i]
      const m = smokeRefs.current[i]
      if (!m) continue
      if (p.age >= 2) { m.visible = false; continue }
      m.visible = true
      p.y += 0.6 * dt
      p.x += (Math.random() - 0.5) * 0.4 * dt
      p.z += (Math.random() - 0.5) * 0.4 * dt
      m.position.set(p.x, p.y, p.z)
      const s = 0.18 + p.age * 0.25
      m.scale.set(s, s, s)
      if (m.material) m.material.opacity = Math.max(0, 0.45 - p.age * 0.22)
    }

    // distance & score
    if (sp > 0) {
      distance.current += sp * dt
      score.current += sp * dt * 0.1
    }

    // crashed cooldown
    if (crashedCd.current > 0) crashedCd.current -= dt

    // obstacles collision
    if (crashedCd.current <= 0) {
      for (let i = 0; i < obsState.current.length; i++) {
        const o = obsState.current[i]
        if (!o.active) continue
        const dx = pos.current.x - o.x
        const dz = pos.current.z - o.z
        if (dx * dx + dz * dz < 2.2 * 2.2) {
          crashedCd.current = 0.7
          speed.current *= -0.15
          collisions.current++
          playCrash()
          shake.current = 0.5
          o.active = false
          if (obsRefs.current[i]) obsRefs.current[i].visible = false
          if (mode !== 'practice' && collisions.current >= 4) { endRun(false); return }
          break
        }
      }
    }

    // AI collision with player (soft)
    for (let i = 0; i < aiState.current.length; i++) {
      const a = aiState.current[i]
      if (a.finished) continue
      const apt = pointAtProgress(wp, a.progress)
      const ax = apt.x + Math.sin(apt.yaw) * a.lateral * 0 // lateral perpendicular
      // lateral offset perpendicular to track direction
      const perpX = Math.cos(apt.yaw)
      const perpZ = -Math.sin(apt.yaw)
      const aPosX = apt.x + perpX * a.lateral
      const aPosZ = apt.z + perpZ * a.lateral
      const dx = pos.current.x - aPosX
      const dz = pos.current.z - aPosZ
      if (dx * dx + dz * dz < 2.6 * 2.6) {
        // separate
        speed.current *= 0.85
        a.speed *= 0.85
        shake.current = 0.2
      }
    }

    // lap tracking for player
    const near2 = nearestOnTrack(wp, pos.current)
    // cumulative progress to nearest point
    let prog = 0
    for (let i = 0; i < near2.idx; i++) {
      const a = wp[i], b = wp[(i+1)%wp.length]
      prog += Math.hypot(b.x-a.x, b.z-a.z)
    }
    const segA = wp[near2.idx], segB = wp[(near2.idx+1)%wp.length]
    const segLen = Math.hypot(segB.x-segA.x, segB.z-segA.z) || 1
    prog += segLen * near2.t
    // wrap detection
    if (speed.current > 2 && prog < prevProg.current - trackLen * 0.5) {
      // crossed start line forward
      lap.current += 1
      const lapTime = currentLapTime.current
      if (lapTime < bestLap.current) bestLap.current = lapTime
      currentLapTime.current = 0
      if (totalLaps > 0 && lap.current >= totalLaps) {
        endRun(true); return
      }
    }
    if (speed.current < -2 && prog > prevProg.current + trackLen * 0.5) {
      // backward crossing, don't count
    }
    prevProg.current = prog
    lapProgress.current = prog

    // AI update
    for (const a of aiState.current) {
      if (a.finished) continue
      const curv = curvatureAt(a.progress)
      const targetSpeed = a.bike.stats.maxSpeed * (0.55 + 0.45 * (1 - Math.min(1, curv * 2.5)))
      a.speed = lerp(a.speed, targetSpeed, 0.05)
      // slight random variation
      a.speed *= 1.0
      a.progress += a.speed * 0.28 * dt // scale to m/s-ish
      if (a.progress >= trackLen) {
        a.progress -= trackLen
        a.lap += 1
        if (a.lap >= (a.lap < 0 ? 0 : totalLaps) && totalLaps > 0) {
          // finished
          if (a.lap >= totalLaps) {
            a.finished = true
            a.finishTime = raceTime.current
            aiFinishedCount.current++
          }
        }
      }
      // lean
      const p1 = pointAtProgress(wp, a.progress)
      const p2 = pointAtProgress(wp, a.progress + 5)
      let dy = p2.yaw - p1.yaw
      while (dy > Math.PI) dy -= Math.PI * 2
      while (dy < -Math.PI) dy += Math.PI * 2
      const leanT = clamp(dy * 2, -0.5, 0.5)
      a.lean = lerp(a.lean, leanT, 0.1)
      a.wheelRot += (a.speed * 0.28 / WHEEL_R) * dt
    }

    // update positions of meshes
    if (playerBikeRef.current) {
      playerBikeRef.current.position.set(pos.current.x, 0.5, pos.current.z)
      playerBikeRef.current.rotation.y = yaw.current
      playerBikeRef.current.rotation.z = lean.current
    }
    if (playerWheelRefs.current[0]) playerWheelRefs.current[0].rotation.x = wheelRot.current
    if (playerWheelRefs.current[1]) playerWheelRefs.current[1].rotation.x = wheelRot.current

    for (let i = 0; i < aiState.current.length; i++) {
      const a = aiState.current[i]
      const g = aiRefs.current[i]
      if (!g || a.finished) {
        if (g && a.finished) g.visible = false
        continue
      }
      const pt = pointAtProgress(wp, a.progress)
      const perpX = Math.cos(pt.yaw)
      const perpZ = -Math.sin(pt.yaw)
      g.position.set(pt.x + perpX * a.lateral, 0.5, pt.z + perpZ * a.lateral)
      g.rotation.y = pt.yaw
      g.rotation.z = a.lean
      const wheels = aiWheelRefs.current[i]
      if (wheels && wheels[0]) wheels[0].rotation.x = a.wheelRot
      if (wheels && wheels[1]) wheels[1].rotation.x = a.wheelRot
    }

    // camera follow (reuse vectors to avoid GC)
    const camDist = 9
    const camHeight = 4.5
    const shakeOff = shake.current > 0 ? (Math.random() - 0.5) * 0.3 : 0
    const ct = camTarget.current
    ct.set(
      pos.current.x - Math.sin(yaw.current) * camDist,
      camHeight + shakeOff,
      pos.current.z - Math.cos(yaw.current) * camDist
    )
    camera.position.lerp(ct, 0.12)
    const cl = camLook.current
    cl.set(pos.current.x, 1.2, pos.current.z)
    camera.lookAt(cl)
    if (shake.current > 0) shake.current -= dt

    // engine audio
    updateEngine(Math.abs(sp), ms)

    // HUD update
    hudAccum.current += dt
    if (hudAccum.current > 0.1) {
      hudAccum.current = 0
      const g = useStore.getState().game
      useStore.getState().setGame({
        speed: Math.abs(sp),
        distance: distance.current,
        score: Math.floor(score.current),
        nitro: nitro.current,
        gear: clamp(Math.floor(Math.abs(sp) / 45) + 1, 1, 6),
        timeLeft: timeLeft.current,
        lap: lap.current,
        totalLaps: totalLaps,
        position: computePosition(),
        totalRiders: aiCount + 1,
        coinsThisRun: coinsRun.current,
        currentLapTime: currentLapTime.current,
        bestLap: bestLap.current === Infinity ? null : bestLap.current,
      })
    }
  })

  // ---- render helpers ----
  const roadColor = envData.road
  const accent = envData.accent

  // build road segments
  const segments = []
  for (let i = 0; i < wp.length; i++) {
    const a = wp[i], b = wp[(i+1)%wp.length]
    const dx = b.x - a.x, dz = b.z - a.z
    const len = Math.hypot(dx, dz)
    const yaw = Math.atan2(dx, dz)
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2
    segments.push({ key: i, mx, mz, len, yaw })
  }

  // dressing: barriers along track edges (low walls) using segments
  // trees/grandstands near start
  const startPt = wp[0]

  const shadowProps = quality === 'low' ? {} : { castShadow: true, receiveShadow: true }
  const shadowSize = quality === 'high' ? 2048 : (quality === 'medium' ? 1024 : 512)

  function BikeMesh({ bikeColor, rimColor, number, isPlayer }) {
    return (
      <group>
        {/* chassis lower */}
        <mesh position={[0, 0.32, 0]} castShadow>
          <boxGeometry args={[0.5, 0.22, 1.85]} />
          <meshStandardMaterial color={bikeColor} metalness={0.55} roughness={0.35} clearcoat={0.7} clearcoatRoughness={0.2} />
        </mesh>
        {/* engine block */}
        <mesh position={[0, 0.28, 0.1]} castShadow>
          <boxGeometry args={[0.42, 0.26, 0.7]} />
          <meshStandardMaterial color="#1a1a1a" metalness={0.8} roughness={0.4} />
        </mesh>
        {/* tank */}
        <mesh position={[0, 0.58, 0.05]} castShadow>
          <boxGeometry args={[0.4, 0.22, 0.95]} />
          <meshStandardMaterial color={bikeColor} metalness={0.6} roughness={0.3} clearcoat={0.7} clearcoatRoughness={0.2} />
        </mesh>
        {/* seat */}
        <mesh position={[0, 0.68, -0.5]} castShadow>
          <boxGeometry args={[0.36, 0.12, 0.6]} />
          <meshStandardMaterial color="#0a0a0a" roughness={0.9} />
        </mesh>
        {/* tail */}
        <mesh position={[0, 0.55, -0.85]} castShadow>
          <boxGeometry args={[0.3, 0.18, 0.35]} />
          <meshStandardMaterial color={bikeColor} metalness={0.5} roughness={0.35} clearcoat={0.7} clearcoatRoughness={0.2} />
        </mesh>
        {/* front wheel + tire */}
        <group position={[0, 0.32, 0.85]}>
          <mesh rotation={[0, 0, Math.PI/2]} castShadow ref={el => { if (isPlayer && el) playerWheelRefs.current[0] = el }}>
            <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.2, 20]} />
            <meshStandardMaterial color={rimColor} metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI/2]}>
            <torusGeometry args={[WHEEL_R, 0.06, 10, 24]} />
            <meshStandardMaterial color="#0a0a0a" roughness={0.95} />
          </mesh>
        </group>
        {/* rear wheel + tire */}
        <group position={[0, 0.32, -0.75]}>
          <mesh rotation={[0, 0, Math.PI/2]} castShadow ref={el => { if (isPlayer && el) playerWheelRefs.current[1] = el }}>
            <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.24, 20]} />
            <meshStandardMaterial color={rimColor} metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI/2]}>
            <torusGeometry args={[WHEEL_R, 0.06, 10, 24]} />
            <meshStandardMaterial color="#0a0a0a" roughness={0.95} />
          </mesh>
        </group>
        {/* forks */}
        <mesh position={[-0.12, 0.55, 0.55]} rotation={[0.35, 0, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.7, 8]} />
          <meshStandardMaterial color="#888" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0.12, 0.55, 0.55]} rotation={[0.35, 0, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.7, 8]} />
          <meshStandardMaterial color="#888" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* handlebars */}
        <mesh position={[0, 0.82, 0.55]} castShadow>
          <boxGeometry args={[0.85, 0.05, 0.05]} />
          <meshStandardMaterial color="#222" metalness={0.85} roughness={0.2} />
        </mesh>
        {/* exhaust */}
        <mesh position={[0.3, 0.28, -0.95]} rotation={[0.2, 0, 0.1]} castShadow>
          <cylinderGeometry args={[0.05, 0.07, 0.75, 10]} />
          <meshStandardMaterial color="#666" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* number plate */}
        <mesh position={[0, 0.92, 0.6]}>
          <planeGeometry args={[0.32, 0.18]} />
          <meshBasicMaterial color="#fff" />
        </mesh>
        {/* headlight */}
        <mesh position={[0, 0.48, 1.0]}>
          <sphereGeometry args={[0.07, 12, 12]} />
          <meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={1.2} />
        </mesh>
      </group>
    )
  }

  return (
    <>
      {/* sky */}
      {!envData.night && (
        <Sky sunPosition={[40, 60, 20]} turbidity={8} rayleigh={2} mieCoefficient={0.005} mieDirectionalG={0.8} />
      )}
      {envData.night && <Stars radius={200} depth={60} count={4000} factor={4} fade speed={0.5} />}
      {/* ground plane */}
      <mesh rotation={[-Math.PI/2, 0, 0]} position={[0, -0.25, 0]} receiveShadow>
        <planeGeometry args={[600, 600]} />
        <meshStandardMaterial color={envData.night ? '#0a0a18' : (envData.sky === '#ff9966' ? '#c9a46a' : '#3a6b3a')} roughness={0.95} />
      </mesh>
      {/* road */}
      {segments.map(s => (
        <group key={s.key} position={[s.mx, 0, s.mz]} rotation={[0, s.yaw, 0]}>
          <mesh position={[0, -0.1, 0]} receiveShadow>
            <boxGeometry args={[trackData.width, 0.2, s.len + 0.1]} />
            <meshStandardMaterial color={roadColor} roughness={0.92} metalness={0.05} />
          </mesh>
          {/* center dashed line */}
          <mesh position={[0, 0.025, 0]}>
            <boxGeometry args={[0.12, 0.02, s.len + 0.1]} />
            <meshBasicMaterial color="#ffffff" opacity={0.7} transparent />
          </mesh>
          {/* side lane lines */}
          <mesh position={[trackData.width/2 - 1.2, 0.025, 0]}>
            <boxGeometry args={[0.08, 0.02, s.len + 0.1]} />
            <meshBasicMaterial color="#ffffff" opacity={0.5} transparent />
          </mesh>
          <mesh position={[-trackData.width/2 + 1.2, 0.025, 0]}>
            <boxGeometry args={[0.08, 0.02, s.len + 0.1]} />
            <meshBasicMaterial color="#ffffff" opacity={0.5} transparent />
          </mesh>
          {/* curbs */}
          <mesh position={[trackData.width/2 + 0.1, 0.05, 0]}>
            <boxGeometry args={[0.3, 0.12, s.len + 0.1]} />
            <meshStandardMaterial color="#e33" roughness={0.7} />
          </mesh>
          <mesh position={[-trackData.width/2 - 0.1, 0.05, 0]}>
            <boxGeometry args={[0.3, 0.12, s.len + 0.1]} />
            <meshStandardMaterial color="#fff" roughness={0.7} />
          </mesh>
        </group>
      ))}

      {/* start/finish line */}
      <mesh position={[wp[0].x, 0.03, wp[0].z]} rotation={[0, Math.atan2(wp[1].x-wp[0].x, wp[1].z-wp[0].z), 0]}>
        <boxGeometry args={[trackData.width, 0.02, 1.2]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>

      {/* obstacles */}
      {Array.from({ length: MAX_OBS }).map((_, i) => (
        <mesh key={'obs' + i} ref={el => { if (el) obsRefs.current[i] = el }} visible={false}>
          <coneGeometry args={[0.5, 1.2, 8]} />
          <meshStandardMaterial color="#ffaa00" emissive="#aa5500" emissiveIntensity={0.3} />
        </mesh>
      ))}

      {/* contact shadows */}
      {!envData.night && <ContactShadows position={[0, 0, 0]} opacity={0.45} scale={200} blur={2.5} far={12} />}
      {/* player bike */}
      <group ref={el => { if (el) playerBikeRef.current = el }}>
        <BikeMesh bikeColor={bikeColor} rimColor={rimColor} number={store.numberPlate} isPlayer={true} />
      </group>

      {/* exhaust smoke */}
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={'smoke' + i} ref={el => { if (el) smokeRefs.current[i] = el }} visible={false}>
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial color="#bbbbbb" transparent opacity={0.4} depthWrite={false} />
        </mesh>
      ))}

      {/* AI bikes */}
      {Array.from({ length: aiCount }).map((_, i) => (
        <group key={'ai' + i} ref={el => { if (el) aiRefs.current[i] = el }}>
          <BikeMesh bikeColor={(aiState.current[i]?.color) || '#888'} rimColor="#222" number={i+2} isPlayer={false} />
        </group>
      ))}

      {/* environment dressing: barriers */}
      {segments.map((s, i) => (
        <group key={'bar' + i} position={[s.mx, 0, s.mz]} rotation={[0, s.yaw, 0]}>
          <mesh position={[trackData.width/2 + 1.2, 0.5, 0]} receiveShadow castShadow>
            <boxGeometry args={[0.4, 1, s.len + 0.1]} />
            <meshStandardMaterial color="#7a7a85" metalness={0.2} roughness={0.8} />
          </mesh>
          <mesh position={[-trackData.width/2 - 1.2, 0.5, 0]} receiveShadow castShadow>
            <boxGeometry args={[0.4, 1, s.len + 0.1]} />
            <meshStandardMaterial color="#7a7a85" metalness={0.2} roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* start area grandstands */}
      <mesh position={[startPt.x + trackData.width + 4, 2, startPt.z + 8]} receiveShadow castShadow>
        <boxGeometry args={[8, 4, 24]} />
        <meshStandardMaterial color="#3a3f55" metalness={0.1} roughness={0.9} />
      </mesh>
      <mesh position={[startPt.x - trackData.width - 10, 2, startPt.z + 8]} receiveShadow castShadow>
        <boxGeometry args={[8, 4, 24]} />
        <meshStandardMaterial color="#3a3f55" metalness={0.1} roughness={0.9} />
      </mesh>
      {/* sun */}
      {!envData.night && envData.sun > 0 && (
        <mesh position={[40, 60, 20]}>
          <sphereGeometry args={[3, 16, 16]} />
          <meshBasicMaterial color="#fff7d6" />
        </mesh>
      )}

      {/* light poles */}
      {segments.filter((_, i) => i % 2 === 0).map((s, i) => (
        <group key={'pole' + i} position={[s.mx + (i % 2 === 0 ? trackData.width/2 + 1.6 : -trackData.width/2 - 1.6), 0, s.mz]}>
          <mesh position={[0, 2.5, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.12, 5, 8]} />
            <meshStandardMaterial color="#555" metalness={0.6} roughness={0.4} />
          </mesh>
          {envData.night && (
            <mesh position={[0, 5.2, 0]}>
              <sphereGeometry args={[0.25, 12, 12]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2} />
            </mesh>
          )}
        </group>
      ))}
      {/* tire walls at corners */}
      {segments.filter((_, i) => i % 4 === 0).map((s, i) => (
        <group key={'tire' + i} position={[s.mx + (i % 2 === 0 ? trackData.width/2 + 0.6 : -trackData.width/2 - 0.6), 0.35, s.mz]}>
          <mesh castShadow>
            <torusGeometry args={[0.45, 0.18, 8, 16]} />
            <meshStandardMaterial color="#1a1a1a" roughness={0.9} />
          </mesh>
          <mesh position={[0.9, 0, 0]} castShadow>
            <torusGeometry args={[0.45, 0.18, 8, 16]} />
            <meshStandardMaterial color="#1a1a1a" roughness={0.9} />
          </mesh>
        </group>
      ))}
      {/* trees scattered */}
      {segments.filter((_, i) => i % 3 === 0).map((s, i) => (
        <group key={'tree' + i} position={[s.mx + (i % 2 === 0 ? trackData.width + 4 : -trackData.width - 4), 0, s.mz]}>
          <mesh position={[0, 1.5, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.22, 3, 8]} />
            <meshStandardMaterial color="#4a2e14" roughness={0.9} />
          </mesh>
          <mesh position={[0, 3.6, 0]} castShadow>
            <coneGeometry args={[1.8, 3.2, 10]} />
            <meshStandardMaterial color="#234d1f" roughness={0.8} />
          </mesh>
          <mesh position={[0, 4.6, 0]} castShadow>
            <coneGeometry args={[1.2, 2.2, 10]} />
            <meshStandardMaterial color="#2e6b2a" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* lights */}
      <ambientLight intensity={envData.ambient} />
      <hemisphereLight intensity={0.35} color="#ffffff" groundColor={envData.road} />
      {envData.sun > 0 && (
        <directionalLight position={[40, 60, 20]} intensity={envData.sun} castShadow shadow-mapSize={[shadowSize, shadowSize]} shadow-camera-left={-120} shadow-camera-right={120} shadow-camera-top={120} shadow-camera-bottom={-120} shadow-bias={-0.0005} />
      )}
      {envData.night && (
        <>
          {segments.filter((_, i) => i % 2 === 0).map((s, i) => (
            <pointLight key={'pl' + i} position={[s.mx, 6, s.mz]} color={accent} intensity={2} distance={45} />
          ))}
        </>
      )}
      <pointLight position={[startPt.x, 6, startPt.z]} color={accent} intensity={0.8} distance={60} />
    </>
  )
}