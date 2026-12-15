/**
 * Fan Game abilities (12/05/26). Plain data only: data files can't import.
 * Descriptions are the design sheet's text, word for word.
 * Entries with `inherit: true` change an existing ability; the rest are new.
 */
/**
 * Burning Soul's multiplier for a Pokemon's HP (a full gradient, no jumps): x1.75 at 100% HP,
 * x1 at 50% HP, x0.25 at 1% HP (linear between those points, never lower than x0.25).
 */
function burningSoulMult(hp: number, maxhp: number) {
	const percent = hp / maxhp * 100;
	if (percent >= 50) return 1 + 0.75 * (percent - 50) / 50;
	return Math.max(0.25, 1 - 0.75 * (50 - percent) / 49);
}

/** Chlorophyll's 50% tier: Harsh Sun, or Grass Domain once it exists as a field condition with the id 'grassdomain' */
function chlorophyllBoosted(battle: Battle, pokemon: Pokemon) {
	return ['sunnyday', 'desolateland'].includes(pokemon.effectiveWeather()) || !!battle.field.pseudoWeather['grassdomain'];
}

/**
 * "Contact Status" / "Offensive Status" families (design sheet): a `chance`% roll to inflict `status`.
 * defense: when a Contact Attack hits the holder, the attacker; offense: when the holder lands a Contact Attack, the
 * target (Shield Dust / Covert Cloak block that half, like Poison Touch). `offenseExtra` adds more of the holder's own
 * attacks that count on offense (e.g. Polluted's STAB attacks).
 */
function contactStatus(
	status: string, chance: number, defense: boolean, offense: boolean,
	offenseExtra?: (move: ActiveMove, holder: Pokemon) => boolean
) {
	const contact = (battle: Battle, move: ActiveMove, attacker: Pokemon, defender: Pokemon) =>
		battle.checkMoveMakesContact(move, attacker, defender);
	const handlers: Partial<import('../../../sim/dex-abilities').AbilityData> = {};
	if (defense) {
		handlers.onDamagingHit = function (damage, target, source, move) {
			if (contact(this, move, source, target) && this.randomChance(chance, 100)) source.trySetStatus(status, target);
		};
	}
	if (offense) {
		handlers.onSourceDamagingHit = function (damage, target, source, move) {
			if (target.hasAbility('shielddust') || target.hasItem('covertcloak')) return;
			const counts = contact(this, move, source, target) || !!offenseExtra?.(move, source);
			if (counts && this.randomChance(chance, 100)) target.trySetStatus(status, source);
		};
	}
	return handlers;
}

/**
 * "Cost Damage Reduction" family (design sheet): halves damage from Physical Attacks, doubles damage from `weakType`
 * Attacks. Both halves apply to a Physical attack of that type (x1), and it still reads out: it did activate.
 */
function costDamageReduction(name: string, weakType: string) {
	return function (this: Battle, damage: number, source: Pokemon, target: Pokemon, move: ActiveMove) {
		if (move.category !== 'Physical' && move.type !== weakType) return;
		this.add('-activate', target, 'ability: ' + name);
		return this.chainModify((move.category === 'Physical' ? 0.5 : 1) * (move.type === weakType ? 2 : 1));
	};
}

/**
 * Recoil abilities (Rough Skin, Mirror Armor): the attacker takes 25% of the damage it dealt, or a flat 10% of its own
 * max HP if that is greater.
 */
function recoilDamage(battle: Battle, damage: number, attacker: Pokemon, holder: Pokemon) {
	battle.damage(Math.max(damage / 4, attacker.baseMaxhp / 10), attacker, holder);
}

/** Volatile Status Conditions that count as "Statused" for Merciless (on top of every non-volatile status) */
const MERCILESS_VOLATILES = [
	'confusion', 'attract', 'charm', 'curse', 'nightmare', 'leechseed', 'taunt', 'torment', 'encore', 'disable',
	'healblock', 'embargo', 'yawn', 'partiallytrapped', 'saltcure', 'syrupbomb', 'octolock', 'throatchop',
	'perishsong', 'flinch', 'staggered',
];

/** Retaliation: damage a Pokemon takes back for attacking (Limber halves it) */
const RETALIATION = [
	'roughskin', 'ironbarbs', 'aftermath', 'innardsout', 'mirrorarmor', 'rockyhelmet', 'jabocaberry', 'rowapberry',
	'spikyshield',
];

/** how Vital Spirit's readout names what it blocked (anything else uses the condition's name) */
const STATUS_LABELS: { [id: string]: string } = {
	brn: 'being Burned', scr: 'being Scorched', fsb: 'being Frostbitten', frz: 'being Frozen', stun: 'being Stunned',
	par: 'being Paralyzed', psn: 'being Poisoned', tox: 'being Badly Poisoned', slp: 'falling Asleep',
};

