import { battery_plants_data } from "./battery_plants_data"
import { gas_plants_data } from "./gas_plant_data"
import { hydro_plants_data } from "./hydro_plant_data"
import { PowerPlant } from "./interface"
import { nuclear_plants } from "./nuclear_plants_data"
import {
    parse_battery_data,
    parse_gas_data,
    parse_hydro_data,
    parse_solar_farm_data,
    parse_wind_farm_data,
} from "./parse_data"
import { solar_farms } from "./solar_farm_data"
import { map_power_plants_by_h3r4_id } from "./utils"
import { offshore_wind_farms, onshore_wind_farms } from "./wind_farm_data"



export const initial_power_plants_data: PowerPlant[] = [
    ...offshore_wind_farms.map(parse_wind_farm_data),
    ...onshore_wind_farms.map(parse_wind_farm_data),
    ...solar_farms.map(parse_solar_farm_data),
    ...nuclear_plants,
    ...battery_plants_data.map(parse_battery_data),
    ...hydro_plants_data.map(parse_hydro_data),
    ...gas_plants_data.map(parse_gas_data),
]


export const initial_power_plants_by_h3r4_id = map_power_plants_by_h3r4_id(initial_power_plants_data)
