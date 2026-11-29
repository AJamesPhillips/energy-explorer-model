import { expect } from "chai"

import { SimulationScenario } from "../model/SimulationScenario"
import { uk_2019_summer_2wks } from "./uk_2019_summer_2wks"


describe("uk_2019_summer_2wks", () =>
{
    // Slow test
    it.skip("should load its demand and capacity factor data through the data server", async () =>
    {
        const scenario = await uk_2019_summer_2wks()

        expect(scenario).to.be.instanceOf(SimulationScenario)
    })
})
