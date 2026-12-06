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
		baseStats: { hp: 105, atk: 80, def: 80, spa: 110, spd: 100, spe: 75 },
		abilities: VENUSAUR_ABILITIES,
	},
	venusaurmega: {
		inherit: true,
		baseStats: { hp: 105, atk: 145, def: 100, spa: 80, spd: 110, spe: 85 },
		abilities: VENUSAUR_ABILITIES,
	},
};
