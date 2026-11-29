import { format_number_to_significant_figures as to_sigfigs } from "wikisim-core/data/format/format_number_to_significant_figures"
import { get_datetime_as_string } from "wikisim-core/data/values/DatetimeRange"
import { deep_copy } from "wikisim-core/utils/deep_copy"

import { HourlyCapacityFactorArray } from "../data/capacity_factors/capacity_factor_data"
import { AggregatedBuiltPowerPlantsByH3R4IdByType, is_aggregate_built_power_storage_plant } from "../data/power_plants/interface"
import { empty_aggregated_power_plant_data } from "../data/power_plants/utils"
import {
    is_build_storage_action,
    ISimulationScenario,
    ISimulationScenarioData,
    ISimulationState,
    POWER_TYPES,
    SimStateByH3R4Id,
    StateAtTimepoint,
    STORAGE_TYPES,
    StorageType,
    UserAction,
    ValueByPowerType,
    ValueByStorageType
} from "./interface"
import { calculate_score } from "./score/calculate_score"


// Pumped hydro is used before batteries when charging and discharging.
const STORAGE_DISPATCH_ORDER: readonly StorageType[] = ["hydro_pumped_storage", "battery"]
const INITIAL_STORAGE_FRACTION = 0.5

interface ISimulationModelArgs
{
    scenario: ISimulationScenario
    user_actions?: UserAction[]
}
export class SimulationModel
{
    #scenario: ISimulationScenario
    #user_actions: UserAction[]
    #state: ISimulationState

    constructor(args: ISimulationModelArgs)
    {
        this.#scenario = args.scenario
        this.#user_actions = args.user_actions ?? []
        const { initial_aggregated_power_plants_by_h3r4_id, initial_proportional_electricity_demand_GW_by_h3r4 } = this.#scenario.data

        const aggregated_power_plants_by_h3r4_id = deep_copy(initial_aggregated_power_plants_by_h3r4_id)
        this.#user_actions.forEach(action => apply_user_action(action, this.#scenario.data.common_data, aggregated_power_plants_by_h3r4_id))

        this.#state = {
            scenario: this.#scenario,
            score: calculate_score(undefined, { initial_aggregated_power_plants_by_h3r4_id }),
            timesteps: [],
            built_power_plants: get_built_power_plants(aggregated_power_plants_by_h3r4_id),
            demand_GW_proportion_by_h3r4: { initial: initial_proportional_electricity_demand_GW_by_h3r4 },
        }
    }

    get scenario() { return this.#scenario }

    get state() { return this.#state }

    get capacity_factors()
    {
        return {
            wind: this.#scenario.data.h3r4_wind_turbine_capacity_factor,
            solar: this.#scenario.data.h3r4_solar_pv_capacity_factor
        }
    }

    // Returns a new model with the action applied and the simulation re-evolved.
    add_user_action(action: UserAction): SimulationModel
    {
        return new SimulationModel({
            scenario: this.#scenario,
            user_actions: [...this.#user_actions, action],
        }).evolve_over_time_range()
    }

    evolve_over_time_range(): SimulationModel
    {
        const { data } = this.#scenario
        const { aggregated_by_h3r4 } = this.#state.built_power_plants
        const timesteps: StateAtTimepoint[] = []

        for (const datetime of this.#scenario.datetime_range.get_entries())
        {
            const previous_by_h3r4 = timesteps[timesteps.length - 1]?.by_h3r4
            timesteps.push(calculate_state_at_timepoint(data, aggregated_by_h3r4, datetime, previous_by_h3r4))
        }

        this.#state.timesteps = timesteps
        this.#state.score = calculate_score(this.#state, {
            initial_aggregated_power_plants_by_h3r4_id: data.initial_aggregated_power_plants_by_h3r4_id,
        })

        return this
    }

    to_csv(sigfigs = 3): string
    {
        const header = [
            "datetime",
            "demand_GW",
            "generated_primary_GW",
            "generated_storage_GW",
            "generated_total_positive_GW",
            "excess_GW",
            ...POWER_TYPES.map(power_type => `generated_${power_type}_GW`),
            ...STORAGE_TYPES.map(storage_type => `stored_${storage_type}_GWh`),
        ]

        const rows = this.#state.timesteps.map(timestep =>
        {
            return [
                get_datetime_as_string(new Date(timestep.timestamp_ms)),
                to_sigfigs(timestep.demand_GW, sigfigs),
                to_sigfigs(timestep.generated_GW.primary, sigfigs),
                to_sigfigs(timestep.generated_GW.storage, sigfigs),
                to_sigfigs(timestep.generated_GW.total_positive, sigfigs),
                to_sigfigs(timestep.excess_GW, sigfigs),
                ...POWER_TYPES.map(power_type => to_sigfigs(timestep.generated_GW_by_type[power_type], sigfigs)),
                ...STORAGE_TYPES.map(storage_type => to_sigfigs(timestep.stored_GWh_by_type[storage_type], sigfigs)),
            ].join(",")
        })

        return [header.join(","), ...rows].join("\n")
    }
}


