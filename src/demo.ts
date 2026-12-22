import { configure_data_source } from "./data/fetch"
import { SimulationModel } from "./model/SimulationModel"
import { no_plan } from "./plans"
import { uk_2019_summer_2wks } from "./scenarios/uk_2019_summer_2wks"
import { start_data_server } from "./test_and_dev/serve_data"


async function demo()
{
    const data_server = await start_data_server()
    try
    {
        configure_data_source({ base_path_or_url: data_server.base_url })

        const scenario = await uk_2019_summer_2wks()
        const user_actions = no_plan
        const model = new SimulationModel({ scenario, user_actions })
        model.evolve_over_time_range()
        console.log(model.to_csv())
    }
    finally
    {
        await data_server.close()
    }
}

demo()
