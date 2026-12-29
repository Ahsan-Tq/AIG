import {catalog as school} from './school.ts'
import type {WorldDefinition} from './model.ts'
export const worlds:WorldDefinition[]=[...school]
function register(title:string,description:string,create:WorldDefinition['create'],preview:number){
  worlds.push({id:String(worlds.length+1).padStart(2,'0'),title,description,preview,create:()=>{
    const m=create();m.theme=title
    if(m.stairs)m.stairs.to.theme=title
    return m
  }})
}

import {laboratory} from './laboratory.ts'
register('Laboratory','Run experiments and repair faulty instruments.',laboratory,64*21+24)
import {house} from './house.ts'
register('House','Explore two floors, a garage and a fruit garden.',house,64*35+19)
import {forest} from './forest.ts'
register('Forest','Follow woodland trails and forage by the river.',forest,96*44+39)
import {mountain} from './mountain.ts'
register('Mountain','Climb past the falls and enter the crystal cave.',mountain,96*50+50)
import {archipelago} from './archipelago.ts'
register('Archipelago','Sail between two islands and search the wreck.',archipelago,128*61+54)
import {desert} from './desert.ts'
register('Desert','Explore a sandstone village beyond the dunes.',desert,128*63+64)
import {city} from './city.ts'
register('City','Cross busy streets to the market and fuel station.',city,96*52+66)
import {warehouse} from './warehouse.ts'
register('Warehouse','Inspect deliveries and climb to the mezzanine.',warehouse,64*36+31)
import {space} from './space.ts'
register('Space','Pilot a shuttle from the station into orbit.',space,96*45+42)