function calculate_state_at_timepoint(
    data: ISimulationScenarioData,
    aggregated_by_h3r4: AggregatedBuiltPowerPlantsByH3R4IdByType,
    datetime: Date,
    previous_by_h3r4: SimStateByH3R4Id | undefined,
): StateAtTimepoint
{
    const datetime_label = get_datetime_as_string(datetime)
    const demand_GW = data.demand_GW.get({ datetime: datetime_label })

    const by_h3r4 = calculate_generation_by_h3r4(data, aggregated_by_h3r4, datetime_label, demand_GW, previous_by_h3r4)

    let primary_MW = 0
    for (const cell of Object.values(by_h3r4))
    {
        primary_MW += cell.power_plants?.total_generated_MW.primary ?? 0
    }

    let diff_MW = primary_MW - (demand_GW * 1000)
    for (const storage_type of STORAGE_DISPATCH_ORDER)
    {
        diff_MW = diff_MW > 0
            ? charge_storage(storage_type, diff_MW, by_h3r4, aggregated_by_h3r4)
            : discharge_storage(storage_type, diff_MW, by_h3r4, aggregated_by_h3r4)
    }

    const generated_GW_by_type = zero_by_power_type()
    const stored_GWh_by_type: ValueByStorageType<number> = { battery: 0, hydro_pumped_storage: 0 }
    let storage_MW = 0
    for (const cell of Object.values(by_h3r4))
    {
        const power_plants = cell.power_plants
        if (!power_plants) continue

        storage_MW += power_plants.total_generated_MW.storage
        POWER_TYPES.forEach(power_type =>
        {
            generated_GW_by_type[power_type] += power_plants[power_type].generated_MW / 1000
        })
        STORAGE_TYPES.forEach(storage_type =>
        {
            stored_GWh_by_type[storage_type] += power_plants[storage_type].stored_MWh / 1000
        })
    }

    const primary_GW = primary_MW / 1000
    const storage_GW = storage_MW / 1000

    return {
        timestamp_ms: datetime.getTime(),

        demand_GW,
        by_h3r4,

        generated_GW_by_type,
        stored_GWh_by_type,

        generated_GW: {
            primary: primary_GW,
            storage: storage_GW,
            total_positive: primary_GW + Math.max(storage_GW, 0),
        },

        excess_GW: Math.max(0, primary_GW + storage_GW - demand_GW),
        flipflop_GW: 0,
    }
}


function calculate_generation_by_h3r4(
    data: ISimulationScenarioData,
    aggregated_by_h3r4: AggregatedBuiltPowerPlantsByH3R4IdByType,
    datetime_label: string,
    demand_GW: number,
    previous_by_h3r4: SimStateByH3R4Id | undefined,
): SimStateByH3R4Id
{
    const by_h3r4: SimStateByH3R4Id = {}
    const h3r4_ids = new Set([
        ...Object.keys(aggregated_by_h3r4),
        ...Object.keys(data.initial_proportional_electricity_demand_GW_by_h3r4),
    ])

    for (const h3r4_id of h3r4_ids)
    {
        const built = aggregated_by_h3r4[h3r4_id]
        const previous = previous_by_h3r4?.[h3r4_id]?.power_plants

        const wind_MW = (built?.wind.capacity_MW ?? 0)
            * get_capacity_factor(data.h3r4_wind_turbine_capacity_factor, datetime_label, h3r4_id)
        const solar_MW = (built?.solar.capacity_MW ?? 0)
            * get_capacity_factor(data.h3r4_solar_pv_capacity_factor, datetime_label, h3r4_id)
        const nuclear_MW = (built?.nuclear.capacity_MW ?? 0) * data.nuclear_capacity_factor
        const hydro_river_MW = (built?.hydro_river.capacity_MW ?? 0) * data.hydro_river_capacity_factor
        const primary_MW = wind_MW + solar_MW + nuclear_MW + hydro_river_MW

        by_h3r4[h3r4_id] = {
            demand_GW: demand_GW * (data.initial_proportional_electricity_demand_GW_by_h3r4[h3r4_id] ?? 0),
            power_plants: {
                wind: { generated_MW: wind_MW },
                solar: { generated_MW: solar_MW },
                gas: { generated_MW: 0 },
                nuclear: { generated_MW: nuclear_MW },
                hydro_river: { generated_MW: hydro_river_MW },
                battery: {
                    generated_MW: 0,
                    stored_MWh: previous?.battery.stored_MWh
                        ?? ((built?.battery.store_capacity_MWh ?? 0) * INITIAL_STORAGE_FRACTION),
                },
                hydro_pumped_storage: {
                    generated_MW: 0,
                    stored_MWh: previous?.hydro_pumped_storage.stored_MWh
                        ?? ((built?.hydro_pumped_storage.store_capacity_MWh ?? 0) * INITIAL_STORAGE_FRACTION),
                },
                total_generated_MW: {
                    primary: primary_MW,
                    storage: 0,
                    total_positive: primary_MW,
                },
            },
        }
    }

    return by_h3r4
}


