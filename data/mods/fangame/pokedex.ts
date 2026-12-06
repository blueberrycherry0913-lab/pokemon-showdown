/** Fan Game species changes (12/05/26): Stench is now Rancid Stench. Ability slots only. */
const VENUSAUR_ABILITIES = {
	0: "Intercepting Vines", 1: "Chlorophyll", 2: "Aroma Veil", 3: "Thick Fat",
};

export const Pokedex: import('../../../sim/dex-species').ModdedSpeciesDataTable = {
	gloom: { inherit: true, abilities: { 0: "Chlorophyll", H: "Rancid Stench" } },
	grimer: { inherit: true, abilities: { 0: "Rancid Stench", 1: "Sticky Hold", H: "Poison Touch" } },
	muk: { inherit: true, abilities: { 0: "Rancid Stench", 1: "Sticky Hold", H: "Poison Touch" } },
	koffing: { inherit: true, abilities: { 0: "Levitate", 1: "Neutralizing Gas", H: "Rancid Stench" } },
	weezing: { inherit: true, abilities: { 0: "Levitate", 1: "Neutralizing Gas", H: "Rancid Stench" } },
	stunky: { inherit: true, abilities: { 0: "Rancid Stench", 1: "Aftermath", H: "Keen Eye" } },
	skuntank: { inherit: true, abilities: { 0: "Rancid Stench", 1: "Aftermath", H: "Keen Eye" } },
	trubbish: { inherit: true, abilities: { 0: "Rancid Stench", 1: "Sticky Hold", H: "Aftermath" } },
	garbodor: { inherit: true, abilities: { 0: "Rancid Stench", 1: "Weak Armor", H: "Aftermath" } },
	garbodorgmax: { inherit: true, abilities: { 0: "Rancid Stench", 1: "Weak Armor", H: "Aftermath" } },
	// Venusaur (Reborn row) and Mega Venusaur (the sheet's Mega Y): stats and abilities, from the design sheet's Pokemon tab
	venusaur: {
		inherit: true,
		baseStats: { hp: 125, atk: 75, def: 75, spa: 110, spd: 100, spe: 65 },
		abilities: VENUSAUR_ABILITIES,
	},
	venusaurmega: {
		inherit: true,
		baseStats: { hp: 110, atk: 145, def: 100, spa: 80, spd: 110, spe: 80 },
		abilities: VENUSAUR_ABILITIES,
	},
	// Charizard and Blastoise lines: stats only (abilities and types come later), from the design sheet's Reborn rows
	charizard: { inherit: true, baseStats: { hp: 100, atk: 90, def: 70, spa: 125, spd: 60, spe: 105 } },
	charizardmegax: { inherit: true, baseStats: { hp: 90, atk: 150, def: 95, spa: 90, spd: 85, spe: 115 } },
	charizardmegay: { inherit: true, baseStats: { hp: 90, atk: 90, def: 85, spa: 150, spd: 95, spe: 115 } },
	blastoise: { inherit: true, baseStats: { hp: 110, atk: 75, def: 125, spa: 105, spd: 80, spe: 55 } },
	// the sheet's "Blastoise-Mega Y" (Reborn) is the existing Mega Blastoise
	blastoisemega: { inherit: true, baseStats: { hp: 100, atk: 75, def: 120, spa: 150, spd: 115, spe: 65 } },
};