/**
 * Illuminate / Mud Sport (design sheet, 12/10/26). The holder's and its allies' moves into the holder's foes are x1.15
 * accurate (always on: no readout). Every `types` Attack on the field, ally or foe, has 25% less power while the
 * holder is in, except the holder's own (Extra Data: "Holder ignores the Power Reduction."); that reads out.
 */
function fieldLight(name: string, types: string[]) {
	const handlers: Partial<import('../../../sim/dex-abilities').AbilityData> = {
		onAnyModifyAccuracyPriority: -1,
		onAnyModifyAccuracy(accuracy, target, source) {
			const holder = this.effectState.target;
			if (typeof accuracy !== 'number' || !target || !source) return;
			if (!source.isAlly(holder) || target.isAlly(holder)) return;
			return this.chainModify(1.15);
		},
		onAnyBasePowerPriority: 20,
		onAnyBasePower(basePower, attacker, defender, move) {
			if (attacker === this.effectState.target || !types.includes(move.type) || move.category === 'Status') return;
			this.add('-activate', this.effectState.target, 'ability: ' + name);
			return this.chainModify(0.75);
		},
	};
	return handlers;
}

/** Compound Eyes / Keen Eyes: accuracy x1.25 (always on: no readout) and immune to accuracy drops (reads out) */
function sharpEyes(name: string) {
	const handlers: Partial<import('../../../sim/dex-abilities').AbilityData> = {
		onSourceModifyAccuracyPriority: -1,
		onSourceModifyAccuracy(accuracy) {
			if (typeof accuracy !== 'number') return;
			return this.chainModify(1.25);
		},
		onTryBoost(boost, target, source, effect) {
			if (source && target === source) return;
			if (boost.accuracy && boost.accuracy < 0) {
				delete boost.accuracy;
				if (!(effect as ActiveMove).secondaries) {
					this.add('-fail', target, 'unboost', 'accuracy', '[from] ability: ' + name, `[of] ${target}`);
				}
			}
		},
	};
	return handlers;
}

