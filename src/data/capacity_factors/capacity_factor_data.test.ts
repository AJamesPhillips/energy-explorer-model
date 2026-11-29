import { assert, expect } from "chai"

import { average_capacity_factor, FOR_TESTS, get_capacity_factor } from "./capacity_factor_data"
const { parse_csv_text_as_capacity_factor_data } = FOR_TESTS


describe("parse_csv_text_as_capacity_factor_data", () =>
{
    it("should look up capacity factors by datetime and h3_cell_id labels", () =>
    {
        const csv_text = `# comment line
date_time,h3r4_1,h3r4_2
2020-01-01 00:00,1,2
2020-01-01 01:00,4,99
`
        const result = parse_csv_text_as_capacity_factor_data(csv_text, "wind_hourly")

        expect(result.name).equals("wind_hourly")
        expect(result.dims).deep.equals(["datetime", "h3_cell_id"])
        expect(result.get({ datetime: "2020-01-01 00:00", h3_cell_id: "h3r4_2" })).equals(0.02)
        expect(result.get({ datetime: "2020-01-01 01:00" })).deep.equals([0.04, 0.99])
    })

    it("should raise an exception when a row does not have a capacity factor for every h3_cell_id", () =>
    {
        const csv_text = `date_time,h3r4_1,h3r4_2
2020-01-01 00:00,1
`
        expect(() => parse_csv_text_as_capacity_factor_data(csv_text, "wind_hourly")).to.throw("Expected 2 capacity factors but got 1")
    })
})


describe("average_capacity_factor", () =>
{
    it("should average each h3_cell_id over all datetimes", () =>
    {
        const hourly = parse_csv_text_as_capacity_factor_data(`date_time,h3r4_1,h3r4_2
2020-01-01 00:00,10,0
2020-01-01 01:00,30,50
`, "wind_hourly")

        const annual = average_capacity_factor(hourly, "wind_annual")

        expect(annual.name).equals("wind_annual")
        expect(annual.dims).deep.equals(["h3_cell_id"])
        assert.approximately(annual.get({ h3_cell_id: "h3r4_1" }), 0.2, 1e-6)
        assert.approximately(annual.get({ h3_cell_id: "h3r4_2" }), 0.25, 1e-6)
    })
})


describe("get_capacity_factor", () =>
{
    const hourly = parse_csv_text_as_capacity_factor_data(`date_time,h3r4_1,h3r4_2
2020-01-01 00:00,10,0
2020-01-01 01:00,30,50
2020-01-01 02:00,30,40
`, "wind_hourly")

    it("should mix the capacity factors of the two datetimes", () =>
    {
        const capacity_factor = get_capacity_factor(hourly, 0, { one: 0, two: 1, mix: 0.25 })
        assert.approximately(capacity_factor, 0.15, 1e-6)
    })

    it("should clamp datetime positions past the end of the range", () =>
    {
        const capacity_factor = get_capacity_factor(hourly, 1, { one: 1, two: 5, mix: 0.5 })
        assert.approximately(capacity_factor, 0.45, 1e-6)
    })

    it("should return zero when the cell is not in the array", () =>
    {
        expect(get_capacity_factor(hourly, -1, { one: 0, two: 1, mix: 0.5 })).equals(0)
    })
})
