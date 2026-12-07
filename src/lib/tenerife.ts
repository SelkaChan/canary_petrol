export type TenerifeMunicipality = {
	id: string;
	name: string;
	label: string;
};

/** Municipios de la isla. La provincia 38 también incluye La Palma, La Gomera y El Hierro. */
export const TENERIFE_MUNICIPALITIES: readonly TenerifeMunicipality[] = [
	{ id: '5691', name: 'Adeje', label: 'Adeje' },
	{ id: '5694', name: 'Arafo', label: 'Arafo' },
	{ id: '5695', name: 'Arico', label: 'Arico' },
	{ id: '5696', name: 'Arona', label: 'Arona' },
	{ id: '5700', name: 'Buenavista del Norte', label: 'Buenavista del Norte' },
	{ id: '5701', name: 'Candelaria', label: 'Candelaria' },
	{ id: '5702', name: 'Fasnia', label: 'Fasnia' },
	{ id: '5705', name: 'Garachico', label: 'Garachico' },
	{ id: '5707', name: 'Granadilla de Abona', label: 'Granadilla de Abona' },
	{ id: '5708', name: 'Guancha (La)', label: 'La Guancha' },
	{ id: '5709', name: 'Guía de Isora', label: 'Guía de Isora' },
	{ id: '5710', name: 'Güímar', label: 'Güímar' },
	{ id: '5712', name: 'Icod de los Vinos', label: 'Icod de los Vinos' },
	{ id: '5714', name: 'Matanza de Acentejo (La)', label: 'La Matanza de Acentejo' },
	{ id: '5715', name: 'Orotava (La)', label: 'La Orotava' },
	{ id: '5717', name: 'Puerto de la Cruz', label: 'Puerto de la Cruz' },
	{ id: '5720', name: 'Realejos (Los)', label: 'Los Realejos' },
	{ id: '5721', name: 'Rosario (El)', label: 'El Rosario' },
	{ id: '5723', name: 'San Cristóbal de La Laguna', label: 'San Cristóbal de La Laguna' },
	{ id: '5724', name: 'San Juan de la Rambla', label: 'San Juan de la Rambla' },
	{ id: '5725', name: 'San Miguel de Abona', label: 'San Miguel de Abona' },
	{ id: '5728', name: 'Santa Cruz de Tenerife', label: 'Santa Cruz de Tenerife' },
	{ id: '5729', name: 'Santa Úrsula', label: 'Santa Úrsula' },
	{ id: '5730', name: 'Santiago del Teide', label: 'Santiago del Teide' },
	{ id: '5731', name: 'Sauzal (El)', label: 'El Sauzal' },
	{ id: '5732', name: 'Silos (Los)', label: 'Los Silos' },
	{ id: '5733', name: 'Tacoronte', label: 'Tacoronte' },
	{ id: '5734', name: 'Tanque (El)', label: 'El Tanque' },
	{ id: '5736', name: 'Tegueste', label: 'Tegueste' },
	{ id: '5741', name: 'Victoria de Acentejo (La)', label: 'La Victoria de Acentejo' },
	{ id: '5742', name: 'Vilaflor', label: 'Vilaflor' },
];

const IDS = new Set(TENERIFE_MUNICIPALITIES.map((municipality) => municipality.id));
const LABELS = new Map(TENERIFE_MUNICIPALITIES.map((municipality) => [municipality.name, municipality.label]));
const LABELS_BY_ID = new Map(TENERIFE_MUNICIPALITIES.map((municipality) => [municipality.id, municipality.label]));

export function isTenerifeMunicipality(id: string): boolean {
	return IDS.has(id);
}

export function municipalityLabel(name: string): string {
	return LABELS.get(name) ?? name;
}

export function municipalityLabelById(id: string): string {
	return LABELS_BY_ID.get(id) ?? 'Tenerife';
}

export function municipalitiesByLabel(): TenerifeMunicipality[] {
	return [...TENERIFE_MUNICIPALITIES].sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

export const ZONES = [
	{
		id: 'metro',
		label: 'Área metropolitana',
		place: 'el área metropolitana',
		ids: ['5728', '5723', '5721', '5736'],
	},
	{
		id: 'norte',
		label: 'Norte',
		place: 'el norte',
		ids: ['5733', '5731', '5714', '5741', '5729', '5717', '5715', '5720', '5724', '5708', '5712', '5705', '5734', '5732', '5700'],
	},
	{
		id: 'sur',
		label: 'Sur',
		place: 'el sur',
		ids: ['5701', '5694', '5710', '5702', '5695', '5707', '5725', '5742', '5696', '5691', '5709', '5730'],
	},
] as const;

export type ZoneId = (typeof ZONES)[number]['id'];

export function zoneById(id: string) {
	return ZONES.find((zone) => zone.id === id) ?? null;
}

export function matchingZone(ids: ReadonlySet<string>): 'all' | ZoneId | null {
	if (ids.size === TENERIFE_MUNICIPALITIES.length) return 'all';
	for (const zone of ZONES) {
		if (zone.ids.length === ids.size && zone.ids.every((id) => ids.has(id))) return zone.id;
	}
	return null;
}

export function selectionPlace(ids: ReadonlySet<string>): string {
	const zoneId = matchingZone(ids);
	if (zoneId === 'all') return 'Tenerife';
	if (zoneId) return ZONES.find((zone) => zone.id === zoneId)?.place ?? 'la selección';
	if (ids.size === 0) return 'esta selección';

	const labels = [...ids].map((id) => municipalityLabelById(id)).sort((a, b) => a.localeCompare(b, 'es'));
	if (labels.length === 1) return labels[0] ?? 'la selección';
	if (labels.length === 2) return `${labels[0]} y ${labels[1]}`;
	if (labels.length === 3) return `${labels[0]}, ${labels[1]} y ${labels[2]}`;
	return 'la selección';
}
