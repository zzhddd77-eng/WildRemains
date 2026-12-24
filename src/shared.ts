export interface Env {
  hour: number
  time: number
  daylight: number
  rain: number
  fog: number
  cloud: number
  flash: number
  wind: number
  underwater: boolean
  sheltered?: boolean
}
export interface Stack {
  id: string
  n: number
  d?: number
  born?: number
}
export type Bag = (Stack | null)[]
export interface Drop {
  id: string
  x: number
  y: number
  z: number
  stack: Stack
}
export interface Piece {
  id: string
  kind: string
  x: number
  y: number
  z: number
  rot: number
  hp: number
  open?: boolean
  lit?: boolean
  items?: Bag
  plant?: string
  growth?: number
  moist?: number
  fuel?: number
}
export const clamp = (x: number, a = 0, b = 100) => Math.min(b, Math.max(a, x))
export const uid = () => crypto.randomUUID()
