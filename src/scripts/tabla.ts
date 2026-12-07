import { ZONES, matchingZone, municipalityLabel, selectionPlace, zoneById } from '../lib/tenerife';
import {
	FUELS,
	bannerCopy,
	emptyMessage,
	formatPrice,
	formatSchedule,
	isFuelId,
	isSnapshot,
	mapLink,
	summaryText,
	topPriced,
	visibleStations,
	type FuelId,
	type PriceSnapshot,
	type Station,
} from '../lib/precios';

export function startTable(): void {
	const dataElement = document.getElementById('snapshot');
	const rows = document.getElementById('rows');
	const grid = document.getElementById('municipality-grid');
	const municipalitySummary = document.getElementById('municipality-summary');
	const refresh = document.getElementById('refresh');
	const bannerKicker = document.getElementById('banner-kicker');
	const bannerPrice = document.getElementById('banner-price');
	const bannerWhere = document.getElementById('banner-where');
	const summary = document.getElementById('summary');
	const alert = document.getElementById('alert');
	if (
		!dataElement?.textContent ||
		!rows ||
		!grid ||
		!municipalitySummary ||
		!(refresh instanceof HTMLButtonElement) ||
		!bannerKicker ||
		!bannerPrice ||
		!bannerWhere ||
		!summary ||
		!alert
	) {
		return;
	}

	let snapshot = readSnapshot(dataElement.textContent);
	if (!snapshot) return;

	let fuel: FuelId = 'g98';
	const refreshLabel = refresh.textContent ?? 'Actualizar';

	const selectedIds = () => {
		const checked = grid.querySelectorAll<HTMLInputElement>('input[name="municipio"]:checked');
		return new Set([...checked].map((box) => box.value));
	};

	const render = () => {
		const ids = selectedIds();
		const zoneId = matchingZone(ids);
		const place = selectionPlace(ids);
		const stations = visibleStations(snapshot.stations, ids, fuel);
		const best = topPriced(stations, fuel);
		const banner = bannerCopy(stations, fuel, place);
		if (ids.size === 0) banner.where = 'Elige al menos un municipio.';

		bannerKicker.textContent = banner.kicker;
		bannerPrice.textContent = banner.price;
		bannerWhere.textContent = banner.where;
		summary.textContent = summaryText(stations.length, snapshot.updatedAt);
		municipalitySummary.textContent = municipalitySummaryText(ids, zoneId);
		for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-zone]')) {
			const active = button.dataset.zone === zoneId;
			button.classList.toggle('is-active', active);
			button.setAttribute('aria-pressed', active ? 'true' : 'false');
		}
		alert.hidden = !snapshot.error;
		alert.textContent = snapshot.error ?? '';

		for (const item of FUELS) {
			const header = document.querySelector(`th[data-fuel="${item.id}"]`);
			const button = header?.querySelector('button');
			const active = item.id === fuel;
			header?.setAttribute('aria-sort', active ? 'ascending' : 'none');
			button?.classList.toggle('is-active', active);
			button?.setAttribute('aria-pressed', active ? 'true' : 'false');
		}

		rows.replaceChildren();
		if (stations.length === 0) {
			const row = document.createElement('tr');
			const cell = document.createElement('td');
			cell.colSpan = 9;
			const kind = ids.size === 0 ? 'none' : zoneId === 'all' ? 'all' : 'some';
			cell.textContent = emptyMessage(kind, Boolean(snapshot.error));
			row.append(cell);
			rows.append(row);
			return;
		}

		for (const station of stations) {
			rows.append(renderRow(station, best?.id ?? null));
		}
	};

	grid.addEventListener('change', render);

	document.querySelectorAll<HTMLButtonElement>('button[data-zone]').forEach((button) => {
		button.addEventListener('click', () => {
			const zone = button.dataset.zone === 'all' ? null : zoneById(button.dataset.zone ?? '');
			const allowed = zone ? new Set<string>(zone.ids) : null;
			grid.querySelectorAll<HTMLInputElement>('input[name="municipio"]').forEach((box) => {
				box.checked = allowed ? allowed.has(box.value) : true;
			});
			render();
		});
	});

	document.querySelectorAll<HTMLButtonElement>('button[data-fuel]').forEach((button) => {
		button.addEventListener('click', () => {
			const next = button.dataset.fuel ?? '';
			if (!isFuelId(next) || next === fuel) return;
			fuel = next;
			render();
		});
	});

	refresh.addEventListener('click', async () => {
		refresh.disabled = true;
		refresh.textContent = 'Actualizando…';
		refresh.setAttribute('aria-busy', 'true');
		try {
			const response = await fetch(`${import.meta.env.BASE_URL}api/precios?fresh=1`);
			const payload: unknown = await response.json();
			if (!isSnapshot(payload)) {
				throw new Error('Respuesta no válida');
			}
			snapshot = payload;
			dataElement.textContent = JSON.stringify(payload);
			render();
		} catch {
			alert.hidden = false;
			alert.textContent = 'No se ha podido consultar el ministerio. Inténtalo de nuevo en unos minutos.';
		} finally {
			refresh.disabled = false;
			refresh.textContent = refreshLabel;
			refresh.removeAttribute('aria-busy');
		}
	});

	render();
}

function municipalitySummaryText(ids: Set<string>, zoneId: ReturnType<typeof matchingZone>): string {
	if (zoneId === 'all') return 'Municipios · toda la isla';
	if (zoneId) return `Municipios · ${ZONES.find((zone) => zone.id === zoneId)?.label ?? 'selección'}`;
	if (ids.size === 0) return 'Municipios · ninguno';
	const noun = ids.size === 1 ? 'seleccionado' : 'seleccionados';
	return `Municipios · ${ids.size} ${noun}`;
}

function renderRow(station: Station, bestId: string | null): HTMLTableRowElement {
	const row = document.createElement('tr');
	if (station.id === bestId) row.className = 'is-cheapest';

	row.append(
		cell(station.name, 'name'),
		cell(station.address, 'address'),
		cell(municipalityLabel(station.municipality)),
		cell(formatSchedule(station.schedule), 'hours'),
	);

	for (const fuel of FUELS) {
		row.append(cell(formatPrice(station.prices[fuel.id]), 'num'));
	}

	const mapCell = document.createElement('td');
	const href = mapLink(station);
	if (href) {
		const link = document.createElement('a');
		link.href = href;
		link.target = '_blank';
		link.rel = 'noopener noreferrer';
		link.textContent = 'Mapa';
		mapCell.append(link);
	} else {
		mapCell.textContent = '—';
	}
	row.append(mapCell);
	return row;
}

function cell(text: string, className?: string): HTMLTableCellElement {
	const element = document.createElement('td');
	if (className) element.className = className;
	element.textContent = text;
	return element;
}

function readSnapshot(raw: string): PriceSnapshot | null {
	try {
		const parsed: unknown = JSON.parse(raw);
		return isSnapshot(parsed) ? parsed : null;
	} catch {
		return null;
	}
}
