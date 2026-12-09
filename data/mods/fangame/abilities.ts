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
				if (this.randomChance(1, 4)) target.addVolatile('flinch', pokemon, this.effect);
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
		onModifySpe(spe, pokemon) {
			// Grass Domain isn't implemented yet: this is its hook (12/05/26). Once it exists as a
			// field condition with the id 'grassdomain', this starts working with no further changes.
			const grassDomain = !!this.field.pseudoWeather['grassdomain'];
			if (['sunnyday', 'desolateland'].includes(pokemon.effectiveWeather()) || grassDomain) {
				return this.chainModify(1.5);
			}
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
				return this.chainModify(1.25);
			}
		},
		flags: {},
		rating: 3,
	},
	// Backend made visible (12/08/26): the ability says so when it cancels a Critical Hit that was rolled
	battlearmor: {
		inherit: true,
		onCriticalHit(target) {
			this.add('-activate', target, 'ability: Battle Armor');
			return false;
		},
	},
	shellarmor: {
		popupCategory: 'Immunities',
		inherit: true,
		onCriticalHit(target) {
			this.add('-activate', target, 'ability: Shell Armor');
			return false;
		},
		desc: "Immune to Critical Hits, and halves damage from Slicing Moves.",
		shortDesc: "Immune to Critical Hits, and halves damage from Slicing Moves.",
		onSourceModifyDamage(damage, source, target, move) {
			if (move.flags['slicing']) {
				this.debug('Shell Armor weaken');
				// situational readout: the client picks the 'activateSlicing' line of this ability's text
				this.add('-activate', target, 'ability: Shell Armor', '[variant] Slicing');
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
				return this.chainModify(0.5);
			}
		},
		onSourceModifySpA(atk, attacker, defender, move) {
			if (['Ice', 'Fire', 'Electric'].includes(move.type)) {
				this.debug('Thick Fat weaken');
				return this.chainModify(0.5);
			}
		},
	},
	// Canon abilities that only get a popupCategory (client "Ability pop-ups" setting); everything else stays canon
	prankster: {
		inherit: true,
		popupCategory: 'Move Modifier',
	},
	moldbreaker: {
		inherit: true,
		popupCategory: 'Full Modifier',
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
};
