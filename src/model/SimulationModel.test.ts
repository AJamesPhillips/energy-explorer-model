import { expect } from "chai"

import { format_number_to_significant_figures } from "wikisim-core/data/format/format_number_to_significant_figures"
import { DataArray } from "wikisim-core/data/values/DataArray"
import { DatetimeRange, get_datetime_as_string } from "wikisim-core/data/values/DatetimeRange"
import { H3CellIdCoordinate } from "wikisim-core/data/values/H3CellIdCoordinate"
import { HourlyDatetimeCoordinate } from "wikisim-core/data/values/HourlyDatetimeCoordinate"
import { deep_approximate } from "wikisim-core/test/utils"

import { AggregateBuiltPowerPlant, AggregatedBuiltPowerPlantsByH3R4IdByType } from "../data/power_plants/interface"
import { POWER_TYPES, STORAGE_TYPES } from "./interface"
import { SimulationModel } from "./SimulationModel"
import { SimulationScenario } from "./SimulationScenario"


describe("SimulationModel", () =>
{
    const start = new Date("2019-06-01T04:00:00Z")
    const end_inc = new Date("2019-06-01T06:00:00Z")
    const datetime_range = new DatetimeRange({ start, end_inc, repeat_every: "hour" })
    const labels = datetime_range.get_entries().map(get_datetime_as_string)

    const cell_id = "8409a09ffffffff"
    const cell_coord = () => new H3CellIdCoordinate("h3_cell_id", [cell_id])

    // Wind generates 15 GW (30 GW capacity at 0.5 capacity factor) against 10 GW demand,
    // so the 1 GW battery charges from the 5 GW surplus until its 2 GWh store is full.
    const plant = (capacity_MW: number, area_km2: number = 0): AggregateBuiltPowerPlant => ({ count: capacity_MW > 0 ? 1 : 0, capacity_MW, area_km2 })
    const initial_aggregated_power_plants_by_h3r4_id: AggregatedBuiltPowerPlantsByH3R4IdByType = {
        [cell_id]: {
            wind: plant(30_000, 6_000),
            solar: plant(0),
            gas: plant(0),
            nuclear: plant(0),
            hydro_river: plant(0),
            battery: { ...plant(1000), store_capacity_MWh: 2000 },
            hydro_pumped_storage: { ...plant(0), store_capacity_MWh: 0 },
        },
    }

    const scenario = new SimulationScenario({
        name: "3hr summer morning 2019",
        start,
        end_inc,
        repeat_every: "hour",
        data: {
            demand_GW: new DataArray({
                name: "UK electrical demand",
                units: "GW",
                coords: [new HourlyDatetimeCoordinate(labels)],
                values: labels.map(() => 10),
            }),
            h3r4_wind_turbine_capacity_factor: new DataArray({
                name: "H3R4 wind turbine capacity factor",
                units: "capacity factor",
                coords: [new HourlyDatetimeCoordinate(labels), cell_coord()],
                values: labels.map(() => 0.5),
            }),
            h3r4_solar_pv_capacity_factor: new DataArray({
                name: "H3R4 solar PV capacity factor",
                units: "capacity factor",
                coords: [new HourlyDatetimeCoordinate(labels), cell_coord()],
                values: labels.map(() => 0),
            }),
            nuclear_capacity_factor: 0.85,
            hydro_river_capacity_factor: 0.5,
            initial_aggregated_power_plants_by_h3r4_id,
            initial_proportional_electricity_demand_GW_by_h3r4: { [cell_id]: 1 },
            common_data: {
                power_density_by_power_type: {
                    wind: 5, solar: 50, nuclear: 7_600, gas: 7_900,
                    battery: 9_500, hydro_river: 0, hydro_pumped_storage: 0,
                }
            }
        },
    })


    it("should charge the battery from surplus generation and then hold its charge once full", () =>
    {
        const model = new SimulationModel({ scenario })
        model.evolve_over_time_range()
        const [first, second, third] = model.state.timesteps

        expect(model.state.timesteps.length).equal(3)
        expect(first!.generated_GW_by_type.battery).equal(-1)
        expect(first!.stored_GWh_by_type.battery).equal(2)
        expect(first!.excess_GW).equal(4)
        expect(second!.generated_GW_by_type.battery).equal(0)
        expect(second!.stored_GWh_by_type.battery).equal(2)
        expect(second!.excess_GW).equal(5)
        expect(third!.stored_GWh_by_type.battery).equal(2)
    })


    it("should output a CSV row per timestep with values to at most 3 significant figures", () =>
    {
        const unrounded_scenario = new SimulationScenario({
            name: scenario.name,
            start,
            end_inc,
            repeat_every: "hour",
            data: {
                ...scenario.data,
                demand_GW: new DataArray({
                    name: "UK electrical demand",
                    units: "GW",
                    coords: [new HourlyDatetimeCoordinate(labels)],
                    values: labels.map(() => 10.4321),
                }),
            },
        })
        const model = new SimulationModel({ scenario: unrounded_scenario })
        model.evolve_over_time_range()
        const [header, ...rows] = model.to_csv().split("\n")
        const first = model.state.timesteps[0]!

        const to_3sf = (value: number) => format_number_to_significant_figures(value, 3)
        const expected_first_row = [
            "2019-06-01 04:00",
            to_3sf(first.demand_GW),
            to_3sf(first.generated_GW.primary),
            to_3sf(first.generated_GW.storage),
            to_3sf(first.generated_GW.total_positive),
            to_3sf(first.excess_GW),
            ...POWER_TYPES.map(power_type => to_3sf(first.generated_GW_by_type[power_type])),
            ...STORAGE_TYPES.map(storage_type => to_3sf(first.stored_GWh_by_type[storage_type])),
        ].join(",")

        expect(header!.startsWith("datetime,demand_GW,")).equal(true)
        expect(rows.length).equal(3)
        expect(rows[0]).equal(expected_first_row)
    })


    it("should calculate the correct excess generation", () =>
    {
        const model = new SimulationModel({ scenario })
        model.evolve_over_time_range()
        const [first, second, third] = model.state.timesteps

        expect(first!.excess_GW).equal(4)
        expect(second!.excess_GW).equal(5)
        expect(third!.excess_GW).equal(5)
    })


    describe("building more wind", () =>
    {
        it("should return a new evolved model with a user action applied and leave the original unchanged", () =>
        {
            const model = new SimulationModel({ scenario }).evolve_over_time_range()
            const with_action = model.add_user_action({
                type: "build_power_plant",
                h3r4_id: cell_id,
                power_type: "wind",
                area_addable_km2: 10
            })

            const wind_before = model.state.built_power_plants.aggregated_by_h3r4[cell_id]!.wind
            const wind_after = with_action.state.built_power_plants.aggregated_by_h3r4[cell_id]!.wind

            expect(wind_before.capacity_MW).equal(30_000)
            expect(wind_after.capacity_MW).equal(30_050)
            expect(wind_before.area_km2).equal(6_000)
            expect(wind_after.area_km2).equal(6_010)
            expect(wind_before.count).equal(1)
            expect(wind_after.count).equal(2)
            expect(with_action.state.timesteps.length).equal(3)

        })
    })


    describe("building nuclear", () =>
    {
        it("should calculate score correctly", () =>
        {
            const model = new SimulationModel({ scenario }).evolve_over_time_range()
            const with_action = model.add_user_action({
                type: "build_power_plant",
                h3r4_id: cell_id,
                power_type: "nuclear",
                area_addable_km2: 1
            })

            const nuclear_before = model.state.built_power_plants.aggregated_by_h3r4[cell_id]!.nuclear
            const nuclear_after = with_action.state.built_power_plants.aggregated_by_h3r4[cell_id]!.nuclear
            expect(nuclear_before.capacity_MW).equal(0)
            expect(nuclear_after.capacity_MW).equal(7_600)
            expect(nuclear_before.area_km2).equal(0)
            expect(nuclear_after.area_km2).equal(1)
            expect(nuclear_before.count).equal(0)
            expect(nuclear_after.count).equal(1)

            deep_approximate(model.state.score, {
                building_cost: 0,
                excess_TWh: 0.014,
                resilience_score: 0,
                running_cost: 0,
                shortage_TWh: 0,
                total_score: 99.99,
            }, 1e-2)

            deep_approximate(with_action.state.score, {
                building_cost: 4,
                excess_TWh: 0.033,
                resilience_score: 0,
                running_cost: 0,
                shortage_TWh: 0,
                total_score: 95.97,
            }, 1e-2)
        })
    })
})
