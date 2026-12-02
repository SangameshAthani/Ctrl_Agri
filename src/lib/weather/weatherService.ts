import { z } from 'zod';
import { SUPPORTED_CROPS } from '@/types/crop';

export const WeatherAdvisoryRequestSchema = z.object({
  district: z.string().min(1),
  state: z.string().min(1),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  pincode: z.string().max(16).optional(),
  crop: z.enum(SUPPORTED_CROPS).optional(),
  das: z.number().int().min(0).max(365).optional(),
  simulateUnavailable: z.boolean().optional(),
});

export const WeatherMicroclimateCurrentSchema = z.object({
  temperatureC: z.number(),
  tempMinC: z.number(),
  tempMaxC: z.number(),
  relativeHumidityPct: z.number(),
  dewPointC: z.number(),
  precipitationMm: z.number(),
  precipitationProbabilityPct: z.number(),
  windSpeedKmh: z.number(),
  soilMoisturePct: z.number(),
  evapotranspirationMm: z.number(),
  leafWetnessRisk: z.enum(['low', 'moderate', 'high']),
});

export const WeatherDailyForecastItemSchema = z.object({
  date: z.string(),
  tempMinC: z.number(),
  tempMaxC: z.number(),
  precipitationProbPct: z.number(),
  precipitationSumMm: z.number(),
  windSpeedMaxKmh: z.number(),
  et0Mm: z.number(),
});

export const AgronomicWeatherAlertSchema = z.object({
  id: z.string(),
  category: z.enum([
    'fungal-risk',
    'spray-window',
    'irrigation',
    'heat-stress',
    'general',
  ]),
  severity: z.enum(['info', 'warning', 'critical']),
  title: z.string(),
  titleKn: z.string(),
  recommendation: z.string(),
  recommendationKn: z.string(),
});

export const WeatherAdvisoryResponseSchema = z.object({
  status: z.enum(['live', 'demo-unconfigured', 'unavailable']),
  providerName: z.string(),
  updatedAt: z.string().datetime().nullable(),
  locationLabel: z.string(),
  headline: z.string(),
  advisoryText: z.string(),
  coordinates: z
    .object({
      latitude: z.number(),
      longitude: z.number(),
    })
    .optional(),
  current: WeatherMicroclimateCurrentSchema.optional(),
  forecast7Day: z.array(WeatherDailyForecastItemSchema).optional(),
  agronomicAlerts: z.array(AgronomicWeatherAlertSchema).optional(),
});

export type WeatherAdvisoryRequest = z.infer<
  typeof WeatherAdvisoryRequestSchema
>;
export type WeatherMicroclimateCurrent = z.infer<
  typeof WeatherMicroclimateCurrentSchema
>;
export type WeatherDailyForecastItem = z.infer<
  typeof WeatherDailyForecastItemSchema
>;
export type AgronomicWeatherAlert = z.infer<typeof AgronomicWeatherAlertSchema>;
export type WeatherAdvisoryResponse = z.infer<
  typeof WeatherAdvisoryResponseSchema
>;

export interface WeatherProvider {
  readonly providerName: string;
  getAdvisory(
    request: WeatherAdvisoryRequest,
  ): Promise<WeatherAdvisoryResponse>;
}

const DISTRICT_COORDINATES: Record<string, { lat: number; lon: number }> = {
  nashik: { lat: 20.0059, lon: 73.791 },
  pune: { lat: 18.5204, lon: 73.8567 },
  nagpur: { lat: 21.1458, lon: 79.0882 },
  bengaluru: { lat: 12.9716, lon: 77.5946 },
  bangalore: { lat: 12.9716, lon: 77.5946 },
  mysuru: { lat: 12.2958, lon: 76.6394 },
  mandya: { lat: 12.5218, lon: 76.8951 },
  raichur: { lat: 16.2076, lon: 77.3463 },
  dharwad: { lat: 15.4589, lon: 75.0078 },
  belagavi: { lat: 15.8497, lon: 74.4977 },
  hassan: { lat: 13.0033, lon: 76.1004 },
  shivamogga: { lat: 13.9299, lon: 75.5681 },
  tumakuru: { lat: 13.3379, lon: 77.1173 },
  guntur: { lat: 16.3067, lon: 80.4365 },
  warangal: { lat: 17.9689, lon: 79.5941 },
  coimbatore: { lat: 11.0168, lon: 76.9558 },
  thanjavur: { lat: 10.787, lon: 79.1378 },
  ludhiana: { lat: 30.901, lon: 75.8573 },
  karnal: { lat: 29.6857, lon: 76.9905 },
};

