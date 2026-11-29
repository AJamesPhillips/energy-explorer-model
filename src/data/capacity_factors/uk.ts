import {
    HourlyCapacityFactorArray,
    load_capacity_factor_data,
} from "./capacity_factor_data"


export const CAPACITY_FACTORS = {
    nuclear: 0.85, // TODO: get data for this capacity factor value
    hydro_river: 0.5, // TODO: get data for this capacity factor value
}

export async function load_2019_uk_h3r4_wind_turbine_capacity_data(): Promise<HourlyCapacityFactorArray>
{
    return load_capacity_factor_data("wind_turbine_capacity/uk_2019_h3_res4.csv", "wind_hourly")
}

export async function load_2019_uk_h3r4_solar_pv_capacity_data(): Promise<HourlyCapacityFactorArray>
{
    return load_capacity_factor_data("solar_pv_capacity/uk_2019_h3_res4.csv", "solar_hourly")
}
