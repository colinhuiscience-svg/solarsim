# SolarSim weather sources

SolarSim uses fixed, server-side Open-Meteo endpoints; the browser cannot provide a weather URL or credentials.

- Forecast API: https://open-meteo.com/en/docs — `/v1/forecast` accepts WGS84 latitude/longitude, ISO start/end dates, `timezone=auto`, and hourly temperature, humidity, wind, precipitation, cloud cover, weather code, shortwave radiation, direct normal irradiance, and diffuse radiation. The documented forecast range is up to 16 days.
- Historical Weather API: https://open-meteo.com/en/docs/historical-weather-api — `/v1/archive` provides observation-backed reanalysis from 1940 onward, including the same relevant hourly surface and radiation variables.
- NASA POWER Daily API reference: https://power.larc.nasa.gov/docs/services/api/temporal/daily/ — an independent global solar/meteorology source documented for later daily cross-checks. It is recorded here as a reference, not called by the current bounded hourly adapter.

Implementation decisions:

1. Forecast/archive selection is made on the server from the requested date and current UTC date. The client cannot redirect the request to another host.
2. A weather request is capped at 30 calendar days and 720 hourly records. Long SolarSim horizons use the selected date as a representative weather window and expose `windowCapped: true`.
3. Forecast coverage is limited to the documented 16-day forward window. Dates outside available archive/forecast coverage return a structured `fallback` response; SolarSim keeps its selected educational weather model rather than fabricating a forecast.
4. External requests use a short connect/read timeout and return sanitized errors. No WebODM token or authorization header is used in weather requests.
5. WebODM terrain/geometry remains separate and authoritative for mapped bounds, terrain grid, and site estimates. Weather is paired as a separate `weather` object in the site model.
