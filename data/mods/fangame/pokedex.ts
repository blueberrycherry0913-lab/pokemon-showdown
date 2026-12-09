/** Fan Game species changes (12/05/26): Stench is now Rancid Stench, Flame Body is now Burning Body. Ability slots only. */
const CHARIZARD_ABILITIES = { 0: "Burning Soul", 1: "Honorbound", 2: "No Guard", 3: "Airborne" };
const BLASTOISE_ABILITIES = { 0: "Pressurized Barrel", 1: "Shell Armor", 2: "Immunity", 3: "Heavy Cannon" };
const VENUSAUR_ABILITIES = {
	0: "Intercepting Vines", 1: "Chlorophyll", 2: "Aroma Veil", 3: "Thick Fat",
};

export const Pokedex: import('../../../sim/dex-species').ModdedSpeciesDataTable = {
	// TESTER (12/07/26): a debugging Pokemon. Beast (Normal) type, 100 in every stat, no abilities, and it can
	// learn every move, including future custom ones (its learnset is built in init() in scripts.ts).
	tester: {
		num: -1000,
		name: "TESTER",
		types: ["Normal"],
		baseStats: { hp: 100, atk: 100, def: 100, spa: 100, spd: 100, spe: 100 },
		abilities: { 0: "No Ability" },
		heightm: 1,
		weightkg: 100,
		color: "Gray",
		eggGroups: ["Undiscovered"],
	},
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
	// Flame Body is now Burning Body (design sheet note, 12/09/26): every species that had it
	ponyta: { inherit: true, abilities: { 0: "Run Away", 1: "Flash Fire", H: "Burning Body" } },
	rapidash: { inherit: true, abilities: { 0: "Run Away", 1: "Flash Fire", H: "Burning Body" } },
	magmar: { inherit: true, abilities: { 0: "Burning Body", H: "Vital Spirit" } },
	moltres: { inherit: true, abilities: { 0: "Pressure", H: "Burning Body" } },
	slugma: { inherit: true, abilities: { 0: "Magma Armor", 1: "Burning Body", H: "Weak Armor" } },
	magcargo: { inherit: true, abilities: { 0: "Magma Armor", 1: "Burning Body", H: "Weak Armor" } },
	magby: { inherit: true, abilities: { 0: "Burning Body", H: "Vital Spirit" } },
	magmortar: { inherit: true, abilities: { 0: "Burning Body", H: "Vital Spirit" } },
	heatran: { inherit: true, abilities: { 0: "Flash Fire", H: "Burning Body" } },
	litwick: { inherit: true, abilities: { 0: "Flash Fire", 1: "Burning Body", H: "Infiltrator" } },
	lampent: { inherit: true, abilities: { 0: "Flash Fire", 1: "Burning Body", H: "Infiltrator" } },
	chandelure: { inherit: true, abilities: { 0: "Flash Fire", 1: "Burning Body", H: "Infiltrator" } },
	larvesta: { inherit: true, abilities: { 0: "Burning Body", H: "Swarm" } },
	volcarona: { inherit: true, abilities: { 0: "Burning Body", H: "Swarm" } },
	fletchinder: { inherit: true, abilities: { 0: "Burning Body", H: "Gale Wings" } },
	talonflame: { inherit: true, abilities: { 0: "Burning Body", H: "Gale Wings" } },
	carkol: { inherit: true, abilities: { 0: "Steam Engine", 1: "Burning Body", H: "Flash Fire" } },
	coalossal: { inherit: true, abilities: { 0: "Steam Engine", 1: "Burning Body", H: "Flash Fire" } },
	coalossalgmax: { inherit: true, abilities: { 0: "Steam Engine", 1: "Burning Body", H: "Flash Fire" } },
	sizzlipede: { inherit: true, abilities: { 0: "Flash Fire", 1: "White Smoke", H: "Burning Body" } },
	centiskorch: { inherit: true, abilities: { 0: "Flash Fire", 1: "White Smoke", H: "Burning Body" } },
	centiskorchgmax: { inherit: true, abilities: { 0: "Flash Fire", 1: "White Smoke", H: "Burning Body" } },
	charcadet: { inherit: true, abilities: { 0: "Flash Fire", H: "Burning Body" } },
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
	// Charizard and Blastoise lines, from the design sheet's Reborn rows. The Megas only have new stats so far.
	charizard: {
		inherit: true,
		types: ["Fire", "Dragon"],
		baseStats: { hp: 100, atk: 90, def: 70, spa: 125, spd: 60, spe: 105 },
		abilities: CHARIZARD_ABILITIES,
	},
	charizardmegax: { inherit: true, baseStats: { hp: 90, atk: 150, def: 95, spa: 90, spd: 85, spe: 115 } },
	charizardmegay: { inherit: true, baseStats: { hp: 90, atk: 90, def: 85, spa: 150, spd: 95, spe: 115 } },
	blastoise: {
		inherit: true,
		baseStats: { hp: 110, atk: 75, def: 125, spa: 105, spd: 80, spe: 55 },
		abilities: BLASTOISE_ABILITIES,
	},
	// the sheet's "Blastoise-Mega Y" (Reborn) is the existing Mega Blastoise
	blastoisemega: { inherit: true, baseStats: { hp: 100, atk: 75, def: 120, spa: 150, spd: 115, spe: 65 } },
};
