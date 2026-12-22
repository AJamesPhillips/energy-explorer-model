let base_path_or_url: string | undefined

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
export function configure_data_source(args: { base_path_or_url: string }): void
{
    base_path_or_url = args.base_path_or_url

    if (base_path_or_url.startsWith("/"))
    {
        console.log(`base_path_or_url starts with "/": ${base_path_or_url}.  Would suggest configuring it as a relative path like "data/" instead to allow for easier deployment on different hosts / host directories.`)
    }

    // If it's a URL, parse it and check it's valid
    try
    {
        const parsed = new URL(base_path_or_url)
        base_path_or_url = parsed.href
    }
    catch
    {
        // Assume it is a relative path and leave it as is
    }

    if (!base_path_or_url.endsWith("/"))
    {
        throw new Error(`base_path_or_url must be a path or an absolute URL ending with "/" but got "${base_path_or_url}"`)
    }
}


export function get_data_source_url(path: string): string
{
    if (base_path_or_url === undefined)
    {
        throw new Error("Data source not configured: call configure_data_source() first")
    }

    if (path.startsWith("/"))
    {
        throw new Error(`Data path must be relative to the data source ${base_path_or_url} but got "${path}"`)
    }
    return base_path_or_url + path
}


// Keyed by full URL so that reconfiguring the data source never returns stale data.
const cache = new Map<string, Promise<unknown>>()

export async function load_data<T>(path: string, parse: (response: Response) => Promise<T>): Promise<T>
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


export function load_json(path: string): Promise<unknown>
{
    return load_data(path, response => response.json())
}


export function load_text(path: string): Promise<string>
{
    return load_data(path, response => response.text())
}
