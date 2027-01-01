import { useEffect, useRef } from 'react'

export type Motion = 'Dormant' | 'Active' | 'Generating' | 'Retrieving' | 'Acquiring' | 'Suspended' | 'Curious' | 'Calm'

export function Formation({ motion, visible }: { motion: Motion; visible: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const elapsed = useRef(0)
  useEffect(() => {
    if (!visible) return
    const node = canvas.current!
    const ctx = node.getContext('2d')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const { sin, cos, PI } = Math
    let frame = 0, last = 0, start = elapsed.current
    const frozen = () => reduced.matches || motion === 'Suspended'
    function draw(now: number) {
      if (last && !frozen()) elapsed.current += Math.min(0.05, (now - last) / 1000)
      last = now
      const t = elapsed.current
      const size = node.width
      ctx.clearRect(0, 0, size, size)
      const speed = motion === 'Dormant' ? .08 : motion === 'Curious' ? .48 : motion === 'Calm' ? .12 : .23
      const phase = t * speed
      const pulse = motion === 'Generating' ? .065 * sin(t * 4) : 0
      const burst = motion === 'Acquiring' ? .13 * Math.sin(PI * Math.min(1, (t - start) / 1.4)) : 0
      const radius = size * .36 * (1 + pulse + burst)
      // Interleaved strands wind around a tilted, gently deformed ring.
      for (let strand = 0; strand < 38; strand++) {
        const offset = strand * 2.4
        const tube = .38 + .085 * sin(offset * 3)
        for (let i = 0; i < 146; i++) {
          const a = i * 2 * PI / 146 + phase + offset
          const b = offset + 3 * a + .45 * sin(5 * a - t * .4)
          const wave = motion === 'Retrieving' ? Math.max(0, cos(a * 2 - t * 4)) ** 6 : 0
          const r = .69 + tube * cos(b) + .075 * sin(3 * a + phase) + .07 * wave
          const x = r * cos(a)
          const z = tube * sin(b)
          const y = r * sin(a) * .78 + z * .62 + .08 * sin(2 * a - phase)
          const light = .49 + .29 * cos(b) + .19 * sin(a) + .46 * wave
          ctx.globalAlpha = Math.max(.07, Math.min(1, light))
          const dot = size * (.0033 + .0012 * sin(offset + i * 9) + .001 * wave)
          ctx.fillRect(size / 2 + radius * (x - .16 * y), size / 2 + radius * (y + .16 * x), dot, dot)
        }
      }
      ctx.globalAlpha = 1
      if (!frozen()) frame = requestAnimationFrame(draw)
    }
    function reset() {
      cancelAnimationFrame(frame)
      last = 0
      node.width = node.height = Math.round(Math.max(300, node.clientWidth) * Math.min(2, devicePixelRatio))
      ctx.fillStyle = '#f4f4ef'
      draw(performance.now())
    }
    const observer = new ResizeObserver(reset)
    observer.observe(node)
    reduced.addEventListener('change', reset)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      reduced.removeEventListener('change', reset)
    }
  }, [motion, visible])
  return <canvas ref={canvas} aria-label={motion + ' particle formation'} role="img" />
}
