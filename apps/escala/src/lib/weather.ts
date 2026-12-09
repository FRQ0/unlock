'use client';
import { useEffect, useState } from 'react';

export interface DayForecast {
  date: string;
  tmax: number;
  rain: number;
  code: number;
}

export interface Forecast {
  source: 'open-meteo' | 'indisponivel';
  days: Record<string, DayForecast>;
}

const cache = new Map<string, Forecast>();

/** Previsão de 16 dias da Open-Meteo (grátis, sem chave). */
export async function fetchForecast(lat: number, lon: number): Promise<Forecast> {
  const k = `${lat},${lon}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,precipitation_probability_max,weather_code&timezone=America%2FSao_Paulo&forecast_days=16`;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(String(res.status));
    const j = await res.json();
    const days: Record<string, DayForecast> = {};
    (j.daily.time as string[]).forEach((date, i) => {
      days[date] = {
        date,
        tmax: Math.round(j.daily.temperature_2m_max[i]),
        rain: j.daily.precipitation_probability_max?.[i] ?? 0,
        code: j.daily.weather_code?.[i] ?? 0,
      };
    });
    const f: Forecast = { source: 'open-meteo', days };
    cache.set(k, f);
    return f;
  } catch {
    return { source: 'indisponivel', days: {} };
  }
}

export function useForecast(lat: number, lon: number) {
  const [f, setF] = useState<Forecast | null>(null);
  useEffect(() => {
    let alive = true;
    fetchForecast(lat, lon).then((x) => alive && setF(x));
    return () => {
      alive = false;
    };
  }, [lat, lon]);
  return f;
}

export function weatherIcon(code: number, tmax: number): string {
  if (code >= 95) return '⛈';
  if (code >= 61) return '🌧';
  if (code >= 51) return '🌦';
  if (code >= 3) return '☁';
  if (code >= 1) return tmax >= 30 ? '🌤' : '⛅';
  return '☀';
}
