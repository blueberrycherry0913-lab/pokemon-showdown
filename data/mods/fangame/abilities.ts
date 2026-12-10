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

export const Abilities: import('../../../sim/dex-abilities').ModdedAbilityDataTable = {
	// Stench, renamed and reworked: no longer needs to attack
	rancidstench: {
		num: 10001,
		name: "Rancid Stench",
		desc: "Pokémon that do not share this ability have a 25% chance to Flinch.",
		shortDesc: "Pokémon that do not share this ability have a 25% chance to Flinch.",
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
		shortDesc: "Protects the Pokémon and its allies from Heal Block, Move Disable, Charm, and Rancid Stench Ability.",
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
		desc: "Immune to Non-Super Effective Projectile Moves.",
		shortDesc: "Immune to Non-Super Effective Projectile Moves.",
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
		shortDesc: "Speed boosted by 10%; increases to 50% in Harsh Sun or Grass Domain.",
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
		desc: "Attacking Stats are boosted by a percentage, based on the Pokémon's Current HP. " +
			"75% Boost at 100% HP, 0% Boost at 50% HP, and a -75% Debuff at 1%.",
		shortDesc: "Attacking Stats are boosted by a percentage, based on the Pokémon's Current HP. " +
			"75% Boost at 100% HP, 0% Boost at 50% HP, and a -75% Debuff at 1%.",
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
		shortDesc: "All Status and Conditional Moves will fail for all Active Pokémon.",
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
		shortDesc: "Airborne by default.",
		flags: { breakable: 1 },
		rating: 3.5,
	},
	pressurizedbarrel: {
		// the speed part is in scripts.ts (getActionSpeed)
		num: 10006,
		name: "Pressurized Barrel",
		desc: "Same-type Cannon Attacks act as if the Pokémon has 2.5x Speed. Ignores Speed boosts.",
		shortDesc: "Same-type Cannon Attacks act as if the Pokémon has 2.5x Speed. Ignores Speed boosts.",
		flags: {},
		rating: 2,
	},
	heavycannon: {
		popupCategory: 'Power Booster',
		num: 10007,
		name: "Heavy Cannon",
		desc: "Increases the Power of Cannon Moves by 25%.",
		shortDesc: "Increases the Power of Cannon Moves by 25%.",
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
		desc: "Immune to Critical Hits, and halves damage from Slicing Attacks.",
		shortDesc: "Immune to Critical Hits, and halves damage from Slicing Attacks.",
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
		desc: "Immune to Critical Hits, and halves damage from Slicing Attacks.",
		shortDesc: "Immune to Critical Hits, and halves damage from Slicing Attacks.",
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
		shortDesc: "Immune to Poison-type Moves; also immune to Poison and Toxic.",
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
		shortDesc: "Halves damage from Fire, Ice, and Electric-type Attacks.",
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
	poisontouch: {
		inherit: true,
		popupCategory: 'Status Infliction',
	},
	// Design sheet rows 1-9 (12/08/26). Readouts: each ability just prints its short description.
	vaporize: {
		num: 10008,
		name: "Vaporize",
		desc: "Immune to Water-type Moves.",
		shortDesc: "Immune to Water-type Moves.",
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
		desc: "Moves and Abilities that inflict Burn will inflict Scorch. Immune to Frostbite and Freeze.",
		shortDesc: "Burn will inflict Scorch. Immune to Frostbite and Freeze.",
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
		// Flame Body, renamed. Works on offense and defense (Poison Touch's offensive half is copied for the offense)
		num: 10010,
		name: "Burning Body",
		desc: "Contact has a 33% chance to Burn the Attacker or Target.",
		shortDesc: "Contact has a 33% chance to Burn the Attacker or Target.",
		popupCategory: 'Status Infliction',
		onDamagingHit(damage, target, source, move) {
			if (this.checkMoveMakesContact(move, source, target) && this.randomChance(33, 100)) {
				source.trySetStatus('brn', target);
			}
		},
		onSourceDamagingHit(damage, target, source, move) {
			// Shield Dust / Covert Cloak block the added effect, like Poison Touch
			if (target.hasAbility('shielddust') || target.hasItem('covertcloak')) return;
			if (this.checkMoveMakesContact(move, target, source) && this.randomChance(33, 100)) {
				target.trySetStatus('brn', source);
			}
		},
		flags: {},
		rating: 2,
	},
	liquified: {
		num: 10011,
		name: "Liquified",
		desc: "Halves damage from Physical Moves, but Water-type Attacks deal double damage.",
		shortDesc: "Halves damage from Physical Moves, but Water-type Attacks deal double damage.",
		popupCategory: 'Damage Reduction',
		// "Type Reduction" tag: shown in the Pokedex's ability-adjusted type chart (the Physical half isn't a type)
		typeMatchup: { Water: 2 },
		onSourceModifyDamage(damage, source, target, move) {
			// both halves apply to a Physical Water move (they net out to x1, but it still reads out: it did activate)
			let mod = 1;
			if (move.category === 'Physical') mod *= 0.5;
			if (move.type === 'Water') mod *= 2;
			if (move.category !== 'Physical' && move.type !== 'Water') return;
			this.add('-activate', target, 'ability: Liquified');
			return this.chainModify(mod);
		},
		flags: { breakable: 1 },
		rating: 2,
	},
	extremepotency: {
		num: 10012,
		name: "Extreme Potency",
		desc: "Moves and Abilities that inflict Poison will inflict Toxic.",
		shortDesc: "Poison will inflict Toxic.",
		popupCategory: 'Status Infliction',
		flags: {},
		rating: 2.5,
	},
	belowzero: {
		num: 10013,
		name: "Below Zero",
		desc: "Moves and Abilities that inflict Frostbite will inflict Freeze. Immune to Burn and Scorch.",
		shortDesc: "Frostbite will inflict Freeze. Immune to Burn and Scorch.",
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
		shortDesc: "Stun will inflict Paralyze.",
		popupCategory: 'Status Infliction',
		flags: {},
		rating: 2.5,
	},
	// Type Abilities (12/09/26): every Pokemon of a type has that type's ability just for being that type. These are not
	// slotted on species: the behavior is in scripts.ts (Fire, Grass) and the "Type Abilities" rule (Water). The entries
	// exist for the readout (header + short description), the Pokedex description and the pop-up category.
	firetype: {
		num: 10015,
		name: "Fire Type",
		desc: "Immunity to Burn and Scorch.",
		shortDesc: "Immunity to Burn and Scorch.",
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	watertype: {
		num: 10016,
		name: "Water Type",
		desc: "Purges Non-Volatile Status Conditions 3 turns after infliction. (Lowers them by 1 stage if they are severe, does not reset on switch out)",
		shortDesc: "Purges Non-Volatile Status Conditions 3 turns after infliction.",
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	grasstype: {
		num: 10017,
		name: "Grass Type",
		desc: "Immunity to Powder Moves/Abilities and Leech Seed.",
		shortDesc: "Immunity to Powder Moves/Abilities and Leech Seed.",
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	// Type Abilities batch 2 (12/09/26): Ghost, Ice, Bug
	ghosttype: {
		num: 10018,
		name: "Ghost Type",
		desc: "Immunity to Spite and Curse. Immunity to being Trapped.",
		shortDesc: "Immunity to Spite and Curse. Immunity to being Trapped.",
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	icetype: {
		num: 10019,
		name: "Ice Type",
		desc: "Immunity to Frostbite and Freeze.",
		shortDesc: "Immunity to Frostbite and Freeze.",
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
	bugtype: {
		num: 10020,
		name: "Bug Type",
		desc: "Immunity to Entry Hazards, other than Sticky Web.",
		shortDesc: "Immunity to Entry Hazards, other than Sticky Web.",
		popupCategory: 'Immunities',
		isNonstandard: 'Unobtainable',
		flags: {},
		rating: 0,
	},
};
