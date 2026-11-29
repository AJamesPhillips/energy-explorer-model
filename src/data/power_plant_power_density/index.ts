import { ValueByPowerType } from "../../model/interface"


export type PowerDensityByPowerTypeMWPerKm2 = ValueByPowerType<number>


export const power_density_by_power_type_MW_per_km2: PowerDensityByPowerTypeMWPerKm2 = {
    // https://wikisim.org/wiki/1154v2
    wind: 4.2,
    // https://wikisim.org/wiki/1311v1
    solar: 50,
    // https://wikisim.org/wiki/1312v1
    nuclear: 7600,
    // https://wikisim.org/wiki/1313v1
    gas: 7900,
    // https://wikisim.org/wiki/1314v2
    battery: 9500,
    // TODO: calculate numbers
    hydro_river: 0,
    // TODO: calculate numbers
    hydro_pumped_storage: 0,
}