function get_capacity_factor(capacity_factors: HourlyCapacityFactorArray, datetime_label: string, h3r4_id: string): number
{
    if (capacity_factors.coords.h3_cell_id.index_of(h3r4_id) === undefined) return 0
    return capacity_factors.get({ datetime: datetime_label, h3_cell_id: h3r4_id })
}


// Returns the surplus which could not be stored.
function charge_storage(
    storage_type: StorageType,
    surplus_MW: number,
    by_h3r4: SimStateByH3R4Id,
    aggregated_by_h3r4: AggregatedBuiltPowerPlantsByH3R4IdByType,
): number
{
    let remaining_MW = surplus_MW

    for (const [h3r4_id, cell] of Object.entries(by_h3r4))
    {
        const built = aggregated_by_h3r4[h3r4_id]?.[storage_type]
        const power_plants = cell.power_plants
        if (!built || !power_plants || remaining_MW <= 0) continue

        const status = power_plants[storage_type]
        const charge_MW = Math.max(0, Math.min(
            remaining_MW,
            built.store_capacity_MWh - status.stored_MWh,
            built.capacity_MW,
        ))

        status.stored_MWh += charge_MW
        status.generated_MW = -charge_MW
        power_plants.total_generated_MW.storage -= charge_MW
        remaining_MW -= charge_MW
    }

    return remaining_MW
}


// Returns the remaining deficit (negative) which could not be met.
function discharge_storage(
    storage_type: StorageType,
    deficit_MW: number,
    by_h3r4: SimStateByH3R4Id,
    aggregated_by_h3r4: AggregatedBuiltPowerPlantsByH3R4IdByType,
): number
{
    let remaining_MW = deficit_MW

    for (const [h3r4_id, cell] of Object.entries(by_h3r4))
    {
        const built = aggregated_by_h3r4[h3r4_id]?.[storage_type]
        const power_plants = cell.power_plants
        if (!built || !power_plants || remaining_MW >= 0) continue

        const status = power_plants[storage_type]
        const discharge_MW = Math.max(0, Math.min(-remaining_MW, status.stored_MWh, built.capacity_MW))

        status.stored_MWh -= discharge_MW
        status.generated_MW = discharge_MW
        power_plants.total_generated_MW.storage += discharge_MW
        power_plants.total_generated_MW.total_positive += discharge_MW
        remaining_MW += discharge_MW
    }

    return remaining_MW
}


// Mutates aggregated_by_h3r4, so callers must pass a copy of the scenario's data.
function apply_user_action(action: UserAction, data: ISimulationScenarioData["common_data"], aggregated_power_plants_by_h3r4_id: AggregatedBuiltPowerPlantsByH3R4IdByType): void
{
    const built = aggregated_power_plants_by_h3r4_id[action.h3r4_id] ?? empty_aggregated_power_plant_data()
    aggregated_power_plants_by_h3r4_id[action.h3r4_id] = built

    const plant = built[action.power_type]
    plant.count += 1

    if (is_build_storage_action(action))
    {
        // Type guard
        if (!is_aggregate_built_power_storage_plant(plant))
        {
            console.error(`Unsupported action for storage plant: "${action.type}"`)
            return
        }

        plant.capacity_MW += action.capacity_addable_MW
        plant.store_capacity_MWh += action.store_capacity_addable_MWh
        return
    }

    plant.area_km2 += action.area_addable_km2
    plant.capacity_MW += action.area_addable_km2 * (data.power_density_by_power_type[action.power_type] ?? 0)
}


function get_built_power_plants(aggregated_by_h3r4: AggregatedBuiltPowerPlantsByH3R4IdByType): ISimulationState["built_power_plants"]
{
    const capacity_GW_by_type = zero_by_power_type()
    const storage_GWh_by_type: ValueByStorageType<number> = { battery: 0, hydro_pumped_storage: 0 }

    for (const built of Object.values(aggregated_by_h3r4))
    {
        POWER_TYPES.forEach(power_type =>
        {
            capacity_GW_by_type[power_type] += built[power_type].capacity_MW / 1000
        })
        STORAGE_TYPES.forEach(storage_type =>
        {
            storage_GWh_by_type[storage_type] += built[storage_type].store_capacity_MWh / 1000
        })
    }

    return { aggregated_by_h3r4, capacity_GW_by_type, storage_GWh_by_type }
}


function zero_by_power_type(): ValueByPowerType<number>
{
    return { wind: 0, solar: 0, gas: 0, nuclear: 0, hydro_river: 0, battery: 0, hydro_pumped_storage: 0 }
}
