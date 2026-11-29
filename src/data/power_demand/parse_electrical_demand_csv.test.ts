import { expect } from "chai"

import { deindent } from "wikisim-core/utils/deindent"

import { parse_electrical_demand_csv } from "./parse_electrical_demand_csv"


describe("parse_electrical_demand_csv", () =>
{
    it("parses CSV correctly", () =>
    {
        const csv = deindent(`
            # country=UK, attribute=electrical demand, units=GW, start_datetime=2018-01-01T00:00:00Z, end_inclusive_datetime=2018-01-01T03:00:00Z, repeat_every=hour
            1.0
            2.0
            3.0
            4.0
            `)
        const result = parse_electrical_demand_csv(csv)
        expect(result.values).deep.equals([1, 2, 3, 4])
    })
})
