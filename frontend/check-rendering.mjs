// Browser smoke checks on an existing Vite production build. Rebuild to remove
// the two local pages. Neither page creates entries or triggers research.
import { readFileSync, writeFileSync } from 'node:fs'

const file = name => new URL('./dist/' + name, import.meta.url)
const index = readFileSync(file('index.html'), 'utf8')
function page(name, check) {
  writeFileSync(file(name), index.replace('<head>', '<head><script>(' + check.toString() + ')()</script>'))
}

page('no-webgl.html', function disableWebGL() {
  const original = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    if (kind === 'webgl2') return null
    return original.call(this, kind, ...args)
  }
})

page('frame-check.html', function measure() {
  // One renderer pass per frame clears the default framebuffer once.
  const original = WebGL2RenderingContext.prototype.clear
  let times = [], timeout
  const output = document.createElement('output')
  output.style.cssText = 'position:fixed;bottom:0;left:0;background:black;color:white;z-index:20;font-size:11px;pointer-events:none'
  WebGL2RenderingContext.prototype.clear = function (...args) {
    const now = performance.now()
    if (!times.length || now - times.at(-1) > 250) times = []
    times.push(now)
    clearTimeout(timeout)
    timeout = setTimeout(() => {
      if (times.length < 8) return
      const ext = this.getExtension('WEBGL_debug_renderer_info')
      const gpu = ext ? this.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown GPU'
      const intervals = times.slice(1).map((v, i) => v-times[i]).sort((a,b) => a-b)
      output.textContent = [gpu, this.drawingBufferWidth+'×'+this.drawingBufferHeight,
        times.length+' renders', 'median '+intervals[Math.floor(intervals.length/2)].toFixed(1)+'ms',
        'p95 '+intervals[Math.floor(intervals.length*.95)].toFixed(1)+'ms'].join(' | ')
      document.body.append(output)
    }, 250)
    return original.apply(this, args)
  }
})
