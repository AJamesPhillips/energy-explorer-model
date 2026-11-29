import { expect } from "chai"
import { latLngToCell } from "h3-js"

import type { BatteryPlant, HydroPlant, PowerPlant, SolarFarm, WindFarm } from "./interface"
import { aggregate_power_plants_by_h3r4_id, FOR_TESTS, map_power_plants_by_h3r4_id } from "./utils"
const { get_active_power_plants } = FOR_TESTS


const london = { lat: 51.5074, lon: -0.1278 }
const glasgow = { lat: 55.8642, lon: -4.2528 }
const london_h3r4_id = latLngToCell(london.lat, london.lon, 4)
const glasgow_h3r4_id = latLngToCell(glasgow.lat, glasgow.lon, 4)

const wind_farm = (overrides: Partial<WindFarm>): WindFarm => ({
    type: "wind_farm", ...london, nameplate_capacity_MW: 100, area_km2: 10, number_of_turbines: 10, operational_year: 2010, ...overrides,
})
const solar_farm = (overrides: Partial<SolarFarm>): SolarFarm => ({
    type: "solar_farm", ...london, nameplate_capacity_MW: 20, area_km2: 2, operational_year: undefined, ...overrides,
})
const battery = (overrides: Partial<BatteryPlant>): BatteryPlant => ({
    type: "battery", ...london, nameplate_capacity_MW: 50, storage_MWH: 200, operational_year: 2020, ...overrides,
})
const hydro = (overrides: Partial<HydroPlant>): HydroPlant => ({
    type: "hydro", ...london, nameplate_capacity_MW: 30, operational_year: 2000, ...overrides,
})


describe("get_active_power_plants", () =>
{
    const get_plants = () => [
        wind_farm({ operational_year: 2010 }),
        wind_farm({ operational_year: 2020, decommissioned_year: 2025 }),
        wind_farm({ decommissioned_year: 2030 }),
    ]

    it("should return all plants not under construction if no time range is provided", () =>
    {
        const plants = [
            ...get_plants(),
            wind_farm({ status: "under_construction" }),
        ]
        const active = get_active_power_plants(plants)

        expect(active).to.have.length(3)
        expect(active).to.include(plants[0])
        expect(active).to.include(plants[1])
        expect(active).to.include(plants[2])
        expect(active).to.not.include(plants[3])
    })


    it("should return plants operating before or at the start or that have undefined operational year", () =>
    {
        const plants = get_plants()
        const active = get_active_power_plants(plants, { start: new Date("2021-01-01") })

        expect(active).to.have.length(3)
        expect(active).to.include(plants[0])
        expect(active).to.include(plants[1])
        expect(active).to.include(plants[2])

        const active_earlier = get_active_power_plants(plants, { start: new Date("2011-01-01") })

        expect(active_earlier).to.have.length(2)
        expect(active_earlier).to.include(plants[0])
        expect(active_earlier).to.not.include(plants[1])
        expect(active_earlier).to.include(plants[2])
    })


    it("should return plants not decommissioned before the end or that have undefined decommissioned year", () =>
    {
        const plants = get_plants()
        const active = get_active_power_plants(plants, { end_inc: new Date("2030-12-31") })

        expect(active).to.have.length(2)
        expect(active).to.include(plants[0])
        expect(active).to.not.include(plants[1])
        expect(active).to.include(plants[2])
    })


    it("should return only plants active within the given time range", () =>
    {
        const plants = get_plants()
        const active = get_active_power_plants(plants, { start: new Date("2026-01-01"), end_inc: new Date("2026-12-31") })

        expect(active).to.have.length(2)
        expect(active).to.include(plants[0])
        expect(active).to.not.include(plants[1])
        expect(active).to.include(plants[2])
    })
})


