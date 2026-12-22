import { fetch_data } from "../fetch"
import { HourlyElectricalDemandArray, parse_electrical_demand_csv } from "./parse_electrical_demand_csv"


export function load_UK_demand_GW_2018(): Promise<HourlyElectricalDemandArray>
{
    return fetch_data("power_demand/uk/2018_hourly_demand_GW.csv", response =>
    {
        return response.text().then(parse_electrical_demand_csv)
    })
}
