import { latLngToCell } from "h3-js"

import type {
    AggregatedBuiltPowerPlantByType,
    AggregatedBuiltPowerPlantsByH3R4IdByType,
    PowerPlant,
} from "./interface"


export const H3_RESOLUTION = 4

export function map_power_plants_by_h3r4_id(plants: PowerPlant[]): Record<string, PowerPlant[]>
{
    const h3r4_id_to_power_plants: Record<string, PowerPlant[]> = {}

    plants.forEach(plant =>
    {
        const h3r4_id = latLngToCell(plant.lat, plant.lon, H3_RESOLUTION)

        h3r4_id_to_power_plants[h3r4_id] = h3r4_id_to_power_plants[h3r4_id] || []
        h3r4_id_to_power_plants[h3r4_id].push(plant)
    })

    return h3r4_id_to_power_plants
}


export function empty_aggregated_power_plant_data(): AggregatedBuiltPowerPlantByType
{
    const data: AggregatedBuiltPowerPlantByType = {
        gas:      { count: 0, capacity_MW: 0, area_km2: 0 },
        hydro_river: { count: 0, capacity_MW: 0, area_km2: 0 },
        nuclear:  { count: 0, capacity_MW: 0, area_km2: 0 },
        solar:    { count: 0, capacity_MW: 0, area_km2: 0 },
        wind:     { count: 0, capacity_MW: 0, area_km2: 0 },

        battery:  { count: 0, capacity_MW: 0, area_km2: 0, store_capacity_MWh: 0 },
        hydro_pumped_storage: { count: 0, capacity_MW: 0, area_km2: 0, store_capacity_MWh: 0 },
    }

    return data
}


export function aggregate_power_plants_by_h3r4_id(
    plants_by_h3r4_id: Record<string, PowerPlant[]>,
    time_range?: { start?: Date, end_inc?: Date }
): AggregatedBuiltPowerPlantsByH3R4IdByType
{
    const aggregated: AggregatedBuiltPowerPlantsByH3R4IdByType = {}

    for (const [h3r4_id, plants] of Object.entries(plants_by_h3r4_id))
    {
        const data = empty_aggregated_power_plant_data()

        const active_plants = get_active_power_plants(plants, time_range)

        active_plants.forEach(plant =>
        {
            const capacity = plant.nameplate_capacity_MW

            if (plant.type === "wind_farm")
            {
                data.wind.count++
                data.wind.capacity_MW += capacity
                data.wind.area_km2 += plant.area_km2
            }
            else if (plant.type === "solar_farm")
            {
                data.solar.count++
                data.solar.capacity_MW += capacity
                data.solar.area_km2 += plant.area_km2
            }
            else if (plant.type === "gas")
            {
                data.gas.count++
                data.gas.capacity_MW += capacity
                data.gas.area_km2 += 0  // TODO, find area required
            }
            else if (plant.type === "nuclear")
            {
                data.nuclear.count++
                data.nuclear.capacity_MW += capacity
                data.nuclear.area_km2 += 0  // TODO, find area required
            }
            else if (plant.type === "battery")
            {
                data.battery.count++
                data.battery.capacity_MW += capacity
                data.battery.area_km2 += 0  // TODO, find area required
                data.battery.store_capacity_MWh! += plant.storage_MWH
            }
            else if (plant.type === "hydro")
            {
                if (plant.storage_MWH && plant.storage_MWH > 0)
                {
                    data.hydro_pumped_storage.count++
                    data.hydro_pumped_storage.capacity_MW += capacity
                    data.hydro_pumped_storage.area_km2 += 0  // TODO, find area required
                    data.hydro_pumped_storage.store_capacity_MWh! += plant.storage_MWH
                }
                else
                {
                    data.hydro_river.count++
                    data.hydro_river.capacity_MW += capacity
                    data.hydro_river.area_km2 += 0  // TODO, find area required
                }
            }
            // @ts-expect-error
            else console.error(`Unknown plant type: ${plant.type}`)
        })

        aggregated[h3r4_id] = data
    }

    return aggregated
}


function get_active_power_plants(power_plants: PowerPlant[], time_range?: { start?: Date, end_inc?: Date }): PowerPlant[]
{
    return power_plants.filter(plant =>
    {
        if (plant.status === "under_construction") return false

        const start = time_range?.start?.getFullYear() ?? Number.POSITIVE_INFINITY
        const end_inc = time_range?.end_inc?.getFullYear() ?? Number.NEGATIVE_INFINITY

        if (plant.operational_year !== undefined)
        {
            if (plant.operational_year > start) return false
        }

        if (plant.decommissioned_year !== undefined)
        {
            if (plant.decommissioned_year < end_inc) return false
        }

        return true
    })
}

export const FOR_TESTS = { get_active_power_plants }
