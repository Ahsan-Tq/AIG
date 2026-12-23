import { FolderTree } from 'lucide-react'
import type { GraphData } from './graphLayout'

export type Branch = {
  id: number; name: string; direct: number[]; concepts: number[]; children: Branch[]
}

export function Branches({ data, current, choose, roots, failed }: {
  roots: Branch[]; failed: boolean; data: GraphData; current?: Branch; choose: (branch?: Branch, concept?: number) => void
}) {
  const names = new Map(data.nodes.map(n => [n.id, n.name]))
  function folder(branch: Branch) {
    return <li key={branch.id}>
      <div className="folder-line">
        <details>
          <summary>{branch.name} <span>{branch.concepts.length}</span></summary>
          <ul>
            {branch.children.map(folder)}
            {branch.direct.map(id => <li key={'node-' + id}>
              <button className="member" onClick={() => choose(branch, id)}>{names.get(id)}</button>
            </li>)}
            {!branch.concepts.length && <li>No acquired concepts yet</li>}
          </ul>
        </details>
        {!!branch.concepts.length && <button className="focus-branch" aria-pressed={current?.id === branch.id}
          aria-label={'Focus ' + branch.name} onClick={() => choose(branch)}>Focus</button>}
      </div>
    </li>
  }
  return <div className="branches">
    <details>
      <summary><FolderTree size={16}/> Browse domains · {roots.length}</summary>
      <p>Expand a folder to see its members. Focus brings a branch into view. Arrows in 2D show factual links.</p>
      <ul>{roots.map(folder)}</ul>
    </details>
    {failed && <span>Domain list unavailable</span>}
    {current && <button className="all-network" onClick={() => choose()}>All knowledge · Clear {current.name} ×</button>}
  </div>
}