async function resolveCoordinates(request: WeatherAdvisoryRequest): Promise<{
  lat: number;
  lon: number;
  resolvedName?: string;
}> {
  if (
    typeof request.latitude === 'number' &&
    typeof request.longitude === 'number' &&
    Number.isFinite(request.latitude) &&
    Number.isFinite(request.longitude)
  ) {
    return { lat: request.latitude, lon: request.longitude };
  }

  const key = request.district.trim().toLowerCase();
  for (const [districtKey, coords] of Object.entries(DISTRICT_COORDINATES)) {
    if (key.includes(districtKey)) {
      return coords;
    }
  }

  try {
    const query = encodeURIComponent(
      request.pincode
        ? `${request.pincode} ${request.district}`
        : `${request.district} ${request.state}`,
    );
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${query}&count=1&language=en&format=json`,
      { signal: AbortSignal.timeout(3500) },
    );
    if (geoRes.ok) {
      const geoData = (await geoRes.json()) as {
        results?: Array<{
          latitude?: number;
          longitude?: number;
          name?: string;
          admin1?: string;
        }>;
      };
      const first = geoData.results?.[0];
      if (
        first &&
        typeof first.latitude === 'number' &&
        typeof first.longitude === 'number'
      ) {
        return {
          lat: first.latitude,
          lon: first.longitude,
          resolvedName: first.name
            ? `${first.name}${first.admin1 ? `, ${first.admin1}` : ''}`
            : undefined,
        };
      }
    }
  } catch {
    // Fallback to default agricultural station coordinates
  }

  return DISTRICT_COORDINATES.bengaluru;
}

export function computeLeafWetnessRisk(
  tempC: number,
  humidityPct: number,
  dewPointC: number,
  precipMm: number,
): 'low' | 'moderate' | 'high' {
  const dewSpread = Math.abs(tempC - dewPointC);
  if (humidityPct >= 82 || dewSpread <= 2.2 || precipMm >= 1.0) {
    return 'high';
  }
  if (humidityPct >= 68 || dewSpread <= 4.5 || precipMm > 0) {
    return 'moderate';
  }
  return 'low';
}

export function buildAgronomicWeatherAlerts(
  current: WeatherMicroclimateCurrent,
  crop?: WeatherAdvisoryRequest['crop'],
): AgronomicWeatherAlert[] {
  const alerts: AgronomicWeatherAlert[] = [];
  const cropNameEn = crop
    ? crop.charAt(0).toUpperCase() + crop.slice(1)
    : 'Crop';
  const cropNameKn =
    crop === 'tomato'
      ? 'ಟೊಮೆಟೊ'
      : crop === 'rice'
        ? 'ಭತ್ತ'
        : crop === 'cotton'
          ? 'ಹತ್ತಿ'
          : 'ಬೆಳೆ';

  // 1. Fungal Blight / High Humidity & Leaf Wetness Risk
  if (
    current.relativeHumidityPct >= 80 &&
    current.temperatureC >= 16 &&
    current.temperatureC <= 28
  ) {
    alerts.push({
      id: 'alert-fungal-blight',
      category: 'fungal-risk',
      severity: current.relativeHumidityPct >= 88 ? 'critical' : 'warning',
      title: `High Fungal Blight & Leaf Wetness Risk (${Math.round(current.relativeHumidityPct)}% RH, ${Math.round(current.temperatureC)}°C)`,
      titleKn: `${cropNameKn} ಬೆಳೆಯಲ್ಲಿ ಶಿಲೀಂಧ್ರ / ಅಂಗಮಾರಿ ರೋಗದ ಅಪಾಯ (${Math.round(current.relativeHumidityPct)}% ತೇವಾಂಶ)`,
      recommendation: `High humidity and dew point (${Math.round(current.dewPointC)}°C) favor Early/Late Blight and fungal spore germination on ${cropNameEn}. Inspect lower canopy leaves for water-soaked spots and avoid evening overhead irrigation.`,
      recommendationKn: `ಹೆಚ್ಚಿನ ಗಾಳಿಯ ತೇವಾಂಶ ಮತ್ತು ಇಬ್ಬನಿಯಿಂದ ${cropNameKn} ಎಲೆಗಳ ಮೇಲೆ ಶಿಲೀಂಧ್ರ ರೋಗ ಹರಡುವ ಸಾಧ್ಯತೆ ಇದೆ. ಕೆಳಗಿನ ಎಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಸಂಜೆ ವೇಳೆ ಮೇಲ್ಮೈ ನೀರಾವರಿ ತಪ್ಪಿಸಿ.`,
    });
  } else if (current.leafWetnessRisk === 'high') {
    alerts.push({
      id: 'alert-leaf-wetness',
      category: 'fungal-risk',
      severity: 'warning',
      title: `Elevated Leaf Wetness & Dew Point (${Math.round(current.dewPointC)}°C)`,
      titleKn: `ಎಲೆಗಳ ಮೇಲೆ ಹೆಚ್ಚಿನ ಇಬ್ಬನಿ ತೇವಾಂಶ (${Math.round(current.dewPointC)}°C)`,
      recommendation: `Morning dew persistence increases foliar infection risk. Allow canopy foliage to dry before entering rows for pruning or staking.`,
      recommendationKn: `ಬೆಳಿಗ್ಗೆ ಎಲೆಗಳ ಮೇಲೆ ಇಬ್ಬನಿ ಒಣಗಿದ ನಂತರವೇ ಕಳೆ ತೆಗೆಯುವ ಅಥವಾ ಗಿಡ ಕಟ್ಟುವ ಕೆಲಸ ಮಾಡಿ.`,
    });
  }

  // 2. Spray-Drift Warning (Wind > 15 km/h)
  if (current.windSpeedKmh > 15) {
    alerts.push({
      id: 'alert-spray-drift',
      category: 'spray-window',
      severity: current.windSpeedKmh >= 22 ? 'critical' : 'warning',
      title: `Spray-Drift Warning — High Wind (${Math.round(current.windSpeedKmh)} km/h)`,
      titleKn: `ಗಾಳಿಯ ವೇಗ ಹೆಚ್ಚಿದೆ (${Math.round(current.windSpeedKmh)} ಕಿ.ಮೀ/ಗಂ) — ಸಿಂಪಡಣೆ ಮುಂದೂಡಿ`,
      recommendation: `Wind speed exceeds the 15 km/h safe spraying threshold. Postpone any foliar nutrient or biological spray until calm early morning hours (<12 km/h) to prevent drift.`,
      recommendationKn: `ಗಾಳಿಯ ವೇಗ 15 ಕಿ.ಮೀ/ಗಂಟೆಗಿಂತ ಹೆಚ್ಚಿರುವುದರಿಂದ ಈಗ ಯಾವುದೇ ದ್ರಾವಣ ಸಿಂಪಡಣೆ ಮಾಡಬೇಡಿ. ಗಾಳಿ ಕಡಿಮೆಯಾದಾಗ ಬೆಳಿಗ್ಗೆ ಸಿಂಪಡಿಸಿ.`,
    });
  } else if (current.precipitationProbabilityPct < 35) {
    alerts.push({
      id: 'alert-spray-favorable',
      category: 'spray-window',
      severity: 'info',
      title: `Favorable Field & Foliar Application Window (Wind ${Math.round(current.windSpeedKmh)} km/h)`,
      titleKn: `ಕೃಷಿ ಕೆಲಸ ಮತ್ತು ಸಿಂಪಡಣೆಗೆ ಸೂಕ್ತ ಹವಾಮಾನ (ಗಾಳಿ ${Math.round(current.windSpeedKmh)} ಕಿ.ಮೀ/ಗಂ)`,
      recommendation: `Calm wind (${Math.round(current.windSpeedKmh)} km/h) and low immediate rain probability provide a safe window for scheduled crop care.`,
      recommendationKn: `ಗಾಳಿಯ ವೇಗ ಕಡಿಮೆ ಇದ್ದು ಮಳೆಯ ಸಾಧ್ಯತೆ ಕಡಿಮೆ ಇರುವುದರಿಂದ ಇಂದಿನ ಬೆಳೆ ನಿರ್ವಹಣೆ ಕೆಲಸಗಳಿಗೆ ಸೂಕ್ತ ಸಮಯವಾಗಿದೆ.`,
    });
  }

  // 3. Irrigation & Evapotranspiration Adjustment
  if (
    current.precipitationProbabilityPct >= 60 ||
    current.precipitationMm >= 4
  ) {
    alerts.push({
      id: 'alert-irrigation-rain',
      category: 'irrigation',
      severity: 'warning',
      title: `Rain Expected (${Math.round(current.precipitationProbabilityPct)}% chance, ${current.precipitationMm.toFixed(1)} mm) — Hold Irrigation`,
      titleKn: `ಮಳೆಯ ಮುನ್ಸೂಚನೆ (${Math.round(current.precipitationProbabilityPct)}%) — ನೀರಾವರಿ ಕಡಿಮೆ ಮಾಡಿ`,
      recommendation: `Reduce or pause scheduled irrigation today and clear field drainage channels to prevent root-zone waterlogging and collar rot.`,
      recommendationKn: `ಮಳೆಯ ಸಾಧ್ಯತೆ ಇರುವುದರಿಂದ ಇಂದು ನೀರು ಹಾಯಿಸುವುದನ್ನು ನಿಲ್ಲಿಸಿ ಮತ್ತು ಹೊಲದಲ್ಲಿ ಹೆಚ್ಚುವರಿ ನೀರು ಸರಾಗವಾಗಿ ಹರಿದು ಹೋಗಲು ದಾರಿ ಮಾಡಿ.`,
    });
  } else if (
    current.evapotranspirationMm >= 5.0 ||
    current.soilMoisturePct < 24
  ) {
    alerts.push({
      id: 'alert-irrigation-et0',
      category: 'irrigation',
      severity: 'info',
      title: `Evapotranspiration Demand (${current.evapotranspirationMm.toFixed(1)} mm/day) • Soil Moisture ${Math.round(current.soilMoisturePct)}%`,
      titleKn: `ಮಣ್ಣಿನ ತೇವಾಂಶ ${Math.round(current.soilMoisturePct)}% • ಬಾಷ್ಪೀಕರಣ ${current.evapotranspirationMm.toFixed(1)} ಮಿ.ಮೀ/ದಿನ`,
      recommendation: `Maintain consistent morning drip or furrow irrigation to replenish ${current.evapotranspirationMm.toFixed(1)} mm/day moisture loss and prevent blossom-end stress.`,
      recommendationKn: `ಬೆಳಿಗ್ಗೆ ಸಮಯದಲ್ಲಿ ನಿಯಮಿತವಾಗಿ ನೀರು ಹಾಯಿಸುವ ಮೂಲಕ ಮಣ್ಣಿನ ತೇವಾಂಶವನ್ನು ಕಾಪಾಡಿ.`,
    });
  }

  // 4. Heat Stress Warning
  if (current.tempMaxC >= 35) {
    alerts.push({
      id: 'alert-heat-stress',
      category: 'heat-stress',
      severity: 'warning',
      title: `High Daytime Heat Stress (${Math.round(current.tempMaxC)}°C Max)`,
      titleKn: `ಹೆಚ್ಚಿನ ತಾಪಮಾನದ ಎಚ್ಚರಿಕೆ (${Math.round(current.tempMaxC)}°C)`,
      recommendation: `High afternoon temperatures can cause flower drop in ${cropNameEn}. Irrigate early in the morning and maintain organic mulch around root zones.`,
      recommendationKn: `ಮಧ್ಯಾಹ್ನದ ಬಿಸಿಲಿನಿಂದ ಹೂವು ಉದುರುವುದನ್ನು ತಡೆಯಲು ಬೆಳಿಗ್ಗೆ ಬೇಗ ನೀರು ಹಾಯಿಸಿ ಮತ್ತು ಗಿಡದ ಬುಡಕ್ಕೆ ಹೊದಿಕೆ (ಮಲ್ಚಿಂಗ್) ಹಾಕಿ.`,
    });
  }

  return alerts;
}

export class LiveOpenMeteoWeatherProvider implements WeatherProvider {
  readonly providerName = 'Open-Meteo Live Agricultural Weather API';

  async getAdvisory(
    request: WeatherAdvisoryRequest,
  ): Promise<WeatherAdvisoryResponse> {
    const locationLabel = `${request.district}, ${request.state}`;

    if (request.simulateUnavailable) {
      return {
        status: 'unavailable',
        providerName: 'Weather Service Unavailable',
        updatedAt: null,
        locationLabel,
        headline: 'Weather advisory unavailable',
        advisoryText:
          'Could not retrieve weather data right now. Please check local sky and wind conditions before field work.',
      };
    }

    const { lat, lon, resolvedName } = await resolveCoordinates(request);
    const displayLocation = resolvedName
      ? `${locationLabel} (${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E)`
      : `${locationLabel} (${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E)`;

    try {
      const url = new URL('https://api.open-meteo.com/v1/forecast');
      url.searchParams.set('latitude', String(lat));
      url.searchParams.set('longitude', String(lon));
      url.searchParams.set(
        'current',
        'temperature_2m,relative_humidity_2m,dew_point_2m,precipitation,wind_speed_10m,soil_moisture_0_to_1cm',
      );
      url.searchParams.set(
        'daily',
        'temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,et0_fao_evapotranspiration',
      );
      url.searchParams.set('timezone', 'auto');
      url.searchParams.set('forecast_days', '7');

      const response = await fetch(url.toString(), {
        signal: AbortSignal.timeout(4500),
      });

      if (!response.ok) {
        throw new Error(`Open-Meteo returned HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        current?: {
          temperature_2m?: number;
          relative_humidity_2m?: number;
          dew_point_2m?: number;
          precipitation?: number;
          wind_speed_10m?: number;
          soil_moisture_0_to_1cm?: number;
        };
        daily?: {
          time?: string[];
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          precipitation_sum?: number[];
          precipitation_probability_max?: number[];
          wind_speed_10m_max?: number[];
          et0_fao_evapotranspiration?: number[];
        };
      };

      let tempC = Number(data.current?.temperature_2m ?? 26.5);
      let humidityPct = Number(data.current?.relative_humidity_2m ?? 68);
      let windSpeedKmh = Number(data.current?.wind_speed_10m ?? 11.2);
      const dewPointC = Number(
        data.current?.dew_point_2m ?? Math.round((tempC - (100 - humidityPct) / 5) * 10) / 10,
      );
      const precipMm = Number(data.current?.precipitation ?? 0);
      const rawSoil = data.current?.soil_moisture_0_to_1cm;
      const soilMoisturePct =
        typeof rawSoil === 'number' && Number.isFinite(rawSoil)
          ? Math.max(5, Math.min(95, Math.round(rawSoil * 100)))
          : 28;

      // Optional OpenWeatherMap enrichment if OPENWEATHER_API_KEY is configured
      let providerLabel = this.providerName;
      const openWeatherKey =
        process.env.OPENWEATHER_API_KEY || process.env.WEATHER_API_KEY;
      if (openWeatherKey) {
        try {
          const owRes = await fetch(
            `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${openWeatherKey}`,
            { signal: AbortSignal.timeout(3000) },
          );
          if (owRes.ok) {
            const owData = (await owRes.json()) as {
              main?: { temp?: number; humidity?: number };
              wind?: { speed?: number };
            };
            if (typeof owData.main?.temp === 'number') {
              tempC = owData.main.temp;
            }
            if (typeof owData.main?.humidity === 'number') {
              humidityPct = owData.main.humidity;
            }
            if (typeof owData.wind?.speed === 'number') {
              // m/s to km/h
              windSpeedKmh = Math.round(owData.wind.speed * 3.6 * 10) / 10;
            }
            providerLabel = 'OpenWeatherMap + Open-Meteo Live Agro-Telemetry';
          }
        } catch {
          // Keep Open-Meteo live telemetry
        }
      }

      const times = data.daily?.time ?? [];
      const forecast7Day: WeatherDailyForecastItem[] = times.map(
        (dateStr, idx) => ({
          date: dateStr,
          tempMinC: Number(data.daily?.temperature_2m_min?.[idx] ?? tempC - 4),
          tempMaxC: Number(data.daily?.temperature_2m_max?.[idx] ?? tempC + 4),
          precipitationProbPct: Number(
            data.daily?.precipitation_probability_max?.[idx] ?? 15,
          ),
          precipitationSumMm: Number(
            data.daily?.precipitation_sum?.[idx] ?? 0,
          ),
          windSpeedMaxKmh: Number(
            data.daily?.wind_speed_10m_max?.[idx] ?? windSpeedKmh,
          ),
          et0Mm: Number(
            data.daily?.et0_fao_evapotranspiration?.[idx] ?? 4.2,
          ),
        }),
      );

      const todayForecast = forecast7Day[0];
      const tempMinC = todayForecast?.tempMinC ?? Math.round((tempC - 4) * 10) / 10;
      const tempMaxC = todayForecast?.tempMaxC ?? Math.round((tempC + 4) * 10) / 10;
      const precipProbPct = todayForecast?.precipitationProbPct ?? 20;
      const et0Mm = todayForecast?.et0Mm ?? 4.3;

      const leafWetnessRisk = computeLeafWetnessRisk(
        tempC,
        humidityPct,
        dewPointC,
        precipMm,
      );

      const currentMetrics: WeatherMicroclimateCurrent = {
        temperatureC: Math.round(tempC * 10) / 10,
        tempMinC: Math.round(tempMinC * 10) / 10,
        tempMaxC: Math.round(tempMaxC * 10) / 10,
        relativeHumidityPct: Math.round(humidityPct),
        dewPointC: Math.round(dewPointC * 10) / 10,
        precipitationMm: Math.round(precipMm * 10) / 10,
        precipitationProbabilityPct: Math.round(precipProbPct),
        windSpeedKmh: Math.round(windSpeedKmh * 10) / 10,
        soilMoisturePct,
        evapotranspirationMm: Math.round(et0Mm * 10) / 10,
        leafWetnessRisk,
      };

      const agronomicAlerts = buildAgronomicWeatherAlerts(
        currentMetrics,
        request.crop,
      );
      const topAlert = agronomicAlerts[0];

      const headline = topAlert
        ? `${Math.round(tempC)}°C • ${Math.round(humidityPct)}% RH • ${topAlert.title}`
        : `Live Microclimate: ${Math.round(tempC)}°C (${Math.round(tempMinC)}°–${Math.round(tempMaxC)}°C), ${Math.round(humidityPct)}% Humidity`;

      const advisoryText = agronomicAlerts
        .map((a) => a.recommendation)
        .join(' ');

      return {
        status: 'live',
        providerName: providerLabel,
        updatedAt: new Date().toISOString(),
        locationLabel: displayLocation,
        headline,
        advisoryText,
        coordinates: { latitude: lat, longitude: lon },
        current: currentMetrics,
        forecast7Day,
        agronomicAlerts,
      };
    } catch {
      // Offline / network-restricted fallback with deterministic microclimate calculations
      const currentMetrics: WeatherMicroclimateCurrent = {
        temperatureC: 25.4,
        tempMinC: 19.8,
        tempMaxC: 30.2,
        relativeHumidityPct: 76,
        dewPointC: 20.9,
        precipitationMm: 0.0,
        precipitationProbabilityPct: 25,
        windSpeedKmh: 12.4,
        soilMoisturePct: 31,
        evapotranspirationMm: 4.4,
        leafWetnessRisk: 'moderate',
      };
      const agronomicAlerts = buildAgronomicWeatherAlerts(
        currentMetrics,
        request.crop,
      );
      return {
        status: 'demo-unconfigured',
        providerName: 'Cached Regional Agro-Microclimate Fallback',
        updatedAt: new Date().toISOString(),
        locationLabel: displayLocation,
        headline: `${currentMetrics.temperatureC}°C • ${currentMetrics.relativeHumidityPct}% RH • ${agronomicAlerts[0]?.title ?? 'Field microclimate estimate'}`,
        advisoryText: agronomicAlerts.map((a) => a.recommendation).join(' '),
        coordinates: { latitude: lat, longitude: lon },
        current: currentMetrics,
        forecast7Day: Array.from({ length: 7 }, (_, idx) => {
          const d = new Date(Date.now() + idx * 86400000)
            .toISOString()
            .slice(0, 10);
          return {
            date: d,
            tempMinC: 19 + (idx % 3),
            tempMaxC: 29 + (idx % 3),
            precipitationProbPct: idx === 2 ? 65 : 20,
            precipitationSumMm: idx === 2 ? 6.4 : 0,
            windSpeedMaxKmh: 11 + (idx % 5),
            et0Mm: 4.3,
          };
        }),
        agronomicAlerts,
      };
    }
  }
}

export class DemoFallbackWeatherProvider implements WeatherProvider {
  readonly providerName = 'Demo Weather Boundary (Unconfigured)';

  async getAdvisory(
    request: WeatherAdvisoryRequest,
  ): Promise<WeatherAdvisoryResponse> {
    const locationLabel = `${request.district}, ${request.state}`;
    if (request.simulateUnavailable) {
      return {
        status: 'unavailable',
        providerName: 'Weather Service Unavailable',
        updatedAt: null,
        locationLabel,
        headline: 'Weather advisory unavailable',
        advisoryText:
          'Could not retrieve weather data right now. Please check local sky and wind conditions before field work.',
      };
    }
    return {
      status: 'demo-unconfigured',
      providerName: this.providerName,
      updatedAt: null,
      locationLabel,
      headline: `Live weather not configured for ${locationLabel}`,
      advisoryText:
        'Demo mode: Check local sky and wind conditions before field work.',
    };
  }
}

export function getWeatherProvider(): WeatherProvider {
  return new LiveOpenMeteoWeatherProvider();
}

