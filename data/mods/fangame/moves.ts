/**
 * Fan Game move changes.
 * Flinch and Staggered (12/08/26, design sheet 5.5): Fake Out is the only move that inflicts Staggered (the severe,
 * canon-flinch version); every other move with a flinch chance now inflicts the new partial Flinch.
 */
/**
 * EatFood (Bug Bite, Full Graze): the user eats the target's Berry or Leftovers. A Primary Effect.
 */
function eatFood(battle: Battle, target: Pokemon, source: Pokemon, move: ActiveMove) {
	const item = target.getItem();
	const isLeftovers = item.id === 'leftovers';
	if (!source.hp || !(item.isBerry || isLeftovers) || !target.takeItem(source)) return;
	battle.add('-enditem', target, item.name, '[from] stealeat', `[move] ${move.name}`, `[of] ${source}`);
	if (isLeftovers) {
		// one helping of Leftovers: heal 1/16 once; the item is gone for good
		battle.heal(source.baseMaxhp / 16, source, source, item);
		return;
	}
	if (battle.singleEvent('Eat', item, target.itemState, source, source, move)) {
		battle.runEvent('EatItem', source, source, move, item);
		if (item.id === 'leppaberry') target.staleness = 'external';
	}
	if (item.onEat) source.ateBerry = true;
}

/**
 * "Costs 50% HP" moves (Alloy Beam, Giga Impact...): the cost is still paid when the move misses or is blocked. The
 * engine takes it on a hit (mindBlownRecoil).
 */
function payHP(battle: Battle, source: Pokemon, move: ActiveMove) {
	battle.damage(Math.round(source.maxhp / 2), source, source, battle.dex.conditions.get(move.name));
}

/** protection volatiles an Unblockable move goes through */
const PROTECTIONS = [
	'protect', 'spikyshield', 'kingsshield', 'banefulbunker', 'obstruct', 'silktrap', 'burningbulwark',
];

