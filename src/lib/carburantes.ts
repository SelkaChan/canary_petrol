import { isTenerifeMunicipality } from './tenerife';
import type { FuelId, PriceCell, PriceSnapshot, Station } from './precios';

const PROVINCE_URL =
	'https://energia.serviciosmin.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/FiltroProvincia/38';

const CACHE_MS = 5 * 60 * 1000;

const EMPTY_PRICES: Record<FuelId, PriceCell> = {
	g95: { value: null, blend: null },
	g98: { value: null, blend: null },
	goa: { value: null, blend: null },
	gop: { value: null, blend: null },
};

type CacheEntry = {
	storedAt: number;
	snapshot: PriceSnapshot;
};

let cache: CacheEntry | null = null;

const MINISTRY_ERROR = 'No se ha podido consultar el ministerio. Inténtalo de nuevo en unos minutos.';

/** Prices loaded in the visitor's browser. The ministry does not answer requests from Vercel. */
export function clientSnapshot(): PriceSnapshot {
	return {
		updatedAt: '',
		fetchedAt: new Date().toISOString(),
		fromCache: false,
		stale: false,
		error: null,
		stations: [],
		clientFetch: true,
	};
}

export function fetchMinistryPrices(): Promise<PriceSnapshot> {
	return loadFromMinistry();
}

export async function getPrices(fresh = false): Promise<PriceSnapshot> {
	if (!fresh && cache && Date.now() - cache.storedAt < CACHE_MS) {
		return { ...cache.snapshot, fromCache: true, stale: false, error: null };
	}

	try {
		const snapshot = await loadFromMinistry();
		cache = { storedAt: Date.now(), snapshot };
		return snapshot;
	} catch (error) {
		console.error('Consulta al ministerio fallida:', error);
		if (cache) {
			return {
				...cache.snapshot,
				fromCache: true,
				stale: true,
				error: 'No se han podido actualizar los precios. Se muestran los últimos datos guardados.',
			};
		}
		return {
			updatedAt: '',
			fetchedAt: new Date().toISOString(),
			fromCache: false,
			stale: false,
			error: MINISTRY_ERROR,
			stations: [],
		};
	}
}

async function loadFromMinistry(): Promise<PriceSnapshot> {
	const response = await fetch(PROVINCE_URL, {
		headers: {
			Accept: 'application/json',
			...(typeof window === 'undefined' ? { 'User-Agent': 'precios-tenerife/1.0' } : {}),
		},
		signal: AbortSignal.timeout(20_000),
	});
	if (!response.ok) {
		throw new Error(`El ministerio ha respondido ${response.status}`);
	}

	const body = (await response.json()) as {
		Fecha?: unknown;
		ListaEESSPrecio?: unknown;
		ResultadoConsulta?: unknown;
	};
	const rows = asRows(body.ListaEESSPrecio);
	if (body.ResultadoConsulta && body.ResultadoConsulta !== 'OK' && rows.length === 0) {
		throw new Error('La consulta al ministerio no ha devuelto precios.');
	}

	return {
		updatedAt: typeof body.Fecha === 'string' ? body.Fecha : '',
		fetchedAt: new Date().toISOString(),
		fromCache: false,
		stale: false,
		error: null,
		stations: rows.flatMap((row, index) => {
			const station = toStation(row, index);
			return station ? [station] : [];
		}),
	};
}

function asRows(value: unknown): Record<string, unknown>[] {
	if (Array.isArray(value)) return value.filter(isRecord);
	if (isRecord(value)) return [value];
	return [];
}

function toStation(row: Record<string, unknown>, index: number): Station | null {
	const municipalityId = text(readField(row, 'IDMunicipio'));
	if (!isTenerifeMunicipality(municipalityId)) return null;

	const id = text(readField(row, 'IDEESS')) || `${municipalityId}-${index}`;
	const name = text(readField(row, 'Rótulo')) || 'Sin rótulo';

	return {
		id,
		name,
		address: text(readField(row, 'Dirección')),
		municipalityId,
		municipality: text(readField(row, 'Municipio')),
		schedule: text(readField(row, 'Horario')),
		latitude: parseSpanishNumber(readField(row, 'Latitud')),
		longitude: parseSpanishNumber(readField(row, 'Longitud (WGS84)')),
		prices: {
			...EMPTY_PRICES,
			g95: gasoline(row, 'Precio Gasolina 95 E5', 'Precio Gasolina 95 E10'),
			g98: gasoline(row, 'Precio Gasolina 98 E5', 'Precio Gasolina 98 E10'),
			goa: diesel(row, 'Precio Gasoleo A'),
			gop: diesel(row, 'Precio Gasoleo Premium'),
		},
	};
}

function gasoline(row: Record<string, unknown>, e5Key: string, e10Key: string): PriceCell {
	const e5 = parseSpanishNumber(readField(row, e5Key));
	if (e5 != null) return { value: e5, blend: 'E5' };
	const e10 = parseSpanishNumber(readField(row, e10Key));
	if (e10 != null) return { value: e10, blend: 'E10' };
	return { value: null, blend: null };
}

function diesel(row: Record<string, unknown>, key: string): PriceCell {
	return { value: parseSpanishNumber(readField(row, key)), blend: null };
}

function readField(row: Record<string, unknown>, name: string): unknown {
	if (name in row) return row[name];
	const encoded = name.replace(/ /g, '_x0020_').replace(/\(/g, '_x0028_').replace(/\)/g, '_x0029_');
	return row[encoded];
}

function parseSpanishNumber(value: unknown): number | null {
	if (typeof value === 'number') return Number.isFinite(value) ? value : null;
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	if (!trimmed) return null;
	const parsed = Number(trimmed.replace(',', '.'));
	return Number.isFinite(parsed) ? parsed : null;
}

function text(value: unknown): string {
	return typeof value === 'string' ? value.trim() : '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return !!value && typeof value === 'object' && !Array.isArray(value);
}
