import { geoMercator } from "d3-geo"
import { cellToLatLng } from "h3-js"

import type { ILatLon } from "wikisim-core/data/values/LatLon"


export interface XY { x: number, y: number }


const UK_SCREEN_POINT_FUDGE =
{
    x: 200,
    y: -1210,
}
// Projection similar to H3Map for consistent sizing/position
// const W = window.innerWidth
// const H = window.innerHeight
// const LON_SPAN_DEG = 22
const scale = 1000 // (W * 40) / (LON_SPAN_DEG * Math.PI)
// let projection: BasicProjection | undefined = undefined
type BasicProjection = (lat_lon: ILatLon) => (XY | null)
let projection: BasicProjection | undefined = undefined
export function get_projection(): BasicProjection
{
    if (projection) return projection
    const core_projection = geoMercator()
        // .center([-2, 56.5])
        .scale(scale)
        // Default for translate is 480, 250.  We change this based on numbers from
        // UK_SCREEN_POINT_FUDGE which are based on running the compute_bounds
        // function inside build_geoms and then adjusting until the EEZ looked
        // like it was in the right place.
        .translate([480 - UK_SCREEN_POINT_FUDGE.x, 250 - UK_SCREEN_POINT_FUDGE.y])
        // Does not yet perform the inversion of Y from screen to Cartesian coordinates
        // .reflectY(true)

    projection = ({ lon, lat }: ILatLon) =>
    {
        const xy = core_projection([lon, lat])
        if (!xy) return null
        return { x: xy[0], y: xy[1] }
    }

    return projection
}


export function latlon_tuple_to_obj([lat, lon]: [number, number]): ILatLon
{
    return { lat, lon }
}


export function cell_to_xy(cell: string): XY | null
{
    const lat_lon = cellToLatLng(cell)
    const projection = get_projection()
    return projection(latlon_tuple_to_obj(lat_lon))
}


export function cells_to_xy(cell: string[]): Map<string, XY>
{
    const projection = get_projection()
    const cell_to_xy: Map<string, XY> = new Map()
    cell.forEach(cell_id =>
    {
        const lat_lon = cellToLatLng(cell_id)
        const xy = projection(latlon_tuple_to_obj(lat_lon))
        if (!xy) return
        cell_to_xy.set(cell_id, xy)
    })
    return cell_to_xy
}
