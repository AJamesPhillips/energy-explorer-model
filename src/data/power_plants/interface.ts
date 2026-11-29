import type { ValueByPowerStorageType } from "../../model/interface"


export type RawBatteryPlantData = [number, number, number, number]
export type RawGasPowerPlantData = [number, number, number]
export type RawHydroPowerPlantData = [number, number, number, number | undefined]
export type RawSolarFarmData = [number, number, number | undefined, number, number, number, "o" | "uc"]
export type RawWindFarmData = [number, number, number | undefined, number | undefined, number, undefined | number, number, number, "o" | "uc"]


interface PowerPlantBase
{
    lat: number
    lon: number
    nameplate_capacity_MW: number
    storage_MWH?: number
    // When was it commissioned
    operational_year: number | undefined
    status?: "operational" | "under_construction"
    decommissioned_year?: number
    name?: string
}
export interface BatteryPlant extends PowerPlantBase
{
    type: "battery"
    storage_MWH: number
}
export interface GasPlant extends PowerPlantBase
{
    type: "gas"
}
export interface HydroPlant extends PowerPlantBase
{
    type: "hydro"
}
export interface NuclearPlant extends PowerPlantBase
{
    type: "nuclear"
}
export interface SolarFarm extends PowerPlantBase
{
    type: "solar_farm"
    area_km2: number
}
export interface WindFarm extends PowerPlantBase
{
    type: "wind_farm"
    area_km2: number
    number_of_turbines: number
}

export type PowerPlant = BatteryPlant | GasPlant | HydroPlant | NuclearPlant | SolarFarm | WindFarm


export interface AggregateBuiltPowerPlant
{
    count: number
    capacity_MW: number
    area_km2: number
}
export interface AggregateBuiltPowerStoragePlant extends AggregateBuiltPowerPlant
{
    store_capacity_MWh: number
}
export type AggregatedBuiltPowerPlantByType = ValueByPowerStorageType<AggregateBuiltPowerPlant, AggregateBuiltPowerStoragePlant>
export type AggregatedBuiltPowerPlantsByH3R4IdByType = Record<string, AggregatedBuiltPowerPlantByType>


export function is_aggregate_built_power_plant(obj: AggregateBuiltPowerPlant | AggregateBuiltPowerStoragePlant): obj is AggregateBuiltPowerPlant
{
    return obj && (obj as AggregateBuiltPowerStoragePlant).store_capacity_MWh === undefined
}

export function is_aggregate_built_power_storage_plant(obj: AggregateBuiltPowerPlant | AggregateBuiltPowerStoragePlant): obj is AggregateBuiltPowerStoragePlant
{
    return obj && (obj as AggregateBuiltPowerStoragePlant).store_capacity_MWh !== undefined
}
