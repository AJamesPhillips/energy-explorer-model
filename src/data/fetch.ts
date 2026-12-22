let base_uri: string | undefined

/**
 * Set once by the host (demo, tests, or an application embedding this repo).
 * `base_path` is the relative path to the data root,
 * e.g. `data/` on https://example.com/some/sim/v1/data/ where the application
 * is hosted at https://example.com/some/sim/v1/
 *
 * And when running in node it is a URL to
 * the data root being served from the local filesystem e.g.
 * http://localhost:5432/data/
 */
export function configure_data_source(args: { base_uri: string }): void
{
    base_uri = args.base_uri

    if (base_uri.startsWith("/"))
    {
        console.log(`base_uri starts with "/": ${base_uri}, instead if a relative path like "data/" is used it would allow you to change the host origin and path without needing to change this config.`)
    }

    // If it's a URL, parse it and check it's valid
    try
    {
        const parsed = new URL(base_uri)
        base_uri = parsed.href
    }
    catch
    {
        // Assume it is a relative path and leave it as is
    }

    if (!base_uri.endsWith("/"))
    {
        throw new Error(`base_uri must be a path or an absolute URL ending with "/" but got "${base_uri}"`)
    }
}


export function get_data_source_url(path: string): string
{
    if (base_uri === undefined)
    {
        throw new Error("Data source not configured: call configure_data_source() first")
    }

    if (path.startsWith("/"))
    {
        throw new Error(`Data path must be relative to the data source ${base_uri} but got "${path}"`)
    }
    return base_uri + path
}


// Keyed by full URL so that reconfiguring the data source never returns stale data.
const cache = new Map<string, Promise<unknown>>()

export async function fetch_data<T>(path: string, parse: (response: Response) => Promise<T>): Promise<T>
{
    const url = get_data_source_url(path)
    let promise = cache.get(url) as Promise<T> | undefined
    if (!promise)
    {
        promise = fetch(url)
            .then(response =>
            {
                if (!response.ok) throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`)
                return parse(response)
            })

        cache.set(url, promise)
    }
    return promise
}


export function fetch_json<T>(path: string): Promise<T>
{
    return fetch_data(path, response => response.json() as Promise<T>)
}


export function fetch_text(path: string): Promise<string>
{
    return fetch_data(path, response => response.text())
}
