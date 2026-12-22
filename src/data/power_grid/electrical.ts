import { fetch_text } from "../fetch"
import { CellularElectricalGrid, DistributionGridConfig } from "../power_balance/interface"
import { latlon_to_from_cell_h3r4 } from "../power_balance/latlon_to_from_cell"
import { modify_grid } from "../power_balance/modify_grid"
import { parse_cellular_grid_csv_data } from "../power_balance/parse_data"
import { PairedId, paired_h3r4_cell_id } from "../utils/h3_cell_pairs"


interface ConnectionInfo
{
    paired_id: PairedId
    num_lines: number
}
interface UKElectricalGrid
{
    h3r4_connections: Record<string, ConnectionInfo>
}

const h3r4_connections: Record<string, ConnectionInfo> = {}
const distribution_grid_config: DistributionGridConfig = {
    hop_capacity_MW: [],
}

export async function load_uk_electricity_grid(): Promise<UKElectricalGrid>
{
    let uk_grid: CellularElectricalGrid = parse_cellular_grid_csv_data({
        buses: await fetch_text("power_grid/uk/h3r4/buses.csv"),
        ac_lines: await fetch_text("power_grid/uk/h3r4/lines.csv"),
        dc_links: await fetch_text("power_grid/uk/h3r4/links.csv"),
    }, latlon_to_from_cell_h3r4.neighbour_cell_ids, distribution_grid_config)

    uk_grid = modify_grid(uk_grid)

    uk_grid.ac_lines.forEach(line =>
    {
        add_path_cell_ids_as_connections(line.path_cell_ids)
    })
    uk_grid.dc_links.forEach(link =>
    {
        add_path_cell_ids_as_connections(link.path_cell_ids)
    })

    return { h3r4_connections }
}

function add_path_cell_ids_as_connections(path_cell_ids: string[])
{
    for (let i = 0; i < path_cell_ids.length - 1; ++i)
    {
        const h3r4_id_a = path_cell_ids[i]!
        const h3r4_id_b = path_cell_ids[i + 1]!
        // const valid = h3r4_cells_are_adjacent(h3r4_id_a, h3r4_id_b)
        // if (!valid)
        // {
        //     console.error(`Invalid ELECTRICAL connection: ${h3r4_id_a} and ${h3r4_id_b} are not adjacent`)
        //     continue
        // }
        const paired_id = paired_h3r4_cell_id(h3r4_id_a, h3r4_id_b)
        if (h3r4_connections[paired_id.paired_id]) {
            h3r4_connections[paired_id.paired_id]!.num_lines += 1
            continue
        }
        h3r4_connections[paired_id.paired_id] = {
            paired_id,
            num_lines: 1,
        }
    }
}
