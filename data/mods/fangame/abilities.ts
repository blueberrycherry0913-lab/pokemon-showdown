/**
 * Fan Game abilities (12/05/26). Plain data only: data files can't import.
 * Entries with `inherit: true` change an existing ability; the rest are new.
 */
export const Abilities: import('../../../sim/dex-abilities').ModdedAbilityDataTable = {
	// Stench, renamed and reworked: no longer needs to attack
	rancidstench: {
		num: 10001,
		name: "Rancid Stench",
		desc: "Each turn, every other Pokemon on the field that does not have this Ability has a 25% chance to flinch.",
		shortDesc: "Each turn, Pokemon without this Ability have a 25% chance to flinch.",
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
		desc: "This Pokemon and its allies cannot be affected by Attract, Charm, Heal Block, any \"Move Disable\" effect (Disable, Encore, Taunt, Torment), or Rancid Stench.",
		shortDesc: "Protects user/allies from Attract, Charm, Heal Block, Move Disable effects, Rancid Stench.",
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
		desc: "This Pokemon is immune to Projectile moves that are not super effective against its original typing (type changes are ignored).",
		shortDesc: "Immune to non-super-effective Projectile moves (original typing).",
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
		desc: "This Pokemon's Speed is multiplied by 1.1. In Harsh Sun or Grass Domain, it is multiplied by 1.5 instead.",
		shortDesc: "Speed x1.1; x1.5 in Harsh Sun or Grass Domain.",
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
		desc: "If a Pokemon uses a Fire-, Ice-, or Electric-type attack against this Pokemon, that Pokemon's offensive stat is halved when calculating the damage to this Pokemon.",
		shortDesc: "Fire-, Ice-, and Electric-type attacks against this Pokemon deal half damage.",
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
