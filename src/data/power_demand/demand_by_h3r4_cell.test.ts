import { expect } from "chai"
import { cellToChildren, latLngToCell } from "h3-js"

import type { LandH3Cell } from "../coverage_land/uk/data"
import { get_initial_proportional_demand_by_h3r4_cell } from "./demand_by_h3r4_cell"
import { SUBURBAN_DEMAND_MULTIPLIER, URBAN_DEMAND_MULTIPLIER } from "./relative_demand"


const london_h3r4_id = latLngToCell(51.5074, -0.1278, 4)
const glasgow_h3r4_id = latLngToCell(55.8642, -4.2528, 4)

function h3r5_child(parent_h3r4_id: string, index: number): string
{
    const child = cellToChildren(parent_h3r4_id, 5)[index]
    if (!child) throw new Error(`No child at index ${index} of ${parent_h3r4_id}`)
    return child
}


describe("get_initial_proportional_demand_by_h3r4_cell", () =>
{
    it("should weight urban and suburban cells by their demand multiplier, grouped by H3 R4 cell and divided by the total count", () =>
    {
        const cells: LandH3Cell[] = [
            { h3h5_id: h3r5_child(london_h3r4_id, 0), type: "urban" },
            { h3h5_id: h3r5_child(london_h3r4_id, 1), type: "urban" },
            { h3h5_id: h3r5_child(london_h3r4_id, 2), type: "suburban" },
            { h3h5_id: h3r5_child(glasgow_h3r4_id, 0), type: "suburban" },
        ]

        const result = get_initial_proportional_demand_by_h3r4_cell(cells)

        expect(Object.keys(result)).to.have.members([london_h3r4_id, glasgow_h3r4_id])
        expect(result[london_h3r4_id]! + result[glasgow_h3r4_id]!).to.be.closeTo(1, 1e-12)

        const total = 2 * URBAN_DEMAND_MULTIPLIER + 2 * SUBURBAN_DEMAND_MULTIPLIER
        expect(result[london_h3r4_id]).to.be.closeTo((2 * URBAN_DEMAND_MULTIPLIER + SUBURBAN_DEMAND_MULTIPLIER) / total, 1e-12)
        expect(result[glasgow_h3r4_id]).to.be.closeTo(SUBURBAN_DEMAND_MULTIPLIER / total, 1e-12)
    })


    it("should ignore cells which are neither urban nor suburban, in both the sum and the total count", () =>
    {
        const cells: LandH3Cell[] = [
            { h3h5_id: h3r5_child(london_h3r4_id, 0), type: "urban" },
            { h3h5_id: h3r5_child(london_h3r4_id, 1), type: "woodland" },
        ]

        const result = get_initial_proportional_demand_by_h3r4_cell(cells)

        expect(result).to.deep.equal({ [london_h3r4_id]: 1 })
    })


    it("should return an empty object when there are no urban or suburban cells", () =>
    {
        expect(get_initial_proportional_demand_by_h3r4_cell([])).to.deep.equal({})
        expect(get_initial_proportional_demand_by_h3r4_cell([
            { h3h5_id: h3r5_child(london_h3r4_id, 0), type: "woodland" },
        ])).to.deep.equal({})
    })
})
