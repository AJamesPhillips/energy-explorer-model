import { readFile } from "node:fs/promises"
import { createServer, IncomingMessage, Server, ServerResponse } from "node:http"
import { AddressInfo } from "node:net"
import { extname, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"


const PREFIX = "/data/"
const DATA_ROOT = resolve(fileURLToPath(new URL("../.." + PREFIX, import.meta.url)))

const CONTENT_TYPES: Record<string, string> = {
    ".csv": "text/csv; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".geojson": "application/geo+json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".png": "image/png",
}


export interface DataServer
{
    /** Absolute URL of the served data folder, ready for `configure_data_source`. */
    base_url: string
    close(): Promise<void>
}

/**
 * Serves the repo's `data/` folder over HTTP on an ephemeral localhost port,
 * mirroring how a real host would expose it under a path such as `/energy-sim/public/data/`.
 */
let promised_server: Promise<DataServer> | undefined
export function start_data_server(): Promise<DataServer>
{
    if (promised_server) return promised_server

    const server = createServer(handle_request)

    promised_server = new Promise((resolve_promise, reject) =>
    {
        server.once("error", reject)
        server.listen(0, "127.0.0.1", () =>
        {
            const { port } = server.address() as AddressInfo
            resolve_promise({
                base_url: `http://127.0.0.1:${port}${PREFIX}`,
                close: () => close_server(server),
            })
        })
    })

    return promised_server
}


function close_server(server: Server): Promise<void>
{
    return new Promise((resolve_promise, reject) =>
    {
        server.close(error => error ? reject(error) : resolve_promise())
    })
}


async function handle_request(request: IncomingMessage, response: ServerResponse): Promise<void>
{
    if (request.method !== "GET" && request.method !== "HEAD")
    {
        return send(response, 405, "Method not allowed")
    }

    const { pathname } = new URL(request.url ?? "/", "http://localhost")
    if (!pathname.startsWith(PREFIX))
    {
        return send(response, 404, "Not found")
    }

    let relative_path: string
    try
    {
        relative_path = decodeURIComponent(pathname.slice(PREFIX.length))
    }
    catch
    {
        return send(response, 400, "Bad request")
    }

    const file_path = resolve(DATA_ROOT, relative_path)
    if (!file_path.startsWith(DATA_ROOT + sep))
    {
        return send(response, 403, "Forbidden")
    }

    let body: Buffer
    try
    {
        body = await readFile(file_path)
    }
    catch (error)
    {
        const code = (error as NodeJS.ErrnoException).code
        if (code === "ENOENT" || code === "EISDIR")
        {
            return send(response, 404, "Not found")
        }
        return send(response, 500, "Internal server error")
    }

    response.writeHead(200, {
        "Content-Type": CONTENT_TYPES[extname(file_path).toLowerCase()] ?? "application/octet-stream",
        "Content-Length": body.length,
        "Access-Control-Allow-Origin": "*",
    })
    response.end(request.method === "HEAD" ? undefined : body)
}


function send(response: ServerResponse, status: number, message: string)
{
    response.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "Access-Control-Allow-Origin": "*" })
    response.end(message)
}
