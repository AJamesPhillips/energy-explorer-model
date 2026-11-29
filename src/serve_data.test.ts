import { expect } from "chai"
import { get } from "node:http"

import { start_data_server } from "./serve_data"


describe("start_data_server", () =>
{
    it("should serve files from the data folder with a content type", async () =>
    {
        const server = await start_data_server()
        try
        {
            const response = await fetch(`${server.base_url}power_demand/uk/2018_hourly_demand_GW.csv`)

            expect(response.status).equals(200)
            expect(response.headers.get("content-type")).contains("text/csv")
        }
        finally
        {
            await server.close()
        }
    })

    it("should return 404 for files which do not exist", async () =>
    {
        const server = await start_data_server()
        try
        {
            const response = await fetch(`${server.base_url}power_demand/uk/does_not_exist.csv`)

            expect(response.status).equals(404)
        }
        finally
        {
            await server.close()
        }
    })

    it("should not serve files outside the data folder", async () =>
    {
        const server = await start_data_server()
        try
        {
            // fetch() normalises "..", so send the encoded traversal with a raw HTTP request
            const status = await raw_get_status(server.base_url, "%2e%2e%2fpackage.json")

            expect(status).equals(403)
        }
        finally
        {
            await server.close()
        }
    })
})


function raw_get_status(base_url: string, encoded_path: string): Promise<number | undefined>
{
    const url = new URL(base_url)
    return new Promise((resolve, reject) =>
    {
        get({ host: url.hostname, port: url.port, path: `${url.pathname}${encoded_path}` }, response =>
        {
            response.resume()
            resolve(response.statusCode)
        }).on("error", reject)
    })
}
