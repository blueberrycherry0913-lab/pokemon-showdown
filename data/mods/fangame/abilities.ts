/**
 * Fan Game abilities (12/05/26). Plain data only: data files can't import.
 * Descriptions are the design sheet's text, word for word.
 * Entries with `inherit: true` change an existing ability; the rest are new.
 */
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
	thickfat: {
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
};
