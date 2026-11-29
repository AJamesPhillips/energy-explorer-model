import { DataArray } from "wikisim-core/data/values/DataArray"
import { DatetimeRange, get_datetime_as_string } from "wikisim-core/data/values/DatetimeRange"
import { HourlyDatetimeCoordinate } from "wikisim-core/data/values/HourlyDatetimeCoordinate"

import { d1258v8_parse_csv } from "../power_balance/d1258v8_parse_csv"


export type HourlyElectricalDemandArray = DataArray<number, [HourlyDatetimeCoordinate]>

export function parse_electrical_demand_csv(csv: string): HourlyElectricalDemandArray
{
    const metadata = parse_header(csv)

    const parsed_csv = d1258v8_parse_csv(csv, { ignore_rows: 1})
    const GW_values = parsed_csv.flat()

    validate_gw_values(GW_values)

    const datetime_range = new DatetimeRange({
        start: metadata.start_datetime,
        end_inc: metadata.end_inclusive_datetime,
        repeat_every: metadata.repeat_every,
    })

    return new DataArray({
        name: `${metadata.country} ${metadata.attribute}`,
        units: metadata.units,
        coords: [new HourlyDatetimeCoordinate(datetime_range.get_entries().map(get_datetime_as_string))],
        values: GW_values,
    })
}


interface Metadata
{
    country: string
    attribute: string
    units: string
    start_datetime: Date
    end_inclusive_datetime: Date
    repeat_every: "hour"
}
function parse_header(csv: string): Metadata
{
    const first_line = csv.split("\n")[0]!
    const metadata = first_line.replace(/#\s*/, "").split(",").reduce((acc, kv) =>
    {
        const [key, value] = kv.split("=")
        acc[key?.trim() || ""] = value?.trim() || ""
        return acc
    }, {} as Record<string, string>)

    if (!metadata["country"]) throw new Error("Missing country in CSV metadata")
    if (!metadata["attribute"]) throw new Error("Missing attribute in CSV metadata")

    if (!metadata["units"]) throw new Error("Missing units in CSV metadata")
    const units = metadata["units"]
    if (units !== "GW") throw new Error(`Only 'GW' units are supported but got "${units}"`)

    if (!metadata["start_datetime"] || !metadata["end_inclusive_datetime"])
    {
        throw new Error("Missing start_datetime or end_inclusive_datetime in CSV metadata")
    }
    const start_datetime = new Date(metadata["start_datetime"])
    const end_inclusive_datetime = new Date(metadata["end_inclusive_datetime"])

    if (!metadata["repeat_every"]) throw new Error("Missing repeat_every in CSV metadata")
    const repeat_every = metadata["repeat_every"]
    if (repeat_every !== "hour") throw new Error(`Only 'hour' repeat_every is supported but got "${repeat_every}"`)

    return {
        country: metadata["country"],
        attribute: metadata["attribute"],
        units,
        start_datetime,
        end_inclusive_datetime,
        repeat_every,
    }
}


function validate_gw_values(values: unknown[]): asserts values is number[]
{
    if (values.some(value => typeof value !== "number"))
    {
        throw new Error("Invalid value in CSV: all values must be numbers")
    }
}
