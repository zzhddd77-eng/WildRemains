/** Browsers can deny pointer lock on a file URL or immediately after Escape.
 * The fallback keeps movement, interaction and placement playable without it. */
export class Pointer {
  private manual = false
  private pressed = false
  private dragged = false
  private anchorX = 0
  private anchorY = 0
  private pending = 0
  private timeout = 0
  private hint: HTMLButtonElement
  constructor(
    private canvas: HTMLCanvasElement,
    private active: () => boolean,
    private turn: (x: number, y: number) => void,
    private use: (button: number, down: boolean) => void,
    private pause: () => void
  ) {
    canvas.tabIndex = -1
    this.hint = document.createElement('button')
    this.hint.id = 'unlockHint'
    this.hint.textContent = '拖动转向 · 单击使用　|　重试锁定鼠标'
    this.hint.hidden = true
    this.hint.onclick = () => this.lock()
    document.body.append(this.hint)
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === canvas) {
        this.fallback(false)
        this.release()
        return
      }
      if (this.active() && !this.manual) this.pause()
    })
    document.addEventListener('pointerlockerror', () => this.fallback(true))
    canvas.onmousedown = (e) => {
      if (!this.active()) return
      if (document.pointerLockElement === canvas || e.button === 2) {
        this.use(e.button, true)
        return
      }
      if (!this.manual) {
        this.lock()
        return
      }
      if (e.button !== 0) return
      this.pressed = true
      this.dragged = false
      this.anchorX = e.clientX
      this.anchorY = e.clientY
      this.pending = window.setTimeout(() => {
        this.pending = 0
        if (this.pressed && !this.dragged && this.active()) this.use(0, true)
      }, 240)
    }
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.pressed && !this.dragged && this.pending && this.active()) this.use(0, true)
      this.release()
    })
    window.addEventListener('mousemove', (e) => {
      if (!this.active()) return
      if (document.pointerLockElement === this.canvas) {
        if (Math.abs(e.movementX) < 1600 && Math.abs(e.movementY) < 1100) this.turn(e.movementX, e.movementY)
      } else if (this.pressed) {
        const x = e.clientX - this.anchorX,
          y = e.clientY - this.anchorY
        if (Math.abs(x) + Math.abs(y) < 3 && !this.dragged) return
        this.dragged = true
        this.anchorX = e.clientX
        this.anchorY = e.clientY
        this.turn(x * 1.65, y * 1.65)
      }
    })
  }
  private release() {
    this.use(0, false)
    this.pressed = false
    clearTimeout(this.pending)
    this.pending = 0
  }
  private fallback(enabled: boolean) {
    if (enabled && (!this.active() || document.pointerLockElement === this.canvas)) return
    clearTimeout(this.timeout)
    this.manual = enabled
    this.hint.hidden = !enabled
    this.canvas.classList.toggle('manual', enabled)
  }
  lock() {
    if (document.pointerLockElement === this.canvas) return
    this.canvas.focus({ preventScroll: true })
    clearTimeout(this.timeout)
    this.timeout = window.setTimeout(() => this.fallback(true), 600)
    try {
      this.canvas.requestPointerLock()?.catch(() => this.fallback(true))
    } catch {
      this.fallback(true)
    }
  }
  free() {
    this.release()
    this.fallback(false)
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
}
