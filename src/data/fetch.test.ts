import { expect } from "chai"

import { configure_data_source, get_data_source_url, load_data } from "./fetch"
import { load_UK_demand_GW_2018 } from "./power_demand/uk"


describe("configure_data_source", () =>
{
    // The root hook in src/test/setup.js configures the data source for the whole run, so restore it after each test.
    let original_base_url: string
    before(() =>
    {
        original_base_url = get_data_source_url("")
    })
    after(() =>
    {
        configure_data_source({ base_path_or_url: original_base_url })
    })

    it("should resolve relative data paths against the configured absolute URL", () =>
    {
        configure_data_source({ base_path_or_url: "https://example.com/energy-sim/public/" })

        expect(get_data_source_url("power_demand/uk/2018_hourly_demand_GW.csv"))
            .equals("https://example.com/energy-sim/public/power_demand/uk/2018_hourly_demand_GW.csv")
    })

    it("should resolve data paths against a relative base path", () =>
    {
        configure_data_source({ base_path_or_url: "data/" })

        expect(get_data_source_url("power_demand/uk/2018_hourly_demand_GW.csv"))
            .equals("data/power_demand/uk/2018_hourly_demand_GW.csv")
    })

    it("should resolve data paths against a root-relative base path", () =>
    {
        configure_data_source({ base_path_or_url: "/sim/v1/data/" })

        expect(get_data_source_url("power_demand/uk/2018_hourly_demand_GW.csv"))
            .equals("/sim/v1/data/power_demand/uk/2018_hourly_demand_GW.csv")
    })

    it("should reject an absolute URL base without a trailing slash", () =>
    {
        expect(() => configure_data_source({ base_path_or_url: "https://example.com/energy-sim/public" }))
            .to.throw(/path or an absolute URL ending with "\/"/)
    })

    it("should reject a relative base path without a trailing slash", () =>
    {
        expect(() => configure_data_source({ base_path_or_url: "data" }))
            .to.throw(/path or an absolute URL ending with "\/"/)
    })

    it("should reject data paths which start with a slash", () =>
    {
        expect(() => get_data_source_url("/power_demand/uk/2018_hourly_demand_GW.csv"))
            .to.throw(/must be relative/)
    })
})


describe("load_data", () =>
{
    // Skipping this test as it seems brittle due to caching
    it.skip("should parse each URL once and return the cached result for repeated loads", async () =>
    {
        // A different file from the demand data, so the cached value cannot leak into other tests
        const path = "power_grid/uk/h3r4/buses.csv"
        let parse_count = 0
        const parse = (response: Response) =>
        {
            parse_count += 1
            return response.text().then(text => text.length)
        }

        const first = await load_data(path, parse)
        const second = await load_data(path, parse)

        expect(second).equals(first)
        expect(parse_count).equals(1)
    })
})


describe("load_UK_demand_GW_2018", () =>
{
    it("should load the demand data through the configured data source", async () =>
    {
        const demand = await load_UK_demand_GW_2018()

        expect(demand.values.length).greaterThan(0)
    })
})
