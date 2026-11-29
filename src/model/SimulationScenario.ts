import { IDatetimeRange } from "wikisim-core/data/interface"
import { DataSet } from "wikisim-core/data/values/DataSet"
import { DatetimeRange, DatetimeRangeArgs } from "wikisim-core/data/values/DatetimeRange"
import { ISimulationScenario, ISimulationScenarioData } from "./interface"


type ISimulationScenarioArgs = DatetimeRangeArgs &
{
    name: string
    data: ISimulationScenarioData
}


export class SimulationScenario implements ISimulationScenario
{
    #name: string
    #datetime_range: IDatetimeRange
    #data: ISimulationScenarioData

    constructor(args: ISimulationScenarioArgs)
    {
        this.#name = args.name
        this.#datetime_range = new DatetimeRange(args)
        this.#data = args.data

        // Validates that the data datetime values are aligned correctly.
        new DataSet({
            datetime_range: this.#datetime_range,
            arrays: [
                this.#data.demand_GW,
                this.#data.h3r4_wind_turbine_capacity_factor,
                this.#data.h3r4_solar_pv_capacity_factor,
            ]
        })
    }

    get name() { return this.#name }
    get datetime_range() { return this.#datetime_range }
    get data() { return this.#data }
}
