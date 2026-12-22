import { fetch_data } from "../../fetch"


export async function get_uk_land_coverage_by_h3r5()
{
    const gb = await process_land_coverage("land_coverage/gb_filtered_dominant_land_coverage_h3_r5.json")
    const ni = await process_land_coverage("land_coverage/ni_filtered_dominant_land_coverage_h3_r5.json")

    return [...gb, ...ni]
}


interface RawLandH3Cell
{
    h3_cell_id: string
    dominant_type: SimplifiedLandAreaType
    cumulative_percentage: number
    suburban_cumulative_percentage: number
    urban_cumulative_percentage: number
}
export interface LandH3Cell
{
    h3h5_id: string
    type: SimplifiedLandAreaType
}
async function process_land_coverage(data_path: string): Promise<LandH3Cell[]>
{
    function destructure_parsed_json(parsed_json: unknown): LandH3Cell[]
    {
        return (parsed_json as RawLandH3Cell[]).map(e => ({
            h3h5_id: e.h3_cell_id,
            type: e.dominant_type
        }))
    }

    return fetch_data(data_path, response => response.json().then(destructure_parsed_json))
}

export type SimplifiedLandAreaType = (
    | "woodland"
    | "arable"
    | "grassland"
    | "wetland"
    | "rock"
    | "inland_water"
    | "urban"
    | "suburban"
)
export const SIMPLIFIED_LAND_AREA_TYPES: SimplifiedLandAreaType[] = [
    "woodland",
    "arable",
    "grassland",
    "wetland",
    "rock",
    "inland_water",
    "urban",
    "suburban"
]
export type SimplifiedLandAreaType2 = SimplifiedLandAreaType | (
    | "non_territory_land"
)

export type OffshoreAreaType = "shallow" | "deep" | "non_territory_sea"

export type LandOrSea = {
    type: "land"
    subtype: SimplifiedLandAreaType2
} | {
    type: "sea"
    subtype: OffshoreAreaType
}


export type LandOrSeaType = SimplifiedLandAreaType2 | OffshoreAreaType


export const land_or_sea_types: Record<LandOrSeaType, LandOrSea & { human_readable: string }> = {
    woodland:     { type: "land", subtype: "woodland",     human_readable: "Woodland" },
    arable:       { type: "land", subtype: "arable",       human_readable: "Arable" },
    grassland:    { type: "land", subtype: "grassland",    human_readable: "Grassland" },
    suburban:     { type: "land", subtype: "suburban",     human_readable: "Suburban" },
    urban:        { type: "land", subtype: "urban",        human_readable: "Urban" },
    rock:         { type: "land", subtype: "rock",         human_readable: "Rock" },
    wetland:      { type: "land", subtype: "wetland",      human_readable: "Wetland" },
    inland_water: { type: "land", subtype: "inland_water", human_readable: "Inland Water" },
    non_territory_land: { type: "land", subtype: "non_territory_land", human_readable: "Non-territory Land" },

    shallow: { type: "sea", subtype: "shallow", human_readable: "Shallow Sea" },
    deep:    { type: "sea", subtype: "deep",    human_readable: "Deep Sea" },
    non_territory_sea: { type: "sea", subtype: "non_territory_sea", human_readable: "Non-territory Sea" },
}
