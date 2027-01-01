import type { Branch } from './Branches'
import type { Vector3 } from 'three'

// keep: the data behind a branch was refreshed. The camera must not move.
export type Visit = { branch?: Branch; restore?: boolean; keep?: boolean }
export type Pose = { position: Vector3; target: Vector3 }
export const duration = 700

export function pathTo(roots: Branch[], id?: number): Branch[] {
  if (id === undefined) return []
  for (const root of roots) {
    if (root.id === id) return [root]
    const rest = pathTo(root.children, id)
    if (rest.length) return [root, ...rest]
  }
  return []
}

export function phase(elapsed: number, reduced = false) {
  const u = reduced ? 1 : Math.max(0, Math.min(1, elapsed / duration))
  return u*u*(3-2*u)
}

// Interpolate the target, orbit angles and distance separately so that even
// a return from the opposite side of the network never crosses the target.
export function poseAt(from: Pose, to: Pose, t: number): Pose {
  if (t <= 0) return from
  if (t >= 1) return to
  const a = from.position.clone().sub(from.target)
  const b = to.position.clone().sub(to.target)
  const azimuth = Math.atan2(a.x, a.z)
  const delta = Math.atan2(b.x, b.z) - azimuth
  const theta = azimuth + t * Math.atan2(Math.sin(delta), Math.cos(delta))
  const polar = (v: Vector3) => Math.atan2(Math.hypot(v.x,v.z),v.y)
  const radius = a.length() + t*(b.length()-a.length())
  const target = from.target.clone().lerp(to.target,t)
  const position = a.setFromSphericalCoords(radius, polar(a)+t*(polar(b)-polar(a)), theta).add(target)
  return { position, target }
}

export class CameraTrail {
  private poses = new Map<number, Pose>()

  visit(current: Branch | undefined, next: Visit, pose: Pose, defaultPose: Pose) {
    const key = next.branch?.id ?? 0
    if (next.restore) return this.poses.get(key) ?? defaultPose
    if (!next.branch) this.poses.clear()
    else if (current !== next.branch) this.poses.set(current?.id ?? 0, pose)
    return defaultPose
  }
}
