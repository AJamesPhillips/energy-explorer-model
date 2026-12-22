let base_url: string | undefined

/**
 * Set once by the host (demo, tests, or an application embedding this repo).
 * `base_url` is the absolute URL of the data root, i.e. the folder containing
 * `power_demand/`, `power_grid/` etc.
 */
export function configure_data_source({ base_url: url }: { base_url: string }): void
{
    let parsed: URL | undefined
    try
    {
        parsed = new URL(url)
    }
    catch
    {
        parsed = undefined
    }

    if (!parsed || !url.endsWith("/"))
    {
        throw new Error(`base_url must be an absolute URL ending with "/" but got "${url}"`)
    }
    base_url = url
}


export function get_data_source_url(path: string): string
{
    if (base_url === undefined)
    {
        throw new Error("Data source not configured: call configure_data_source() first")
    }

    if (path.startsWith("/"))
    {
        throw new Error(`Data path must be relative to the data source ${base_url} but got "${path}"`)
    }
    return new URL(path, base_url).href
}


// Keyed by full URL so that reconfiguring the data source never returns stale data.
const cache = new Map<string, Promise<unknown>>()

export async function load_data<T>(path: string, parse: (text: string) => T): Promise<T>
{
    const url = get_data_source_url(path)
    let promise = cache.get(url) as Promise<T> | undefined
    if (!promise)
    {
        promise = fetch(url)
            .then(response =>
            {
                if (!response.ok) throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`)
                return response.text()
            })
            .then(parse)

        cache.set(url, promise)
    }
    return promise
}


export function load_text(path: string): Promise<string>
{
    return load_data(path, text => text)
}
