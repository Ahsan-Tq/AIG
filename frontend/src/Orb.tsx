import { useEffect, useRef } from 'react'

// A folded, breathing membrane. This is the agent portrait, independent of memory size.
export function Orb({ busy }: { busy: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const working = useRef(busy)
  useEffect(() => { working.current = busy }, [busy])
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const { sin, cos, PI } = Math
    let seed = 2209
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    const dust = Array.from({length: 1650}, () => {
      const a = random()*2*PI, r = 118 + random()**2*255
      return [r*cos(a), r*sin(a)*.69, random()]
    })
    let x = 0, y = 0, tx = 0, ty = 0, time = 0, last = 0, frame = 0, visible = true
    function look(e: PointerEvent) {
      const box = canvas.getBoundingClientRect()
      tx = (e.clientX-box.left)/box.width - .5
      ty = (e.clientY-box.top)/box.height - .5
    }
    function reset() { tx = ty = 0 }
    function draw(now: number) {
      if (!visible) return
      if (!reduced.matches) frame = requestAnimationFrame(draw)
      if (now && now-last < 32) return
      time += Math.min(65, now-last)*(working.current ? .0015 : .00046)
      last = now
      const t = time
      x += (tx-x)*.065
      y += (ty-y)*.065
      ctx.clearRect(-410,-215,820,430)
      ctx.globalAlpha=1
      ctx.fillStyle='#e8e8e3'
      for (let i=0;i<120;i++) {
        ctx.save()
        ctx.rotate(i*PI/60)
        ctx.globalAlpha = i%10 ? .19 : .56
        ctx.fillRect(-.4,193,.85,i%10 ? 2 : 8)
        ctx.restore()
      }
      ctx.save()
      ctx.translate(x*28,y*24)
      for (const [dx,dy,size] of dust) {
        ctx.globalAlpha = size*.56*Math.max(0,1-Math.abs(dy)/208)
        ctx.fillRect(dx+5*sin(t+dy),dy+6*cos(t+dx),.45+size,.45+size)
      }
      ctx.rotate(-.42+.18*sin(t*.57)+x*.44)
      ctx.globalCompositeOperation = 'lighter'
      // Trace neighboring strands on the same rippled surface. Depth and
      // curvature bring the folds forward without a per-particle blur.
      for (let j=0;j<96;j++) {
        const v = j*PI/48, cv=cos(v), sv=sin(v)
        for (let i=0;i<220;i++) {
          const u = i*PI/110+t*.14, cu=cos(u), su=sin(u)
          const twist = 2*u + t + .55*sin(3*u-t)
          const a = v + twist
          const r = 86+14*sin(3*u+t)+ (45+9*sin(4*u-t))*cos(a) + 8*sv
          const z = 54*sin(a)+35*sin(2*u-t)+12*cv
          const tilt = .61+.23*sin(t*.7)+y*.44
          const depth = (z*cos(tilt)-r*su*sin(tilt))/170
          const light = (.5+.5*sin(3*v+u*2+t))**3
          const size = .84 + light*.78 + depth*.49
          ctx.globalAlpha = Math.min(1, Math.max(.065,.37+depth*.42+light*.39))
          ctx.fillRect(r*cu,r*su*cos(tilt)+z*sin(tilt),size,size)
        }
      }
      ctx.restore()
    }
    function restart() {
      cancelAnimationFrame(frame)
      last = 0
      draw(0)
    }
    const resize = new ResizeObserver(() => {
      const scale = Math.min(2, Math.max(1, canvas.clientHeight/430*devicePixelRatio))
      canvas.width = 820*scale
      canvas.height = 430*scale
      ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2)
      restart()
    })
    resize.observe(canvas)
    const observer = new IntersectionObserver(([e]) => { visible=e.isIntersecting; restart() })
    observer.observe(canvas)
    canvas.addEventListener('pointermove',look)
    canvas.addEventListener('pointerleave',reset)
    reduced.addEventListener('change',restart)
    return () => {
      resize.disconnect()
      observer.disconnect()
      cancelAnimationFrame(frame)
      canvas.removeEventListener('pointermove',look)
      canvas.removeEventListener('pointerleave',reset)
      reduced.removeEventListener('change',restart)
    }
  }, [])
  return <canvas ref={ref} className="orb" aria-hidden="true"/>
}
