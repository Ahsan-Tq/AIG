export type Option = {
  action: 'Idle' | 'Move' | 'Try'
  target: number | null
  objective: string
  reason: string
  score: number
}
type Delta = { energy: number; shards: number; beacons: number }
type Episode = {
  seed: number; tick: number; cell: number; outcome: string
  memories: string[]; choice?: Option; delta?: Delta
}
export type World = Delta & {
  seed: number; tick: number; cell: number; objects: Record<string,string>
  seen: number[]; areas: string[]; last: Episode
}
export type Snapshot = {
  revision: number; size: number; kinds: string[]; world: World; trials: number
  recent: Episode[]
  decision: {
    options: Option[]; curiosity: number; uncertainty: number
    nearby: {kind: string; cell: number}[]
    memories: Record<string, Delta & {count:number; last: Pick<Episode,'seed'|'tick'|'outcome'>}>
    references: {id: number; name: string; source: {id:number; number:number; question:string} | null}[]
  }
}
export type Command = {op:'step'|'reset'|'edit'|'forget'; seed?:number; retain?:boolean; cell?:number; kind?:string}
