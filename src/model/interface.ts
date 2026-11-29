import { IDatetimeRange } from "wikisim-core/data/interface"
import { DataArray } from "wikisim-core/data/values/DataArray"
import { HourlyDatetimeCoordinate } from "wikisim-core/data/values/HourlyDatetimeCoordinate"

import type { HourlyCapacityFactorArray } from "../data/capacity_factors/capacity_factor_data"
import type { PowerDensityByPowerTypeMWPerKm2 } from "../data/power_plant_power_density"
import type { AggregatedBuiltPowerPlantsByH3R4IdByType } from "../data/power_plants/interface"


export const STORAGE_TYPES = [
    "battery",
    "hydro_pumped_storage",
] as const
export const POWER_TYPES = [
    "wind",
    "solar",
    "gas",
    "nuclear",
    "hydro_river",
    ...STORAGE_TYPES,
] as const
export type StorageType = (typeof STORAGE_TYPES)[number]
export type PowerType = (typeof POWER_TYPES)[number]
export type ValueByStorageType<V> = Record<StorageType, V>
export type ValueByPowerType<V> = Record<PowerType, V>
export type ValueByPowerStorageType<VPower, VStore> = ValueByPowerType<VPower> & ValueByStorageType<VStore>


export interface ISimulationScenario
{
    name: string
    datetime_range: IDatetimeRange

    data: ISimulationScenarioData
}
export interface ISimulationScenarioData
{
    demand_GW: DataArray<number, [HourlyDatetimeCoordinate]>
    h3r4_wind_turbine_capacity_factor: HourlyCapacityFactorArray
    h3r4_solar_pv_capacity_factor: HourlyCapacityFactorArray
    nuclear_capacity_factor: number
    hydro_river_capacity_factor: number
    initial_aggregated_power_plants_by_h3r4_id: AggregatedBuiltPowerPlantsByH3R4IdByType
    initial_proportional_electricity_demand_GW_by_h3r4: Record<string, number>

    common_data: {
        power_density_by_power_type: PowerDensityByPowerTypeMWPerKm2
    }
}

export interface ISimulationState extends InitialAndFinalState
{
    scenario: ISimulationScenario
    score: IGameScore
    timesteps: StateAtTimepoint[]
}

export interface IGameScore
{
    building_cost: number
    shortage_TWh: number
    excess_TWh: number
    running_cost: number
    resilience_score: number
    total_score: number
}

interface InitialAndFinalState
{
    demand_GW_proportion_by_h3r4:
    {
        initial: Record<string, number>
    }
    built_power_plants:
    {
        // We can add intermediate timepoints where a user decides to build a
        // new power plant part way through the simulation as opposed to right
        // at the start.  Or perhaps if there's some event that disables or
        // destroys a power plant part way through the simulation.  For now we
        // just log the initial and the final state of the power plants
        // initial: AggregatedBuiltPowerPlantsByH3R4Id
        aggregated_by_h3r4: AggregatedBuiltPowerPlantsByH3R4IdByType
        capacity_GW_by_type: ValueByPowerType<number>
        storage_GWh_by_type: ValueByStorageType<number>
    }
}

export interface StateAtTimepoint
{
    timestamp_ms: number
    // TODO if we include this then document what index it is: the hourly index
    // for that year, for the index for that simulation's time range, or something
    // else.
    // timestamp_index: number

    // demand_GW should be derived from by_h3r4.demand_GW but for now it's
    // calculated by ascribing demand proportional to each h3r4 cell.
    demand_GW: number
    by_h3r4: SimStateByH3R4Id

    generated_GW_by_type: ValueByPowerType<number>
    stored_GWh_by_type: ValueByStorageType<number>

    generated_GW:
    {
        primary: number
        /**
         * storage can be negative if used to store energy.
         */
        storage: number
        total_positive: number
    }

    /** i.e. power which would be curtailed due to grid constraints */
    excess_GW: number
    /**
     * Power which won at auction and would have delivered onto the grid but had
     * to be requested by NESO to not deliver due to national pricing and grid
     * constraints.
     */
    flipflop_GW: number
}


export type SimStateByH3R4Id = Record<string, {
    demand_GW?: number
    power_plants?: PowerPlantStatusesForH3R4
}>

interface MWGenCap {
    generated_MW: number
}
interface MWhStore {
    stored_MWh: number
}
export type PowerPlantStatusesForH3R4 = {
    total_generated_MW: {
        primary: number
        storage: number
        total_positive: number
    }
} & ValueByPowerStorageType<MWGenCap, MWhStore>


// +++++++++++++++++++++++++++++++ User actions +++++++++++++++++++++++++++++++

export type UserAction = BuildAction
export type BuildAction = BuildPowerPlantAction | BuildStorageAction
export interface BuildPowerPlantAction
{
    type: "build_power_plant"
    h3r4_id: string
    power_type: Exclude<PowerType, StorageType>
    area_addable_km2: number
}

export interface BuildStorageAction
{
    type: "build_storage"
    h3r4_id: string
    power_type: StorageType
    store_capacity_addable_MWh: number
    capacity_addable_MW: number
}

export function is_build_power_plant_action(action: UserAction): action is BuildPowerPlantAction
{
    return (action as BuildPowerPlantAction).type === "build_power_plant"
}

export function is_build_storage_action(action: UserAction): action is BuildStorageAction
{
    return (action as BuildStorageAction).type === "build_storage"
}