export const Moves: import('../../../sim/dex-moves').ModdedMoveDataTable = {
	// Earthquake is a "Grounded" move (12/08/26, user): it can't hit an Airborne target. Flags are copied from stock
	// because `inherit` replaces the flags object rather than merging it.
	earthquake: {
		inherit: true,
		flags: { protect: 1, mirror: 1, nonsky: 1, metronome: 1, grounded: 1 },
	},
	// Cannon moves (12/09/26, user): Heavy Cannon and Pressurized Barrel use this tag. Flags copied from stock, as above.
	hydropump: {
		inherit: true,
		flags: { protect: 1, mirror: 1, metronome: 1, cannon: 1 },
	},
	icebeam: {
		inherit: true,
		flags: { protect: 1, mirror: 1, metronome: 1, cannon: 1 },
	},
	// (TEST) moves (12/08/26): debug moves for trying the status mechanics. TESTER learns every move automatically.
	// Always hit, Normal (Beast) type. The two volatile ones have +5 priority so they land before the target has moved
	// (Flinch / Staggered only matter if the target hasn't acted yet this turn).
	testflinch: {
		num: -1001,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Flinch",
		pp: 40,
		priority: 5,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		volatileStatus: 'flinch',
		target: "normal",
		type: "Normal",
		desc: "Debug move. The target Flinches (its damaging moves this turn get one accuracy roll and can only glance; its Status moves fail). Priority +5. Never misses.",
	},
	teststagger: {
		num: -1002,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Stagger",
		pp: 40,
		priority: 5,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		volatileStatus: 'staggered',
		target: "normal",
		type: "Normal",
		desc: "Debug move. The target is Staggered and loses its action this turn. Priority +5. Never misses.",
	},
	testburn: {
		num: -1003,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Burn",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'brn',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Burns the target (a Burned target is Scorched instead). Never misses.",
	},
	testscorch: {
		num: -1004,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Scorch",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'scr',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Scorches the target. Never misses.",
	},
	teststun: {
		num: -1005,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Stun",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'stun',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Stuns the target (a Stunned target is Paralyzed instead). Never misses.",
	},
	testparalyze: {
		num: -1006,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Paralyze",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'par',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Paralyzes the target. Never misses.",
	},
	testfrostbite: {
		num: -1007,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Frostbite",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'fsb',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Frostbites the target (a Frostbitten target is Frozen instead). Never misses.",
	},
	testfreeze: {
		num: -1008,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Freeze",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'frz',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Freezes the target. Never misses.",
	},
	testspite: {
		num: -1009,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Spite",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'spt',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Spites the target (a Spited target is Cursed instead). Never misses.",
	},
	testcurse: {
		num: -1010,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Curse",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'cur',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Curses the target. Never misses.",
	},
	// Biting moves (design sheet "Moves", all Ready; 12/14/26). A Primary Effect (onHit, boosts, self, onTryHit) is only
	// stopped by something aimed at it; Secondary Effects are the `secondary` / `secondaries` entries.
	bugbite: {
		inherit: true,
		basePower: 85,
		accuracy: 90,
		pp: 15,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		onHit(target, source, move) {
			eatFood(this, target, source, move);
		},
		secondary: { chance: 10, volatileStatus: 'flinch' },
		desc: "Uses Target's Berry or Leftovers Held Item. 10% Flinch.",
	},
	crunch: {
		inherit: true,
		basePower: 85,
		accuracy: 90,
		// the Defense drop is a Primary Effect: it always happens
		boosts: { def: -1 },
		secondary: { chance: 10, volatileStatus: 'flinch' },
		desc: "Drop Target Defense -1 Stage. 10% Flinch.",
	},
	thunderfang: {
		inherit: true,
		basePower: 80,
		accuracy: 90,
		secondaries: [
			{ chance: 50, status: 'stun' },
			{ chance: 10, volatileStatus: 'flinch' },
		],
		desc: "50% Stun. 10% Flinch.",
	},
	firefang: {
		inherit: true,
		basePower: 80,
		accuracy: 90,
		secondaries: [
			{ chance: 50, status: 'brn' },
			{ chance: 10, volatileStatus: 'flinch' },
		],
		desc: "50% Burn. 10% Flinch.",
	},
	icefang: {
		inherit: true,
		basePower: 80,
		accuracy: 90,
		secondaries: [
			{ chance: 50, status: 'fsb' },
			{ chance: 10, volatileStatus: 'flinch' },
		],
		desc: "50% Frostbite. 10% Flinch.",
	},
	hyperfang: {
		inherit: true,
		basePower: 90,
		accuracy: 90,
		isNonstandard: null,
		secondary: { chance: 50, volatileStatus: 'flinch' },
		desc: "50% Flinch.",
	},
	fishiousrend: {
		inherit: true,
		basePower: 90,
		accuracy: 90,
		isNonstandard: null,
		pp: 15,
		basePowerCallback: undefined, // no more double power for moving first
		boosts: { spe: -1 },
		secondary: { chance: 10, volatileStatus: 'flinch' },
		desc: "Drop Target Speed -1 Stage. 10% Flinch.",
	},
	jawlock: {
		inherit: true,
		basePower: 85,
		accuracy: 90,
		type: "Steel",
		pp: 15,
		onHit(target, source, move) {
			// only the target is held, until the user switches out or faints
			if (target.runTrappingImmunity()) target.addVolatile('trapped', source, move, 'trapper');
		},
		secondary: { chance: 10, volatileStatus: 'flinch' },
		desc: "Traps Target. 10% Flinch.",
	},
	// renamed (the old entries are retired; learnsets are moved over in scripts.ts)
	poisonfang: { inherit: true, isNonstandard: 'Past' },
	psychicfangs: { inherit: true, isNonstandard: 'Past' },
	venomousfang: {
		num: 10002,
		accuracy: 90,
		basePower: 80,
		category: "Physical",
		name: "Venomous Fang",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		secondaries: [
			{ chance: 50, status: 'psn' },
			{ chance: 10, volatileStatus: 'flinch' },
		],
		target: "normal",
		type: "Poison",
		desc: "50% Poison. 10% Flinch.",
	},
	psykerfang: {
		num: 10003,
		accuracy: 90,
		basePower: 90,
		category: "Physical",
		name: "Psyker Fang",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		onTryHit(pokemon) {
			// shatters screens before the damage
			pokemon.side.removeSideCondition('reflect');
			pokemon.side.removeSideCondition('lightscreen');
			pokemon.side.removeSideCondition('auroraveil');
		},
		secondary: { chance: 10, volatileStatus: 'flinch' },
		target: "normal",
		type: "Psychic",
		desc: "Breaks Screens. 10% Flinch.",
	},
	hollowmaw: {
		num: 10004,
		accuracy: 90,
		basePower: 70,
		category: "Physical",
		name: "Hollow Maw",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		// no `heal` flag: Heal Block should only stop the healing, not the attack
		drain: [3, 4],
		secondary: { chance: 10, volatileStatus: 'flinch' },
		target: "normal",
		type: "Ghost",
		desc: "Heal for 75% the damage dealt. 10% Flinch.",
	},
	jadejaw: {
		num: 10005,
		accuracy: 90,
		basePower: 85,
		category: "Physical",
		name: "Jade Jaw",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		onHit(target) {
			if (!Object.values(target.boosts).some(stage => stage)) return;
			target.clearBoosts();
			this.add('-clearboost', target);
		},
		secondary: { chance: 10, volatileStatus: 'flinch' },
		target: "normal",
		type: "Earth",
		desc: "Purge Stat Changes of Target. 10% Flinch.",
	},
	crosswindclamp: {
		num: 10006,
		accuracy: 90,
		basePower: 85,
		category: "Physical",
		name: "Crosswind Clamp",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		secondary: { chance: 50, volatileStatus: 'flinch' },
		target: "normal",
		type: "Flying",
		desc: "50% Flinch.",
	},
	galacticgnash: {
		num: 10007,
		accuracy: 90,
		basePower: 100,
		category: "Physical",
		name: "Galactic Gnash",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		secondary: { chance: 10, volatileStatus: 'flinch' },
		target: "normal",
		type: "Cosmic",
		desc: "10% Flinch.",
	},
	dragonmaw: {
		num: 10008,
		accuracy: 90,
		basePower: 60,
		category: "Physical",
		name: "Dragon Maw",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		// and like Mold Breaker while it hits: the target's abilities can't soften or block it
		ignoreAbility: true,
		onHit(target) {
			target.addVolatile('abilitydisable');
		},
		secondary: { chance: 10, volatileStatus: 'flinch' },
		target: "normal",
		type: "Dragon",
		desc: "Ignores and disables Target's Abilities for 2 Turns (not Type Innates). 10% Flinch.",
	},
	maul: {
		num: 10009,
		accuracy: 90,
		basePower: 115,
		category: "Physical",
		name: "Maul",
		pp: 10,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		self: { volatileStatus: 'lockedmove' },
		secondary: { chance: 10, volatileStatus: 'flinch' },
		target: "normal",
		type: "Fighting",
		desc: "Lasts 2-3 Turns, then Confusion. 10% Flinch.",
	},
	fullgraze: {
		num: 10010,
		accuracy: 90,
		basePower: 85,
		category: "Physical",
		name: "Full Graze",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		onHit(target, source, move) {
			eatFood(this, target, source, move);
		},
		secondary: { chance: 10, volatileStatus: 'flinch' },
		target: "normal",
		type: "Grass",
		desc: "Uses Target's Berry or Leftovers Held Item. 10% Flinch.",
	},
	// Love Bite (design sheet "Moves", Ready; 12/14/26). Both effects are Secondary.
	lovebite: {
		num: 10001,
		accuracy: 90,
		basePower: 60,
		category: "Physical",
		name: "Love Bite",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		secondaries: [
			{ chance: 50, volatileStatus: 'charm' },
			{ chance: 10, volatileStatus: 'flinch' },
		],
		target: "normal",
		type: "Fairy",
		desc: "50% Charm. 10% Flinch.",
	},
	// Armor Piercer (design sheet "Moves", Ready; 12/14/26). The first Piercing move: it ignores the target's defensive
	// boosts. All three stat drops are Primary Effects.
	armorpiercer: {
		num: 10011,
		accuracy: 90,
		basePower: 70,
		category: "Special",
		name: "Armor Piercer",
		pp: 15,
		priority: 0,
		flags: { protect: 1, mirror: 1, metronome: 1, cannon: 1, piercing: 1, projectile: 1 },
		boosts: { def: -1, spd: -1 },
		self: { boosts: { spa: -1 } },
		target: "normal",
		type: "Fire",
		desc: "Lowers Target's Defensive Stats by -1 Stage. Lowers User's SpAtk by -1 Stage.",
	},
	// ---- Design sheet "Moves", Ready: Flare Blitz through Drain Punch (12/14/26) ----
	// "Costs 50% HP" moves lose half of max HP whether or not they land (like Mind Blown); the stat drop needs a hit.
	flareblitz: {
		inherit: true,
		isNonstandard: null,
		basePower: 120,
		accuracy: 100,
		pp: 10,
		desc: "33% Recoil. 10% Burn.",
	},
	heavybombardment: {
		num: 10012,
		accuracy: 100,
		basePower: 150,
		category: "Physical",
		name: "Heavy Bombardment",
		pp: 10,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1 },
		mindBlownRecoil: true,
		onMoveFail(target, source, move) {
			payHP(this, source, move);
		},
		self: { boosts: { atk: -1 } },
		target: "normal",
		type: "Steel",
		desc: "Costs 50% HP. Drop User Atk -1 Stage.",
	},
	gigaimpact: {
		inherit: true,
		isNonstandard: null,
		basePower: 155,
		accuracy: 100,
		pp: 10,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1 },
		mindBlownRecoil: true,
		onMoveFail(target, source, move) {
			payHP(this, source, move);
		},
		self: { boosts: { atk: -1 } },
		desc: "Costs 50% HP. Drop User Atk -1 Stage.",
	},
	unstoppableforce: {
		num: 10013,
		accuracy: 100,
		basePower: 150,
		category: "Physical",
		name: "Unstoppable Force",
		pp: 10,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1 },
		mindBlownRecoil: true,
		onMoveFail(target, source, move) {
			payHP(this, source, move);
		},
		self: { boosts: { atk: -1 } },
		target: "normal",
		type: "Cosmic",
		desc: "Costs 50% HP. Drop User Atk -1 Stage.",
	},
	// renamed from Steel Beam (the old entry is retired; learnsets are moved over in scripts.ts)
	steelbeam: { inherit: true, isNonstandard: 'Past' },
	alloybeam: {
		num: 10014,
		accuracy: 100,
		basePower: 150,
		category: "Special",
		name: "Alloy Beam",
		pp: 10,
		priority: 0,
		flags: { protect: 1, mirror: 1, metronome: 1, cannon: 1 },
		mindBlownRecoil: true,
		onMoveFail(target, source, move) {
			payHP(this, source, move);
		},
		self: { boosts: { spa: -1 } },
		target: "normal",
		type: "Steel",
		desc: "Costs 50% HP. Drop User SpAtk -1 Stage.",
	},
	hyperbeam: {
		inherit: true,
		isNonstandard: null,
		basePower: 155,
		accuracy: 100,
		pp: 10,
		flags: { protect: 1, mirror: 1, metronome: 1, cannon: 1 },
		mindBlownRecoil: true,
		onMoveFail(target, source, move) {
			payHP(this, source, move);
		},
		self: { boosts: { spa: -1 } },
		desc: "Costs 50% HP. Drop User SpAtk -1 Stage.",
	},
	blastburn: {
		inherit: true,
		isNonstandard: null,
		basePower: 150,
		accuracy: 100,
		pp: 10,
		flags: { protect: 1, mirror: 1, metronome: 1, cannon: 1 },
		mindBlownRecoil: true,
		onMoveFail(target, source, move) {
			payHP(this, source, move);
		},
		self: { boosts: { spa: -1 } },
		desc: "Costs 50% HP. Drop User SpAtk -1 Stage.",
	},
	hydrocannon: {
		inherit: true,
		isNonstandard: null,
		basePower: 150,
		accuracy: 100,
		pp: 10,
		flags: { protect: 1, mirror: 1, metronome: 1, cannon: 1 },
		mindBlownRecoil: true,
		onMoveFail(target, source, move) {
			payHP(this, source, move);
		},
		self: { boosts: { spa: -1 } },
		desc: "Costs 50% HP. Drop User SpAtk -1 Stage.",
	},
	icepunch: {
		inherit: true,
		isNonstandard: null,
		basePower: 90,
		accuracy: 100,
		pp: 15,
		secondary: { chance: 10, status: 'fsb' },
		desc: "10% Frostbite.",
	},
	firepunch: {
		inherit: true,
		isNonstandard: null,
		basePower: 90,
		accuracy: 100,
		pp: 15,
		secondary: { chance: 10, status: 'brn' },
		desc: "10% Burn.",
	},
	thunderpunch: {
		inherit: true,
		isNonstandard: null,
		basePower: 90,
		accuracy: 100,
		pp: 15,
		secondary: { chance: 10, status: 'stun' },
		desc: "10% Stun.",
	},
	dizzypunch: {
		inherit: true,
		isNonstandard: null,
		basePower: 65,
		accuracy: 100,
		pp: 15,
		type: "Psychic",
		secondary: { chance: 100, volatileStatus: 'confusion' },
		desc: "100% Confusion.",
	},
	skyuppercut: {
		inherit: true,
		isNonstandard: null,
		basePower: 105,
		accuracy: 90,
		pp: 10,
		type: "Flying",
		onHit(target) {
			target.addVolatile('sentairborne');
		},
		desc: "Target becomes Airborne for 1 Turn.",
	},
	suckerpunch: {
		inherit: true,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, punch: 1 },
		isNonstandard: null,
		basePower: 70,
		accuracy: 100,
		pp: 10,
		desc: "Priority +1. Fails if Target is not Attacking.",
	},
	bulletpunch: {
		inherit: true,
		isNonstandard: null,
		basePower: 40,
		accuracy: 100,
		pp: 15,
		desc: "Priority +1.",
	},
	surgingstrikes: {
		inherit: true,
		isNonstandard: null,
		basePower: 20,
		accuracy: 90,
		pp: 15,
		basePowerCallback(pokemon, target, move) {
			return 20 * move.hit;
		},
		multihit: 3,
		multiaccuracy: true,
		willCrit: undefined,
		desc: "Can Hit up to 3 times. Damage increases on each Hit.",
	},
	megapunch: {
		inherit: true,
		isNonstandard: null,
		basePower: 100,
		accuracy: 90,
		pp: 15,
		critRatio: 2,
		desc: "High Crit Rate.",
	},
	venomouspunch: {
		num: 10015,
		accuracy: 100,
		basePower: 90,
		category: "Physical",
		name: "Venomous Punch",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, punch: 1 },
		secondary: { chance: 10, status: 'psn' },
		target: "normal",
		type: "Poison",
		desc: "10% Poison.",
	},
	flickerjab: {
		num: 10016,
		accuracy: 100,
		basePower: 80,
		category: "Physical",
		name: "Flicker Jab",
		pp: 15,
		priority: 0,
		flags: { contact: 1, mirror: 1, metronome: 1, punch: 1 },
		onTryHit(target) {
			// say so when it goes through a protection move
			if (PROTECTIONS.some(id => target.volatiles[id])) this.add('-activate', target, 'Unblockable');
		},
		target: "normal",
		type: "Ghost",
		desc: "Unblockable.",
	},
	hammerfist: {
		num: 10017,
		accuracy: 90,
		basePower: 90,
		category: "Physical",
		name: "Hammer Fist",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, punch: 1 },
		boosts: { def: -1 },
		target: "normal",
		type: "Fighting",
		desc: "Drop Target Def -1 Stage.",
	},
	cometflurry: {
		num: 10018,
		accuracy: 90,
		basePower: 20,
		category: "Physical",
		name: "Comet Flurry",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, punch: 1 },
		// "Multi-Hit" style (user, 12/14/26): each hit checks accuracy on its own
		multihit: 5,
		multiaccuracy: true,
		independentHits: true,
		target: "normal",
		type: "Cosmic",
		desc: "Hits up to 5 times; each Hit checks accuracy on its own.",
	},
	oneinchpunch: {
		num: 10019,
		accuracy: 70,
		basePower: 125,
		category: "Physical",
		name: "One-Inch Punch",
		pp: 10,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, punch: 1 },
		target: "normal",
		type: "Bug",
		desc: "No additional effect.",
	},
	dragonfist: {
		num: 10020,
		accuracy: 85,
		basePower: 90,
		category: "Physical",
		name: "Dragon Fist",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, punch: 1 },
		// and like Mold Breaker while it hits: the target's abilities can't soften or block it
		ignoreAbility: true,
		onHit(target, source, move) {
			target.addVolatile('abilitydisable', source, move);
		},
		target: "normal",
		type: "Dragon",
		desc: "Ignores and disables Target's Abilities for 1 Turn (not Type Innates).",
	},
	covetedcross: {
		num: 10021,
		accuracy: 100,
		basePower: 95,
		category: "Physical",
		name: "Coveted Cross",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, punch: 1 },
		target: "normal",
		type: "Fairy",
		desc: "No additional effect.",
	},
	haymaker: {
		num: 10022,
		accuracy: 80,
		basePower: 105,
		category: "Physical",
		name: "Haymaker",
		pp: 10,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, punch: 1 },
		secondary: { chance: 25, status: 'stun' },
		target: "normal",
		type: "Grass",
		desc: "25% Stun.",
	},
	shovelhook: {
		num: 10023,
		accuracy: 90,
		basePower: 95,
		category: "Physical",
		name: "Shovel Hook",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, punch: 1 },
		critRatio: 2,
		target: "normal",
		type: "Earth",
		desc: "High Crit Rate.",
	},
	drainpunch: {
		inherit: true,
		isNonstandard: null,
		basePower: 75,
		accuracy: 100,
		pp: 15,
		desc: "Heal for 50% damage dealt.",
	},
	// Two Held Items (12/13/26): descriptions say what these now do
	thief: {
		inherit: true,
		desc: "Steals the target's last-acquired item if the user has room. A Pokemon can hold two items.",
	},
	covet: {
		inherit: true,
		desc: "Steals the target's last-acquired item if the user has room. A Pokemon can hold two items.",
	},
	bestow: {
		inherit: true,
		desc: "Gives the user's last-acquired item to the target if it has room. A Pokemon can hold two items.",
	},
	knockoff: {
		inherit: true,
		desc: "1.5x power if the target holds an item. Removes all of the target's items.",
	},
	trick: {
		inherit: true,
		desc: "User swaps its last-acquired item with the target's last-acquired item.",
	},
	switcheroo: {
		inherit: true,
		desc: "User swaps its last-acquired item with the target's last-acquired item.",
	},
	fling: {
		inherit: true,
		desc: "Flings the user's last-acquired item at the target. Power and effect depend on the item.",
	},
	fakeout: {
		inherit: true,
		secondary: {
			chance: 100,
			volatileStatus: 'staggered',
		},
	},
};
