import { DataArray } from "wikisim-core/data/values/DataArray"
import { H3CellIdCoordinate } from "wikisim-core/data/values/H3CellIdCoordinate"
import { HourlyDatetimeCoordinate } from "wikisim-core/data/values/HourlyDatetimeCoordinate"
import { clamp } from "wikisim-core/utils/clamp"
import { fetch_data } from "../fetch"


export interface IndicesMix
{
    one: number
    two: number
    mix: number
}

export type HourlyCapacityFactorArray = DataArray<number, [HourlyDatetimeCoordinate, H3CellIdCoordinate<"h3_cell_id">]>
export type AverageCapacityFactorArray = DataArray<number, [H3CellIdCoordinate<"h3_cell_id">]>


export function load_capacity_factor_data(data_path: string, name: string): Promise<HourlyCapacityFactorArray>
{
    return fetch_data(data_path, response =>
    {
        return response.text().then(csv_text =>
            parse_csv_text_as_capacity_factor_data(csv_text, name, data_path)
        )
    })
}


function parse_csv_text_as_capacity_factor_data(csv_text: string, name: string, log_data_path?: string): HourlyCapacityFactorArray
{
    const all_lines = csv_text.split("\n")
        .map(line => line.trim())
        .filter(line => line.length > 0)

    while (all_lines[0]?.startsWith("#"))
    {
        all_lines.shift()
    }
    const [header_line, ...data_lines] = all_lines
    if (header_line === undefined) throw new Error(`No header line found in capacity factor data: ${name}`)

    const h3_cell_ids = header_line.split(",").slice(1)
    const rows = data_lines.map(line => line.split(","))
    rows.forEach(row =>
    {
        if (row.length !== h3_cell_ids.length + 1)
        {
            throw new Error(`Expected ${h3_cell_ids.length} capacity factors but got ${row.length - 1} for date time: ${row[0]}`)
        }
    })

    if (log_data_path) console.log(`Loading ${rows.length} lines of capacity factor data for ${name} from ${log_data_path}`)
    const date_time_labels = rows.map(row => row[0]!)
    // Values are percentages, stored as fractions in row-major order: datetime then h3_cell_id
    const values = rows.flatMap(row => row.slice(1).map(percentage => parseInt(percentage) / 100))

    return new DataArray({
        name,
        units: "capacity factor (0 to 1)",
        coords: [
            new HourlyDatetimeCoordinate(date_time_labels),
            new H3CellIdCoordinate("h3_cell_id", h3_cell_ids)
        ],
        values,
    })
}


// Reads by position, so no label lookups happen per frame. The mix can point
// past the end of the range, so positions are clamped.
export function get_capacity_factor(
    array: HourlyCapacityFactorArray,
    cell_position: number,
    indices_mix: IndicesMix,
): number
{
    const timesteps_count = array.coords.datetime.labels.length
    if (cell_position < 0 || timesteps_count === 0) return 0

    const cf1 = array.get_at_index([clamp(indices_mix.one, 0, timesteps_count - 1), cell_position])
    const cf2 = array.get_at_index([clamp(indices_mix.two, 0, timesteps_count - 1), cell_position])
    return cf1 * (1 - indices_mix.mix) + cf2 * indices_mix.mix
}


export function average_capacity_factor(hourly: HourlyCapacityFactorArray, name: string): AverageCapacityFactorArray
{
    const h3_cell_id_coord = hourly.coords.h3_cell_id
    const annual_values = h3_cell_id_coord.labels.map(h3_cell_id =>
    {
        const values = hourly.get({ h3_cell_id })
        return values.reduce((sum, value) => sum + value, 0) / values.length
    })

    return new DataArray({ name, units: hourly.units, coords: [h3_cell_id_coord], values: annual_values })
}


export const FOR_TESTS = { parse_csv_text_as_capacity_factor_data }
