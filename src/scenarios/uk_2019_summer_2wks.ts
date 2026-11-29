import { set_date_year } from "wikisim-core/data/utils/datetime"

import {
    CAPACITY_FACTORS,
    load_2019_uk_h3r4_solar_pv_capacity_data,
    load_2019_uk_h3r4_wind_turbine_capacity_data,
} from "../data/capacity_factors/uk"
import { get_uk_land_coverage_by_h3r5 } from "../data/coverage_land/uk/data"
import { get_initial_proportional_demand_by_h3r4_cell } from "../data/power_demand/demand_by_h3r4_cell"
import { load_UK_demand_GW_2018 } from "../data/power_demand/uk"
import { power_density_by_power_type_MW_per_km2 } from "../data/power_plant_power_density"
import { initial_power_plants_by_h3r4_id } from "../data/power_plants"
import { aggregate_power_plants_by_h3r4_id } from "../data/power_plants/utils"
import { SimulationScenario } from "../model/SimulationScenario"


export async function uk_2019_summer_2wks(): Promise<SimulationScenario>
{
    const start =   new Date("2026-06-01T00:00:00.000Z")
    const end_inc = new Date("2026-06-14T23:00:00.000Z")
    const align_args = { to_start: start, to_end_inc: end_inc }

    const UK_demand_GW_2018 = await load_UK_demand_GW_2018()
    const h3r4_wind_turbine_capacity_factor = await load_2019_uk_h3r4_wind_turbine_capacity_data()
    const h3r4_solar_pv_capacity_factor = await load_2019_uk_h3r4_solar_pv_capacity_data()
    const uk_land_coverage_by_h3r5 = await get_uk_land_coverage_by_h3r5()

    const aligned_UK_demand_GW_2018 = UK_demand_GW_2018.align({ ...align_args, from_start: set_date_year(start, 2018) })
    const aligned_wind_turbine_capacity_factor = h3r4_wind_turbine_capacity_factor.align({ ...align_args, from_start: set_date_year(start, 2019) })
    const aligned_solar_pv_capacity_factor = h3r4_solar_pv_capacity_factor.align({ ...align_args, from_start: set_date_year(start, 2019) })

    const initial_aggregated_power_plants_by_h3r4_id = aggregate_power_plants_by_h3r4_id(initial_power_plants_by_h3r4_id, { start, end_inc })
    const initial_proportional_electricity_demand_GW_by_h3r4 = get_initial_proportional_demand_by_h3r4_cell(uk_land_coverage_by_h3r5)

    return new SimulationScenario({
        name: "Summer fortnight 2019",
        start,
        end_inc,
        repeat_every: "hour",

        data: {
            demand_GW: aligned_UK_demand_GW_2018,
            h3r4_wind_turbine_capacity_factor: aligned_wind_turbine_capacity_factor,
            h3r4_solar_pv_capacity_factor: aligned_solar_pv_capacity_factor,
            nuclear_capacity_factor: CAPACITY_FACTORS.nuclear,
            hydro_river_capacity_factor: CAPACITY_FACTORS.hydro_river,
            initial_aggregated_power_plants_by_h3r4_id,
            initial_proportional_electricity_demand_GW_by_h3r4,

            common_data: {
                power_density_by_power_type: power_density_by_power_type_MW_per_km2,
            },
        }
    })
}
