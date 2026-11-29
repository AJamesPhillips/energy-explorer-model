import { DataComponent } from "wikisim-core/data/interface"


export interface DataComponentExtended extends DataComponent
{
    computed_value: string | undefined
    multiple_versions: { latest_version: number } | undefined
}


export interface DataPoint
{
    value: number | undefined
    is_projected?: boolean
}


/** @deprecated superceded by IDatetimeRange from wikisim core */
export interface DatetimeRange
{
    start_datetime: Date
    /**
     * Inclusive end datetime.  For example if this represents something taking
     * place over a 24 hour period and which started at 2022-01-15 00:00 then
     * the end_datetime will be 2022-01-15 23:00
     */
    end_datetime: Date
    time_step: "hour"
}


// TODO: merge DataPoint and CapacityFactorData interfaces?
export interface DataSeriesOverTime<D> extends DatetimeRange
{
    data: D[]
}


// TODO: merge DataPoint and CapacityFactorData interfaces?
export interface CapacityFactorData extends DatetimeRange
{
    /** Format of date_time as YYYY-MM-DD HH:MM */
    date_time_to_index: Map<string, number>
    h3r4_cell_id_to_index: Map<string, number>
    /**
     * The data is stored in a 1D array, where the index is calculated as:
     * index = date_time_index * number_of_h3r4_cell_ids + h3r4_cell_id_index
     */
    get_capacity_factor(date_time_or_index: string | number, h3r4_cell_id_to_index: string | number): number | undefined
    /**
     * Data is a value from 0 to 0.99 of the capacity of the wind / solar PV
     * farm at each date time for each h3 cell id.
     */
    data: Float32Array
}
