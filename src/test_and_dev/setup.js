// Ensures test suite will fail when a test throws an async error

import { configure_data_source } from "../data/fetch"
import { start_data_server } from "./serve_data"

process.on("unhandledRejection", (err) =>
{
    throw err
})

process.on("uncaughtException", (err) =>
{
    throw err
})

// Root hooks, one data server for the whole run, so every loader reads over HTTP as in the demo.
let data_server

export const mochaHooks = {
    async beforeAll()
    {
        data_server = await start_data_server()
        configure_data_source({ base_path_or_url: data_server.base_url })
    },
    async afterAll()
    {
        await data_server?.close()
    },
}
