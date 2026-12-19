import { useEffect, useRef } from 'react'

// Two corrugated, tilted shells. Each visible latitude is a strand of particles.
export function Orb({ busy }: { busy: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const dpi = Math.min(2, devicePixelRatio)
    canvas.width = 760 * dpi
    canvas.height = 340 * dpi
    ctx.scale(dpi, dpi)
    ctx.translate(380, 170)
    const { sin, cos, PI } = Math
    let seed = 9832
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
    const dust = Array.from({ length: 1100 }, () => {
      const a = rand() * 2 * PI
      const r = 105 + rand() ** 2 * 260
      return [r * cos(a), r * sin(a) * (1 - (r - 105) / 470), rand(), rand()]
    })
    const glow = ctx.createRadialGradient(0, 0, 40, 0, 0, 170)
    glow.addColorStop(0, '#0c3a6820')
    glow.addColorStop(.53, '#1274ca29')
    glow.addColorStop(1, '#0049dc00')
    let frame = 0, last = -100
    const draw = (ms: number) => {
      if (!reduced.matches) frame = requestAnimationFrame(draw)
      if (ms - last < 1000 / 25) return
      last = ms
      const t = ms * (busy ? .00095 : .00027)
      ctx.clearRect(-380, -170, 760, 340)
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = glow
      ctx.fillRect(-180, -170, 360, 340)
      ctx.fillStyle = '#62cfff'
      for (const [x, y, size, phase] of dust) {
        ctx.globalAlpha = (.5 + .4 * sin(t * 4 + phase * 20)) * (1 - Math.abs(x) / 380)
        ctx.fillRect(x + 2 * sin(t + y), y, size * 1.65, size * 1.65)
      }
      for (let shell = 0; shell < 2; shell++) {
        const angle = (shell ? .64 : -.44) + .18 * sin(t)
        const ca = cos(angle), sa = sin(angle)
        for (let j = 1; j < 105; j++) {
          const v = PI * j / 105
          const sv = sin(v), cv = cos(v)
          const count = Math.floor(245 * sv)
          ctx.fillStyle = shell ? (j < 48 ? '#7087ff' : '#575bff') :
            (j < 65 ? '#3edfff' : '#239eff')
          for (let i = 0; i < count; i++) {
            const u = i / count * 2 * PI + t * .28
            const wave = sin(3 * u + t + 5 * cv) * sv
            const radius = 115 + 10 * wave + 6 * sin(5 * v + 2 * u - t) * sv - shell * 7
            const x = radius * sv * cos(u)
            const z = sv * sin(u)
            const y = radius * (.86 * cv + .44 * z) + 13 * wave + 9 * sin(6 * v - t) * sv
            const bright = (.5 + .5 * sin(9 * v + wave + t + shell)) ** 3
            const depth = .54 + .46 * (z * .86 - cv * .44)
            const size = .62 + depth * .62 + bright * .54
            ctx.globalAlpha = (.16 + .45 * depth + .36 * bright) * (shell ? .66 : 1)
            ctx.fillRect(x * ca - y * sa, y * ca + x * sa, size, size)
          }
        }
      }
      ctx.globalAlpha = 1
    }
    draw(0)
    return () => cancelAnimationFrame(frame)
  }, [busy])
  return <canvas ref={ref} className="orb" aria-hidden="true" />
}
