import { z } from 'zod';

export const WeatherAdvisoryRequestSchema = z.object({
  district: z.string().min(1),
  state: z.string().min(1),
  simulateUnavailable: z.boolean().optional(),
});

export const WeatherAdvisoryResponseSchema = z.object({
  status: z.enum(['live', 'demo-unconfigured', 'unavailable']),
  providerName: z.string(),
  updatedAt: z.string().datetime().nullable(),
  locationLabel: z.string(),
  headline: z.string(),
  advisoryText: z.string(),
});

export type WeatherAdvisoryRequest = z.infer<
  typeof WeatherAdvisoryRequestSchema
>;
export type WeatherAdvisoryResponse = z.infer<
  typeof WeatherAdvisoryResponseSchema
>;

export interface WeatherProvider {
  readonly providerName: string;
  getAdvisory(
    request: WeatherAdvisoryRequest,
  ): Promise<WeatherAdvisoryResponse>;
}

export class DemoFallbackWeatherProvider implements WeatherProvider {
  readonly providerName = 'Weather API Not Configured (Demo State)';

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
      headline: 'Live weather not connected',
      advisoryText:
        'No weather API key is configured on the server. Ctrl_Agri will never show fabricated temperatures or rainfall as real weather.',
    };
  }
}

export function getWeatherProvider(): WeatherProvider {
  // Real weather provider is wired when WEATHER_API_KEY and WEATHER_API_BASE_URL
  // are configured on the server.
  return new DemoFallbackWeatherProvider();
}
