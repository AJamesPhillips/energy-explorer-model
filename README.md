# Energy Explorer Model

A model to simulate the operation of a national energy system.  Used to explore
how different scenarios and plans affect supply, demand, storage, shortages and excess generation.

The code is TypeScript and uses the `wikisim-core` library (a git submodule in
[lib/wikisim-core](./lib/wikisim-core)) for its data classes.

## Repository layout

| Path                                    | Purpose                                                                                                                                |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [data/](./data)                         | Raw data files.  These will be copied into a public wiki (e.g. WikiSim). Large CSV and JSON files are tracked with Git LFS. |
| [src/data/](./src/data)                 | Loads data by URL, processes it into `wikisim-core` data classes, caches it and exposes it to clients.                                 |
| [src/model/](./src/model)               | `SimulationScenario` and `SimulationModel`. Runs simulations and exposes the results.                                                  |
| [src/scenarios/](./src/scenarios)       | Scenarios: the time and place slices of data a simulation runs over. e.g. UK 2026 2 weeks in summer, or Germany 2035-hot scenario      |
| [src/plans/](./src/plans)               | Plans: lists of `UserAction`s which change what actions are taken, e.g. what is built / decommissioned, or what policy is applied.     |
| [lib/wikisim-core/](./lib/wikisim-core) | Shared data classes such as `DatetimeRange`, `DataArray`, `Coordinates` and `DataSet`. Will be used to load data from WikiSim.         |

## Setup

```sh
git submodule update --init
pnpm install
```

Run the test suite with:

```sh
pnpm test
```

Run the demo ([src/demo.ts](./src/demo.ts)) with:

```sh
pnpm demo
```

Both the demo and the test suite start a small local server
([src/serve_data.ts](./src/serve_data.ts)) which serves the `data/` folder over
HTTP, so no separate server is needed.

## 1. Raw data store (`data/`)

The `data/` folder holds data files which have not yet been moved onto a public
wiki like [WikiSim.org](https://wikisim.org)

Current datasets include UK power demand, power plants, power grid
(buses, lines and links), land coverage, solar PV and wind turbine capacity,
and country boundaries.

`*.csv`, `*.json` and `*.geojson` files etc. are ignored by default and should
be committed using [`git lfs track <file>`](https://git-lfs.com/)
if they are larger than 1MB or if they will be edited often by adding new columns.

## 2. Data loading and processing (`src/data/`)

`src/data/` is responsible for turning raw data into the data classes that the
model uses:

* **Load** data by a path relative to the configured data source (see below).
* **Parse** it into the processed forms used by the model, using the classes
  from `wikisim-core`:
  * `DatetimeRange` for start, inclusive end and time step
  * `DataArray` for values indexed by one or more coordinates
  * `Coordinates` (for example `HourlyDatetimeCoordinate` and
    `H3CellIdCoordinate`)
  * `DataSet` for a group of arrays which share the same datetime range and
    coordinates
* **Cache** the processed data so that each source is loaded and parsed once.
* **Expose** the processed data to clients through a small, typed API.

Each dataset has its own folder, for example `src/data/power_demand/` or
`src/data/power_grid/`, containing its loader and parser.

### Configuring the data source

All loaders read through [src/data/fetch.ts](./src/data/fetch.ts), which
resolves paths against a single base URL. The host configures it once before
loading any scenario:

```ts
import { configure_data_source } from "./src/data/fetch"

configure_data_source({ base_url: "https://mysite.com/energy-sim/public/data/" })
```

`base_url` must be an absolute URL ending in `/`. Loaders then use paths such as
`power_demand/uk/2018_hourly_demand_GW.csv`, which resolve to
`https://mysite.com/energy-sim/public/data/power_demand/uk/2018_hourly_demand_GW.csv`.
The demo and tests point it at the local server in
[src/serve_data.ts](./src/serve_data.ts), which serves `data/` under `/data/`.

## 3. Model (`src/model/`)

The model consumes `wikisim-core` data classes and produces simulation outputs.

### SimulationScenario

A `SimulationScenario` is one instance of a time and spatial slice of the data.
It holds:

* `name`
* `datetime_range` (a `DatetimeRange`)
* `data`: the aligned `DataArray`s and `DataSet` for that slice, such as
  demand (GW), wind and solar capacity factors per [H3](https://h3geo.org/) or
  [IVEA7H_Z7](https://dggal.org/web/) cell, and the initial
  power plants and demand share per [H3](https://h3geo.org/) cell

A scenario checks that all its data arrays are aligned to the scenario's
datetime range (a mismatch will be caught by the scenario).

### SimulationModel

A `SimulationModel` is created from a `SimulationScenario` and a list of
`UserAction`s (a plan). It:

* applies the user actions to a copy of the scenario's initial state e.g. power plants, demand share, etc.
* evolves the system hour by hour over the scenario's datetime range
* calculates the metrics for the run like the total energy met or shortage, and uses those metrics to compute a score.

The model is also the read interface for clients. Once a model has run, a client
can use it to:

* get the data the run used (`scenario`, `scenario.data`, `capacity_factors`)
  to draw graphs and maps for that scenario.
* get the simulation results (`state`, `timesteps`, `score`, and `to_csv()`),

`add_user_action` returns a new model with the action applied and the simulation
re-run, so that the original model is not changed.

## 4. Tests

Tests are written with Mocha and Chai and live next to the code they test as
`*.test.ts` files. The Mocha configuration in
[.mocharc.cjs](./.mocharc.cjs) runs all of `src/**/*.test.ts`.

Tests cover:

* **Data fetching and processing** (`src/data/`): that data loads from a URL
  or path, is parsed into the expected `wikisim-core` classes with the right
  datetime range and coordinates, and that the cache returns the same processed
  data without reloading it.
* **SimulationScenario** ([SimulationScenario.test.ts](./src/model/SimulationScenario.test.ts)):
  that the datetime range and data arrays are aligned, and that misaligned data
  is rejected.
* **SimulationModel** ([SimulationModel.test.ts](./src/model/SimulationModel.test.ts)):
  that the simulation runs over the scenario's datetime range, that user actions
  change the built capacity and that the original model is unchanged, and that
  storage, shortage and excess are calculated correctly.

## 5. Scenarios and plans

### Scenarios (`src/scenarios/`)

A scenario is a named time and place slice of the data. For example:

* **UK, 2 weeks in summer 2026**: 1 June to 15 June 2026 (inclusive), hourly,
  for the whole of the UK. The demand profile is taken from 2018 and the
  wind and solar capacity factors from 2019, aligned to the 2026 dates. See
  [uk_2019_summer_2wks.ts](./src/scenarios/uk_2019_summer_2wks.ts).

More scenarios (for example winter weeks, or other regions) can be added as
new files in `src/scenarios/`.

### Plans (`src/plans/`)

A plan is a list of `UserAction`s which change what is built in the scenario.
Each plan can be run against any scenario. For example:

* **No plan** ([index.ts](./src/plans/index.ts), `no_plan`): no changes, so the
  run shows the current system.
* **Current government policies**: the build-out in the government's current
  plans.
* **Opposition party plans**: the build-out in an opposition party's plans.

Running the same scenario with different plans allows the plans to be compared
on the same data.
