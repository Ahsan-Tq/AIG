import { Vector3 } from 'three'
import type { Branch } from './Branches'
import type { GraphData } from './graphLayout'

type Zone = { branch: Branch; center: Vector3; radius: number; depth: number }
type Site = { center: Vector3; zone: Zone; population: number }

// Low-discrepancy spiral packing within nested spheres. The eight fixed
// anchor positions encode organization only. Every site comes from an ID.
export function constellation(roots: Branch[], data: GraphData, aspect: number) {
  const zones: Zone[] = []
  const sites = new Map<number, Site[]>()
  const anchors = [
    [-1.54,.2,.48], [1.13,1.5,-.36], [-4.3,1.52,-1.2], [3.88,1.29,-.86],
    [1.73,-1.22,.55], [-4.1,-1.32,-.62], [-.8,-2.03,-1.27], [4.37,-.86,-1.44],
  ]
  function place(branch: Branch, center: Vector3, radius: number, depth: number, population: number) {
    const zone = { branch, center, radius, depth }
    zones.push(zone)
    const count = branch.children.length + branch.direct.length
    function offset(i: number) {
      const a = i * 2.39996 + branch.id * 1.618
      const length = radius * (count === 1 ? .1 : .66 * Math.sqrt((i + .8) / count))
      return center.clone().add(new Vector3(Math.cos(a), Math.sin(a), .52*Math.sin(a*3)).multiplyScalar(length))
    }
    branch.children.forEach((child, i) =>
      place(child, offset(i), radius * Math.min(.8, 1/Math.sqrt(count+.4)), depth + 1, population))
    branch.direct.forEach((id, i) => {
      const site = { population, center:offset(i+branch.children.length), zone }
      sites.set(id, [...sites.get(id) ?? [], site])
    })
  }
  roots.forEach((root,i) => {
    const [x,y,z] = anchors[i]
    const spread = Math.min(1.58, Math.max(1, aspect / 1.6))
    const anchor = aspect < 1 ? new Vector3(y,-x,z) : new Vector3(x * spread,y,z)
    const radius = root.concepts.length ? Math.min(1.47,1.03+root.concepts.length*.055) : .78
    place(root, anchor, radius, 0, root.concepts.length)
  })
  // A shared node moves to the requested branch instead of being cloned.
  const nodes = data.nodes.map(node => ({ ...node, sites: (sites.get(node.id) ?? []).sort((a,b) => a.population - b.population) }))
  return { zones, nodes }
}
