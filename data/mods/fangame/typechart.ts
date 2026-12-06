/**
 * Fan game types (12/05/26).
 * Earth: the new type that Rock and Ground are being merged into. It looks like Ground (colour,
 * symbol, icon) but says "Earth". Neutral for now. Rock and Ground themselves still exist but are
 * neutralized in scripts.ts init() (no weaknesses/resistances/immunities, and nothing is weak to or
 * resists them), so existing Pokemon and moves keep working until they're moved over to Earth.
 *
 * Cosmic: a new type. For now every interaction is neutral: it takes normal damage from
 * every type, and no type is weak to, resistant to or immune to it (types that don't list
 * Cosmic are treated as neutral). Edit the numbers here when its matchups are designed:
 * 0 = neutral, 1 = weak (2x), 2 = resists (0.5x), 3 = immune.
 */
export const TypeChart: import('../../../sim/dex-data').ModdedTypeDataTable = {
	cosmic: {
		damageTaken: {
			Bug: 0,
			Cosmic: 0,
			Earth: 0,
			Dark: 0,
			Dragon: 0,
			Electric: 0,
			Fairy: 0,
			Fighting: 0,
			Fire: 0,
			Flying: 0,
			Ghost: 0,
			Grass: 0,
			Ground: 0,
			Ice: 0,
			Normal: 0,
			Poison: 0,
			Psychic: 0,
			Rock: 0,
			Steel: 0,
			Stellar: 0,
			Water: 0,
		},
	},
	earth: {
		damageTaken: {
			Bug: 0,
			Cosmic: 0,
			Earth: 0,
			Dark: 0,
			Dragon: 0,
			Electric: 0,
			Fairy: 0,
			Fighting: 0,
			Fire: 0,
			Flying: 0,
			Ghost: 0,
			Grass: 0,
			Ground: 0,
			Ice: 0,
			Normal: 0,
			Poison: 0,
			Psychic: 0,
			Rock: 0,
			Steel: 0,
			Stellar: 0,
			Water: 0,
		},
	},
};
