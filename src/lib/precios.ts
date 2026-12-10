import { municipalityLabel } from './tenerife';

export const FUELS = [
	{ id: 'g95', label: 'Gasolina 95', sentence: 'gasolina 95', article: 'La', superlative: 'barata' },
	{ id: 'g98', label: 'Gasolina 98', sentence: 'gasolina 98', article: 'La', superlative: 'barata' },
	{ id: 'goa', label: 'Gasóleo A', sentence: 'gasóleo A', article: 'El', superlative: 'barato' },
	{ id: 'gop', label: 'Gasóleo premium', sentence: 'gasóleo premium', article: 'El', superlative: 'barato' },
] as const;

export type FuelId = (typeof FUELS)[number]['id'];

export type PriceCell = {
	value: number | null;
	blend: 'E5' | 'E10' | null;
};

export type Station = {
	id: string;
	name: string;
	address: string;
	municipalityId: string;
	municipality: string;
	schedule: string;
	latitude: number | null;
	longitude: number | null;
	prices: Record<FuelId, PriceCell>;
};

export type PriceSnapshot = {
	updatedAt: string;
	fetchedAt: string;
	fromCache: boolean;
	stale: boolean;
	error: string | null;
	stations: Station[];
	/** The page should ask the ministry from the browser. Vercel cannot reach that server. */
	clientFetch?: boolean;
};

const priceFormat = new Intl.NumberFormat('es-ES', {
	minimumFractionDigits: 3,
	maximumFractionDigits: 3,
});

export function fuelById(id: FuelId) {
	const fuel = FUELS.find((item) => item.id === id);
	if (!fuel) throw new Error(`Carburante desconocido: ${id}`);
	return fuel;
}

export function formatPrice(cell: PriceCell): string {
	if (cell.value == null) return '—';
	const amount = `${priceFormat.format(cell.value)} €/l`;
	return cell.blend === 'E10' ? `${amount} E10` : amount;
}

export function formatSchedule(schedule: string): string {
	const text = schedule.trim();
	return text || '—';
}

export function mapLink(station: Station): string | null {
	if (station.latitude == null || station.longitude == null) return null;
	const { latitude, longitude } = station;
	return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;
}

export function sortStations(stations: Station[], fuel: FuelId): Station[] {
	return [...stations].sort((a, b) => {
		const left = a.prices[fuel].value;
		const right = b.prices[fuel].value;
		if (left == null && right == null) return a.name.localeCompare(b.name, 'es');
		if (left == null) return 1;
		if (right == null) return -1;
		if (left !== right) return left - right;
		return a.name.localeCompare(b.name, 'es');
	});
}

export function visibleStations(stations: Station[], municipalityIds: ReadonlySet<string> | null, fuel: FuelId): Station[] {
	const filtered = municipalityIds
		? stations.filter((station) => municipalityIds.has(station.municipalityId))
		: stations;
	return sortStations(filtered, fuel);
}

export function topPriced(stations: Station[], fuel: FuelId): Station | null {
	return stations.find((station) => station.prices[fuel].value != null) ?? null;
}

export function bannerCopy(stations: Station[], fuel: FuelId, place: string) {
	const meta = fuelById(fuel);
	const best = topPriced(stations, fuel);
	const kicker = `${meta.article} ${meta.sentence} más ${meta.superlative} en ${place}`;
	if (!best) {
		return {
			kicker,
			price: 'Sin precio',
			where: `Ninguna gasolinera de esta selección publica ${meta.sentence}.`,
		};
	}
	return {
		kicker,
		price: formatPrice(best.prices[fuel]),
		where: `${best.name} · ${best.address} · ${municipalityLabel(best.municipality)}`,
	};
}

export function summaryText(count: number, updatedAt: string): string {
	const noun = count === 1 ? 'gasolinera' : 'gasolineras';
	const when = updatedAt.trim() || 'sin fecha de publicación';
	return `${count} ${noun} · Datos del ministerio: ${when}`;
}

export function emptyMessage(kind: 'all' | 'some' | 'none', hasError: boolean): string {
	if (kind === 'none') return 'Elige al menos un municipio.';
	if (hasError && kind === 'all') return 'No hay datos de gasolineras.';
	return 'No hay gasolineras con precios en esta selección.';
}

export function isFuelId(value: string): value is FuelId {
	return FUELS.some((fuel) => fuel.id === value);
}

export function isSnapshot(value: unknown): value is PriceSnapshot {
	if (!value || typeof value !== 'object') return false;
	const snapshot = value as Partial<PriceSnapshot>;
	return Array.isArray(snapshot.stations) && typeof snapshot.updatedAt === 'string';
}