describe("map_power_plants_by_h3r4_id", () =>
{
    it("should group plants sharing an H3 R4 cell and key each group by its cell ID", () =>
    {
        const plants: PowerPlant[] = [
            wind_farm({}),
            wind_farm({ nameplate_capacity_MW: 50 }),
            wind_farm({ ...glasgow }),
        ]

        const mapped = map_power_plants_by_h3r4_id(plants)

        expect(Object.keys(mapped)).to.have.members([london_h3r4_id, glasgow_h3r4_id])
        expect(mapped[london_h3r4_id]).to.have.length(2)
        expect(mapped[glasgow_h3r4_id]).to.have.length(1)
        expect(mapped[glasgow_h3r4_id]?.[0]).to.equal(plants[2])
    })

    it("should return an empty object when there are no plants", () =>
    {
        expect(map_power_plants_by_h3r4_id([])).to.deep.equal({})
    })
})


describe("aggregate_power_plants_by_h3r4_id", () =>
{
    it("should sum count, capacity, area and storage per type for plants active in 2026", () =>
    {
        const plants: PowerPlant[] = [
            wind_farm({}),
            wind_farm({ nameplate_capacity_MW: 50, area_km2: 5, operational_year: 2020 }),
            wind_farm({ operational_year: 2030 }),
            wind_farm({ nameplate_capacity_MW: 70, operational_year: 2000, decommissioned_year: 2025 }),
            { type: "gas", ...london, nameplate_capacity_MW: 300, operational_year: 2015 },
            { type: "nuclear", ...london, nameplate_capacity_MW: 3200, operational_year: 2025 },
            solar_farm({ status: "under_construction" }),
            solar_farm({}),
            battery({}),
            hydro({ nameplate_capacity_MW: 400, storage_MWH: 1000 }),
            hydro({}),
        ]

        const aggregated = aggregate_power_plants_by_h3r4_id({ [london_h3r4_id]: plants }, { start: new Date("2026-01-01"), end_inc: new Date("2026-12-31") })

        expect(aggregated[london_h3r4_id]).to.deep.equal({
            wind:     { count: 2, capacity_MW: 150, area_km2: 15 },
            solar:    { count: 1, capacity_MW: 20, area_km2: 2 },
            gas:      { count: 1, capacity_MW: 300, area_km2: 0 },
            nuclear:  { count: 1, capacity_MW: 3200, area_km2: 0 },
            hydro_river: { count: 1, capacity_MW: 30, area_km2: 0 },
            battery:  { count: 1, capacity_MW: 50, area_km2: 0, store_capacity_MWh: 200 },
            hydro_pumped_storage: { count: 1, capacity_MW: 400, area_km2: 0, store_capacity_MWh: 1000 },
        })
    })

    it("should keep each H3 R4 cell's aggregate separate", () =>
    {
        const aggregated = aggregate_power_plants_by_h3r4_id({
            [london_h3r4_id]: [wind_farm({})],
            [glasgow_h3r4_id]: [wind_farm({ ...glasgow, nameplate_capacity_MW: 40, area_km2: 4 })],
        })

        expect(Object.keys(aggregated)).to.have.members([london_h3r4_id, glasgow_h3r4_id])
        expect(aggregated[london_h3r4_id]?.wind).to.deep.equal({ count: 1, capacity_MW: 100, area_km2: 10 })
        expect(aggregated[glasgow_h3r4_id]?.wind).to.deep.equal({ count: 1, capacity_MW: 40, area_km2: 4 })
    })

    it("should give zero totals for a cell whose plants are all inactive in 2026", () =>
    {
        const aggregated = aggregate_power_plants_by_h3r4_id({
            [london_h3r4_id]: [
                wind_farm({ operational_year: 2030 }),
                battery({ decommissioned_year: 2025 })
            ],
        }, { start: new Date("2026-01-01"), end_inc: new Date("2026-12-31") })

        expect(aggregated[london_h3r4_id]?.wind).to.deep.equal({ count: 0, capacity_MW: 0, area_km2: 0 })
        expect(aggregated[london_h3r4_id]?.battery).to.deep.equal({ count: 0, capacity_MW: 0, area_km2: 0, store_capacity_MWh: 0 })
    })
})