export const Abilities: import('../../../sim/dex-abilities').ModdedAbilityDataTable = {
	// Stench, renamed and reworked: no longer needs to attack
	rancidstench: {
		num: 10001,
		name: "Rancid Stench",
		desc: "Pokémon that do not share this ability have a 25% chance to Flinch.",
		onBeforeTurn(pokemon) {
			for (const target of this.getAllActive()) {
				if (target === pokemon || target.hasAbility('rancidstench')) continue;
				if (this.randomChance(1, 4) && target.addVolatile('flinch', pokemon, this.effect)) {
					this.add('-activate', pokemon, 'ability: Rancid Stench', `[of] ${target}`);
				}
			}
		},
		flags: {},
		rating: 1.5,
	},
	aromaveil: {
		inherit: true,
		desc: "Protects the Pokémon and its allies from Heal Block, Move Disable, Charm, and Rancid Stench Ability.",
		onAllyTryAddVolatile(status, target, source, effect) {
			const blocked = ['attract', 'charm', 'healblock'].includes(status.id) ||
				!!this.dex.moves.get(status.id).flags['movedisable'] ||
				(status.id === 'flinch' && effect?.id === 'rancidstench');
			if (blocked && (effect?.effectType === 'Move' || effect?.id === 'rancidstench')) {
				const effectHolder = this.effectState.target;
				this.add('-block', target, 'ability: Aroma Veil', `[of] ${effectHolder}`);
			}
			if (blocked) return null;
		},
	},
	interceptingvines: {
		num: 10002,
		name: "Intercepting Vines",
		desc: "Immune to Non-Super Effective Projectile Moves. Ignores Type changes.",
		onTryHit(pokemon, target, move) {
			if (!move.flags['projectile']) return;
			if (this.dex.getEffectiveness(move.type, pokemon.species.types) > 0) return;
			this.add('-immune', pokemon, '[from] ability: Intercepting Vines');
			return null;
		},
		flags: { breakable: 1 },
		rating: 3,
	},
	chlorophyll: {
		inherit: true,
		desc: "Speed boosted by 10%; increases to 50% in Harsh Sun or Grass Domain.",
		// Readout only when it gets boosted (Harsh Sun starts while it's out); the always-on 10% stays silent (user, 12/09/26)
		onStart(pokemon) {
			this.effectState.boosted = chlorophyllBoosted(this, pokemon);
		},
		onWeatherChange(pokemon) {
			const boosted = chlorophyllBoosted(this, pokemon);
			if (boosted && !this.effectState.boosted) this.add('-activate', pokemon, 'ability: Chlorophyll');
			this.effectState.boosted = boosted;
		},
		onModifySpe(spe, pokemon) {
			// Grass Domain isn't implemented yet: this is its hook (12/05/26). Once it exists as a
			// field condition with the id 'grassdomain', this starts working with no further changes.
			if (chlorophyllBoosted(this, pokemon)) return this.chainModify(1.5);
			return this.chainModify(1.1);
		},
	},
	burningsoul: {
		popupCategory: 'Full Modifier',
		num: 10003,
		name: "Burning Soul",
		desc: "Offensive Stats are boosted by a percentage, based on the Pokémon's Current HP.",
		// Always on, so no readout (user, 12/09/26)
		onModifyAtkPriority: 5,
		onModifyAtk(atk, pokemon) {
			return this.chainModify(burningSoulMult(pokemon.hp, pokemon.maxhp));
		},
		onModifySpAPriority: 5,
		onModifySpA(spa, pokemon) {
			return this.chainModify(burningSoulMult(pokemon.hp, pokemon.maxhp));
		},
		flags: {},
		rating: 3.5,
	},
	honorbound: {
		num: 10004,
		name: "Honorbound",
		desc: "All Status and Conditional Moves will fail for all Active Pokémon.",
		// Status moves and moves tagged "Conditional" (only Sucker Punch so far)
		onAnyBeforeMove(source, target, move) {
			if (move.category !== 'Status' && !move.flags['conditional']) return;
			this.add('cant', source, 'ability: Honorbound', move);
			return false;
		},
		flags: {},
		rating: 2,
	},
	airborne: {
		popupCategory: 'Immunities',
		// the Airborne state is implemented in scripts.ts (pokemon.getState); on its own it has no other effect yet (same for Levitate and Air types)
		num: 10005,
		name: "Airborne",
		desc: "Airborne by default.",
		flags: { breakable: 1 },
		rating: 3.5,
	},
	pressurizedbarrel: {
		// the speed part is in scripts.ts (getActionSpeed)
		num: 10006,
		name: "Pressurized Barrel",
		desc: "Same-type Cannon Attacks act as if the Pokémon has 2.5x Speed. Ignores Speed boosts.",
		// say so when a move gets the Speed
		onPrepareHit(source, target, move) {
			if (move.category === 'Status' || !move.flags['cannon'] || !source.hasType(move.type)) return;
			this.add('-activate', source, 'ability: Pressurized Barrel');
		},
		flags: {},
		rating: 2,
	},
	heavycannon: {
		popupCategory: 'Power Booster',
		num: 10007,
		name: "Heavy Cannon",
		desc: "Increases the Power of Cannon Moves by 25%.",
		onBasePowerPriority: 23,
		onBasePower(basePower, attacker, defender, move) {
			if (move.flags['cannon']) {
				this.debug('Heavy Cannon boost');
				this.add('-activate', attacker, 'ability: Heavy Cannon');
				return this.chainModify(1.25);
			}
		},
		flags: {},
		rating: 3,
	},
	// Design sheet (12/08/26): Shell Armor and Battle Armor are the same ability. Readouts are the short description:
	// the ability always says what it does (no situational variants).
	battlearmor: {
		inherit: true,
		popupCategory: 'Immunities',
		desc: "Immune to Critical Hits, also halves damage from Slicing Attacks.",
		onCriticalHit(target) {
			this.add('-activate', target, 'ability: Battle Armor');
			return false;
		},
		onSourceModifyDamage(damage, source, target, move) {
			if (move.flags['slicing']) {
				this.debug('Battle Armor weaken');
				this.add('-activate', target, 'ability: Battle Armor');
				return this.chainModify(0.5);
			}
		},
	},
	shellarmor: {
		popupCategory: 'Immunities',
		inherit: true,
		desc: "Immune to Critical Hits, also halves damage from Slicing Attacks.",
		onCriticalHit(target) {
			this.add('-activate', target, 'ability: Shell Armor');
			return false;
		},
		onSourceModifyDamage(damage, source, target, move) {
			if (move.flags['slicing']) {
				this.debug('Shell Armor weaken');
				this.add('-activate', target, 'ability: Shell Armor');
				return this.chainModify(0.5);
			}
		},
	},
	immunity: {
		popupCategory: 'Immunities',
		inherit: true,
		desc: "Immune to Poison-type Moves; also immune to Poison and Toxic.",
		// "Type Immunity" tag: shown in the Pokedex's ability-adjusted type chart
		typeMatchup: { Poison: 0 },
		onTryHit(target, source, move) {
			if (target !== source && move.type === 'Poison') {
				this.add('-immune', target, '[from] ability: Immunity');
				return null;
			}
		},
	},
	thickfat: {
		popupCategory: 'Damage Reduction',
		inherit: true,
		desc: "Halves damage from Fire, Ice, and Electric-type Attacks.",
		// "Type Reduction" tag: shown in the Pokedex's ability-adjusted type chart
		typeMatchup: { Fire: 0.5, Ice: 0.5, Electric: 0.5 },
		onSourceModifyAtk(atk, attacker, defender, move) {
			if (['Ice', 'Fire', 'Electric'].includes(move.type)) {
				this.debug('Thick Fat weaken');
				this.add('-activate', defender, 'ability: Thick Fat');
				return this.chainModify(0.5);
			}
		},
		onSourceModifySpA(atk, attacker, defender, move) {
			if (['Ice', 'Fire', 'Electric'].includes(move.type)) {
				this.debug('Thick Fat weaken');
				this.add('-activate', defender, 'ability: Thick Fat');
				return this.chainModify(0.5);
			}
		},
	},
	// Canon abilities that only get a popupCategory (client "Ability pop-ups" setting); everything else stays canon
	prankster: {
		inherit: true,
		popupCategory: 'Move Modifier',
	},
	// Always-on abilities don't announce themselves on switch-in (user, 12/09/26: battle isn't where abilities are
	// learned). Their effects are unchanged; only the canon switch-in message is dropped.
	moldbreaker: {
		inherit: true,
		popupCategory: 'Full Modifier',
		onStart() {},
	},
	teravolt: {
		inherit: true,
		onStart() {},
	},
	turboblaze: {
		inherit: true,
		onStart() {},
	},
	pressure: {
		inherit: true,
		onStart() {},
	},
	intimidate: {
		inherit: true,
		popupCategory: 'Switch-In Effect',
	},
	drizzle: {
		inherit: true,
		popupCategory: 'Weather Setting',
	},
	// Renamed (design sheet, 12/09/26): Poison Touch is now Venomous Injector, Poison Point Poisonous Body, Fur Coat Dense Coat,
	// Fluffy Plush. The old abilities are retired; every species that had them uses the new name (pokedex.ts).
	poisontouch: { inherit: true, isNonstandard: 'Past' },
	poisonpoint: { inherit: true, isNonstandard: 'Past' },
	furcoat: { inherit: true, isNonstandard: 'Past' },
	fluffy: { inherit: true, isNonstandard: 'Past' },
	// Design sheet rows 1-9 (12/08/26). Readouts: each ability just prints its short description.
	vaporize: {
		num: 10008,
		name: "Vaporize",
		desc: "Immune to Water-type Moves.",
		popupCategory: 'Immunities',
		// "Type Immunity" tag: shown in the Pokedex's ability-adjusted type chart
		typeMatchup: { Water: 0 },
		onTryHit(target, source, move) {
			if (target !== source && move.type === 'Water') {
				this.add('-immune', target, '[from] ability: Vaporize');
				return null;
			}
		},
		flags: { breakable: 1 },
		rating: 3.5,
	},
	// Status Escalation family: the part that turns the holder's Burn/Poison/Frostbite/Stun into the severe version
	// is in scripts.ts (pokemon.trySetStatus); the immunities are here
	superheated: {
		num: 10009,
		name: "Superheated",
		desc: "Moves and Abilities that inflict Burn will inflict Scorch; also immune to Frostbite and Freeze.",
		popupCategory: 'Status Infliction',
		onSetStatus(status, target, source, effect) {
			if (!['fsb', 'frz'].includes(status.id) || effect?.effectType === 'Item') return;
			this.add('-immune', target, '[from] ability: Superheated');
			return false;
		},
		flags: { breakable: 1 },
		rating: 2.5,
	},
	// Flame Body is retired: Burning Body replaces it (design sheet note)
	flamebody: {
		inherit: true,
		isNonstandard: 'Past',
	},
	burningbody: {
		// Flame Body, renamed. Works on offense and defense
		num: 10010,
		name: "Burning Body",
		desc: "Contact has a 33% chance to Burn the Attacker or Target.",
		popupCategory: 'Status Infliction',
		...contactStatus('brn', 33, true, true),
		flags: {},
		rating: 2,
	},

	liquified: {
		num: 10011,
		name: "Liquified",
		desc: "Halves damage from Physical Attacks, but Water-type Attacks deal double damage.",
		popupCategory: 'Damage Reduction',
		// "Type Reduction" tag: shown in the Pokedex's ability-adjusted type chart (the Physical half isn't a type)
		typeMatchup: { Water: 2 },
		onSourceModifyDamage: costDamageReduction('Liquified', 'Water'),
		flags: { breakable: 1 },
		rating: 2,
	},

	extremepotency: {
		num: 10012,
		name: "Extreme Potency",
		desc: "Moves and Abilities that inflict Poison will inflict Toxic.",
		popupCategory: 'Status Infliction',
		flags: {},
		rating: 2.5,
	},
	belowzero: {
		num: 10013,
		name: "Below Zero",
		desc: "Moves and Abilities that inflict Frostbite will inflict Freeze; also immune to Burn and Scorch.",
		popupCategory: 'Status Infliction',
		onSetStatus(status, target, source, effect) {
			if (!['brn', 'scr'].includes(status.id) || effect?.effectType === 'Item') return;
			this.add('-immune', target, '[from] ability: Below Zero');
			return false;
		},
		flags: { breakable: 1 },
		rating: 2.5,
	},
	systemshocker: {
		num: 10014,
		name: "System Shocker",
		desc: "Moves and Abilities that inflict Stun will inflict Paralyze.",
		popupCategory: 'Status Infliction',
		flags: {},
		rating: 2.5,
	},
	// Type Innates (12/09/26): every Pokemon of a type has that type's ability just for being that type. These are not
	// slotted on species: the behavior is in scripts.ts (Fire, Grass) and the "Type Innates" rule (Water). The entries
	// exist for the readout (header + short description), the Pokedex description and the pop-up category.
	firetype: {
		num: 10015,
		name: "Fire Type",
		desc: "Immunity to Burn and Scorch.",
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	watertype: {
		num: 10016,
		name: "Water Type",
		desc: "Purges Non-Volatile Status Conditions 3 turns after infliction. (Lowers them by 1 stage if they are severe, does not reset on switch out)",
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	grasstype: {
		num: 10017,
		name: "Grass Type",
		desc: "Immunity to Powder Moves.",
		// Leech Seed is still blocked (canon Grass immunity, scripts.ts); it gets the Powder tag in the big move update
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	// Type Innates batch 2 (12/09/26): Ghost, Ice, Bug
	ghosttype: {
		num: 10018,
		name: "Ghost Type",
		desc: "Immunity to Spite and Curse. Immunity to being Trapped.",
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	icetype: {
		num: 10019,
		name: "Ice Type",
		desc: "Immunity to Frostbite and Freeze.",
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	bugtype: {
		num: 10020,
		name: "Bug Type",
		desc: "Immunity to Entry Hazards, other than Sticky Web.",
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	electrictype: {
		num: 10035,
		name: "Electric Type",
		desc: "Immunity to Stun and Paralyze.",
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	steeltype: {
		num: 10036,
		name: "Steel Type",
		desc: "Immunity to Phasing.",
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	cosmictype: {
		num: 10037,
		name: "Cosmic Type",
		desc: "Immunity to Foe Inflicted Sleep.",
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	// Design sheet rows 10-21 (12/09/26)
	densecoat: {
		// Fur Coat, renamed
		num: 10021,
		name: "Dense Coat",
		desc: "Halves damage from Physical Attacks, but Fire-type attacks deal double damage.",
		popupCategory: 'Damage Reduction',
		typeMatchup: { Fire: 2 },
		onSourceModifyDamage: costDamageReduction('Dense Coat', 'Fire'),
		flags: { breakable: 1 },
		rating: 3,
	},
	plush: {
		// Fluffy, renamed: Physical instead of Contact
		num: 10022,
		name: "Plush",
		desc: "Halves damage from Physical Attacks, but Fire-type attacks deal double damage.",
		popupCategory: 'Damage Reduction',
		typeMatchup: { Fire: 2 },
		onSourceModifyDamage: costDamageReduction('Plush', 'Fire'),
		flags: { breakable: 1 },
		rating: 3,
	},
	elastic: {
		num: 10023,
		name: "Elastic",
		desc: "Halves damage from Physical Attacks, but Ice-type attacks deal double damage.",
		popupCategory: 'Damage Reduction',
		typeMatchup: { Ice: 2 },
		onSourceModifyDamage: costDamageReduction('Elastic', 'Ice'),
		flags: { breakable: 1 },
		rating: 3,
	},
	mirrorarmor: {
		// Reworked: no longer bounces stat drops
		num: 240,
		name: "Mirror Armor",
		desc: "When damaged by a Special Attack, the Attacker takes 25% of the damage dealt or a flat 10% of their HP, " +
			"whichever is greater.",
		onDamagingHitOrder: 1,
		onDamagingHit(damage, target, source, move) {
			if (move.category === 'Special' && source !== target && source.hp) recoilDamage(this, damage, source, target);
		},
		flags: { breakable: 1 },
		rating: 2.5,
	},
	roughskin: {
		inherit: true,
		desc: "When damaged by a Contact Attack, the Attacker takes 25% of the damage dealt or a flat 10% of their HP, " +
			"whichever is greater.",
		onDamagingHit(damage, target, source, move) {
			if (this.checkMoveMakesContact(move, source, target, true)) recoilDamage(this, damage, source, target);
		},
	},
	analytic: {
		inherit: true,
		desc: "When moving after the Target, boost the Power of the Attack by 30%.",
		popupCategory: 'Power Booster',
		// only the target has to have moved already (canon: everyone)
		onBasePower(basePower, attacker, defender, move) {
			if (!defender || defender === attacker || this.queue.willMove(defender)) return;
			this.debug('Analytic boost');
			this.add('-activate', attacker, 'ability: Analytic');
			return this.chainModify([5325, 4096]);
		},
	},
	poisonousbody: {
		// Poison Point, renamed. Works on offense and defense
		num: 10024,
		name: "Poisonous Body",
		desc: "Contact has a 33% chance to Poison the Attacker or Target.",
		popupCategory: 'Status Infliction',
		...contactStatus('psn', 33, true, true),
		flags: {},
		rating: 2,
	},
	venomousinjector: {
		// Poison Touch, renamed
		num: 10025,
		name: "Venomous Injector",
		desc: "Contact Attacks from this Pokémon have a 50% chance to Poison.",
		popupCategory: 'Status Infliction',
		...contactStatus('psn', 50, false, true),
		flags: {},
		rating: 2.5,
	},
	redhot: {
		num: 10026,
		name: "Red Hot",
		desc: "Contact Attacks from this Pokémon have a 50% chance to Burn.",
		popupCategory: 'Status Infliction',
		...contactStatus('brn', 50, false, true),
		flags: {},
		rating: 2.5,
	},
	polluted: {
		num: 10027,
		name: "Polluted",
		desc: "Same-type Attacks and Contact have a 33% chance to Poison the Attacker or Target.",
		popupCategory: 'Status Infliction',
		// Poisonous Body, plus the holder's own STAB attacks (any kind, contact or not) can poison (user, 12/09/26)
		...contactStatus('psn', 33, true, true, (move, holder) => holder.hasType(move.type)),
		flags: {},
		rating: 2.5,
	},
	merciless: {
		inherit: true,
		desc: "Attacks into a Statused Target will always result in a Critical Hit; also immune to Charm.",
		// ANY kind of status (user, 12/09/26): a non-volatile one, or a volatile Status Condition (MERCILESS_VOLATILES)
		onModifyCritRatio(critRatio, source, target) {
			if (!target?.status && !MERCILESS_VOLATILES.some(id => target?.volatiles[id])) return;
			this.add('-activate', source, 'ability: Merciless');
			return 5;
		},
		onTryAddVolatile(status, target, source, effect) {
			if (status.id !== 'charm') return;
			if (effect?.effectType === 'Move') this.add('-immune', target, '[from] ability: Merciless');
			return null;
		},
		flags: { breakable: 1 },
	},
	compoundeyes: {
		inherit: true,
		desc: "Accuracy of Moves increased by 25%; also immune to Accuracy Drops.",
		popupCategory: 'Immunities',
		...sharpEyes('Compound Eyes'),
		flags: { breakable: 1 },
	},

	illuminate: {
		// Reworked (design sheet, 12/10/26)
		num: 35,
		name: "Illuminate",
		desc: "Boosts Accuracy of Moves by 15% for this Pokémon and Allies; also reduces the Power of all Dark and " +
			"Ghost-type Attacks by 25% while Active.",
		popupCategory: 'Damage Reduction',
		...fieldLight('Illuminate', ['Dark', 'Ghost']),
		flags: { breakable: 1 },
		rating: 2,
	},

	// Design sheet, Ready / Needs Update rows (12/10/26)
	noguard: {
		inherit: true,
		desc: "Moves to and from this Pokémon bypass Accuracy calculation.",
	},
	mudsport: {
		num: 10028,
		name: "Mud Sport",
		desc: "Boosts Accuracy of Moves by 15% for this Pokémon and Allies; also reduces the Power of all Fire and " +
			"Electric-type Attacks by 25% while Active.",
		popupCategory: 'Damage Reduction',
		...fieldLight('Mud Sport', ['Fire', 'Electric']),
		flags: { breakable: 1 },
		rating: 2,
	},
	keeneye: { inherit: true, isNonstandard: 'Past' },
	keeneyes: {
		// Keen Eye, renamed; every species that had it uses Keen Eyes (pokedex.ts)
		num: 10029,
		name: "Keen Eyes",
		desc: "Accuracy of Moves increased by 25%; also immune to Accuracy Drops.",
		popupCategory: 'Immunities',
		...sharpEyes('Keen Eyes'),
		flags: { breakable: 1 },
		rating: 3,
	},
	limber: {
		inherit: true,
		// 12/14/26: no longer immune to Stun / Paralysis; now also halves Retaliation damage
		desc: "Halves damage from Recoil, Crashing, and Retaliation.",
		popupCategory: 'Damage Reduction',
		onUpdate: undefined,
		onSetStatus: undefined,
		// Recoil: recoil moves (and Struggle); Crashing: High Jump Kick-style crash damage. Reads out when it halves.
		onDamage(damage, target, source, effect) {
			const crash = effect?.effectType === 'Move' && !!(effect as ActiveMove).hasCrashDamage;
			const retaliation = !!source && source !== target && RETALIATION.includes(effect?.id);
			if (!['recoil', 'strugglerecoil', 'confusioncrash'].includes(effect?.id) && !crash && !retaliation) return;
			this.add('-activate', target, 'ability: Limber');
			return Math.max(1, Math.floor(damage / 2));
		},
	},
	// ---- Hitmonchan (design sheet, 12/14/26) ----
	// Non-volatile statuses only (user, 12/14/26): volatile ones (Confusion, Flinch, Taunt...) still land
	vitalspirit: {
		inherit: true,
		desc: "Immune to Non-Volatile Status Infliction.",
		popupCategory: 'Immunities',
		onUpdate: undefined,
		onSetStatus(status, target, source, effect) {
			// Flame Orb and Toxic Orb retry every turn: block them quietly
			if (effect?.effectType !== 'Item') {
				this.add('-activate', target, 'ability: Vital Spirit');
				this.add('-message', `It protected ${target.name} from ${STATUS_LABELS[status.id] || status.name}!`);
			}
			return false;
		},
	},
	// "Switch-In Effects" (sheet Glossary): abilities that activate on switch-in, like Intimidate
	innerfocus: {
		inherit: true,
		desc: "Immune to Switch-In Effects, Confusion, and Flinch. Increases Accuracy by 10%.",
		popupCategory: 'Immunities',
		onTryAddVolatile(status, pokemon) {
			if (!['confusion', 'flinch', 'staggered'].includes(status.id)) return;
			this.add('-activate', pokemon, 'ability: Inner Focus');
			this.add('-message', `It protected ${pokemon.name} from ${status.id === 'confusion' ? 'being Confused' : 'Flinching'}!`);
			return null;
		},
		onTryBoost(boost, target, source, effect) {
			// the switch-in abilities that act on a foe
			if (!['intimidate', 'supersweetsyrup', 'dustcloud'].includes(effect?.id)) return;
			let stat: BoostID;
			for (stat in boost) {
				delete boost[stat];
				this.add('-fail', target, 'unboost', stat, '[from] ability: Inner Focus', `[of] ${target}`);
			}
		},
		// always on: no readout
		onSourceModifyAccuracyPriority: -1,
		onSourceModifyAccuracy(accuracy) {
			if (typeof accuracy !== 'number') return;
			return this.chainModify(1.1);
		},
	},
	extremeprecision: {
		num: 10038,
		name: "Extreme Precision",
		desc: "Super-Effective Attacks cannot Miss.",
		popupCategory: 'Move Modifier',
		onSourceAccuracy(accuracy, target, source, move) {
			if (typeof accuracy !== 'number' || move.category === 'Status') return;
			if (!target.runImmunity(move) || target.runEffectiveness(move) <= 0) return;
			if ((move.hit || 1) <= 1) this.add('-activate', source, 'ability: Extreme Precision');
			return true;
		},
		flags: {},
		rating: 3,
	},
	secondwind: {
		num: 10039,
		name: "Second Wind",
		desc: "When at full HP, survive any Attack on 1HP, then raise higher Offensive Stat and Speed by +1 Stage.",
		popupCategory: 'Damage Reduction',
		onDamagePriority: -30,
		onDamage(damage, target, source, effect) {
			if (target.hp !== target.maxhp || damage < target.hp || effect?.effectType !== 'Move') return;
			this.add('-ability', target, 'Second Wind');
			this.effectState.saved = true;
			return target.hp - 1;
		},
		onDamagingHit(damage, target) {
			if (!this.effectState.saved) return;
			this.effectState.saved = false;
			const stat = target.storedStats.atk >= target.storedStats.spa ? 'atk' : 'spa';
			this.boost({ [stat]: 1, spe: 1 }, target, target);
		},
		flags: { breakable: 1 },
		rating: 4,
	},
	boxer: {
		num: 10040,
		name: "Boxer",
		desc: "Increases the Power of Punching moves by 20%, and gives them +1 Priority on First Actionable Turn.",
		popupCategory: 'Power Booster',
		onBasePowerPriority: 23,
		onBasePower(basePower, attacker, defender, move) {
			if (!move.flags['punch']) return;
			this.add('-activate', attacker, 'ability: Boxer');
			return this.chainModify(1.2);
		},
		onModifyPriority(priority, pokemon, target, move) {
			// nothing done yet since switching in
			if (move?.flags['punch'] && !pokemon.activeMoveActions) return priority + 1;
		},
		flags: {},
		rating: 4,
	},
	corrosion: {
		inherit: true,
		desc: "Poison-type Attacks become Super Effective against Steel-types.",
		popupCategory: 'Move Modifier',
		// no longer poisons Poison / Steel types: see pokemon.setStatus in scripts.ts
		onModifyMove(move) {
			if (move.type !== 'Poison' || move.category === 'Status') return;
			const original = move.onEffectiveness;
			move.onEffectiveness = function (typeMod, target, type, activeMove) {
				if (type === 'Steel') return 1;
				return original?.call(this, typeMod, target, type, activeMove);
			};
		},
		onModifyDamage(damage, source, target, move) {
			if (move.type === 'Poison' && move.category !== 'Status' && target.hasType('Steel')) {
				this.add('-activate', source, 'ability: Corrosion');
			}
		},
	},
	skewer: {
		num: 10030,
		name: "Skewer",
		desc: "Increases the Power of Contact Piercing moves by 25%.",
		popupCategory: 'Power Booster',
		// "Piercing" is a move tag (flags.piercing); canon moves get it by hand
		onBasePowerPriority: 21,
		onBasePower(basePower, attacker, defender, move) {
			if (!move.flags['piercing'] || !move.flags['contact']) return;
			this.add('-activate', attacker, 'ability: Skewer');
			return this.chainModify(1.25);
		},
		flags: {},
		rating: 2.5,
	},
	unrelenting: {
		num: 10031,
		name: "Unrelenting",
		desc: "Can hit Targets attempting to Switch.",
		popupCategory: 'Move Modifier',
		// Pursuit's mechanic for any Attack (Extra Data: regular switches and pivoting both count). When a foe is about
		// to switch out and the holder still has an Attack aimed at it this turn, the holder uses it right now.
		onFoeBeforeSwitchOut(pokemon) {
			const holder = this.effectState.target as Pokemon;
			if (!holder.hp || !holder.isAdjacent(pokemon)) return;
			const action = this.queue.willMove(holder);
			if (action?.choice !== 'move' || action.move.category === 'Status') return;
			if (this.getTarget(holder, action.move, action.targetLoc) !== pokemon) return;
			if (!this.queue.cancelMove(holder)) return;
			this.add('-activate', holder, 'ability: Unrelenting');
			this.actions.runMove(action.move.id, holder, action.targetLoc);
		},
		flags: {},
		rating: 3,
	},
	guidedwinds: {
		num: 10032,
		name: "Guided Winds",
		desc: "Sets a 2-Turn Tailwind on Switch-In.",
		popupCategory: 'Switch-In Effect',
		onStart(pokemon) {
			const side = pokemon.side;
			if (side.getSideCondition('tailwind')) return;
			this.add('-activate', pokemon, 'ability: Guided Winds');
			if (side.addSideCondition('tailwind', pokemon)) side.sideConditions['tailwind'].duration = 2;
		},
		flags: {},
		rating: 3,
	},
	dustcloud: {
		num: 10033,
		name: "Dust Cloud",
		desc: "Lower Foe's Accuracy by -1 Stage on Switch-In.",
		popupCategory: 'Switch-In Effect',
		onStart(pokemon) {
			let activated = false;
			for (const target of pokemon.adjacentFoes()) {
				if (!activated) {
					this.add('-ability', pokemon, 'Dust Cloud');
					activated = true;
				}
				if (target.volatiles['substitute']) {
					this.add('-immune', target);
				} else {
					this.boost({ accuracy: -1 }, target, pokemon, null, true);
				}
			}
		},
		flags: {},
		rating: 2.5,
	},
	aerodynamics: {
		num: 10034,
		name: "Aerodynamics",
		desc: "Immune to Air-type moves, raise Speed by +1 Stage if targeted by one.",
		popupCategory: 'Immunities',
		// "Type Immunity" tag (Air is the Flying type's display name)
		typeMatchup: { Flying: 0 },
		onTryHit(target, source, move) {
			if (target === source || move.type !== 'Flying') return;
			if (!this.boost({ spe: 1 })) this.add('-immune', target, '[from] ability: Aerodynamics');
			return null;
		},
		flags: { breakable: 1 },
		rating: 3,
	},
	tintedlens: {
		inherit: true,
		desc: "Makes Resisted Same-Type moves deal x2 damage.",
		popupCategory: 'Power Booster',
		onModifyDamage(damage, source, target, move) {
			if (!source.hasType(move.type) || target.getMoveHitData(move).typeMod >= 0) return;
			this.add('-activate', source, 'ability: Tinted Lens');
			return this.chainModify(2);
		},
	},
	runaway: {
		inherit: true,
		desc: "Immune to Trapping. Pivot Moves have +1 Priority.",
		popupCategory: 'Move Modifier',
		// trapping immunity: pokemon.runTrappingImmunity in scripts.ts. Pivot moves = moves that switch the user out.
		onModifyPriority(priority, pokemon, target, move) {
			if (move?.selfSwitch) return priority + 1;
		},
		onModifyMove(move) {
			if (move.selfSwitch) this.add('-activate', this.effectState.target, 'ability: Run Away');
		},
	},
	shielddust: {
		inherit: true,
		desc: "Immune to Powder Moves, Secondary Effects, and Negative Weather/Celestial Effects.",
		popupCategory: 'Immunities',
		// Negative weather: Sandstorm / Hail chip damage (silent, like Overcoat). Celestial effects don't exist yet.
		onImmunity(type) {
			if (type === 'sandstorm' || type === 'hail' || type === 'powder') return false;
		},
		onTryHitPriority: 1,
		onTryHit(target, source, move) {
			if (move.flags['powder'] && target !== source && this.dex.getImmunity('powder', target)) {
				this.add('-immune', target, '[from] ability: Shield Dust');
				return null;
			}
		},
	},
};
