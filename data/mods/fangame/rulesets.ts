export const Rulesets: import('../../../sim/dex-formats').ModdedFormatDataTable = {
	allabilitiesactive: {
		effectType: 'Rule',
		name: 'All Abilities Active',
		desc: "Fan game: every Pok&eacute;mon has all of its abilities active at once.",
		// Based on Showdown's Pokebilities format, but every ability slot counts (including
		// Hidden and Special). The set's own ability is the "main" one; the rest are added
		// as innate `ability:<id>` volatiles while the Pokemon is active.
		// Abilities banned in the format (e.g. Shadow Tag, Arena Trap, Moody) are simply not
		// given as extras, so Pokemon that have one can still be used.
		onChangeSet(set) {
			// The teambuilder has no Ability box, so the set's "main" ability is just whatever got
			// filled in. If it's banned (e.g. Garchomp's Sand Veil), swap it for an allowed one so
			// the Pokemon stays usable; the banned ability is then not active in battle.
			const species = this.dex.species.get(set.species);
			if (!species.exists) return;
			const allowed = Object.values(species.abilities)
				.filter(name => name && !this.ruleTable.check('ability:' + this.toID(name)));
			if (!allowed.length) return; // nothing allowed: the normal ability check reports it
			if (!allowed.some(name => this.toID(name) === this.toID(set.ability))) set.ability = allowed[0];
		},
		onBegin() {
			this.add('rule', 'All Abilities Active: Pokémon have all of their abilities at once');
			for (const pokemon of this.getAllPokemon()) {
				const innates: ID[] = [];
				for (const name of Object.values(pokemon.species.abilities)) {
					const id = this.toID(name);
					if (!id || id === pokemon.ability || innates.includes(id)) continue;
					if (this.ruleTable.check('ability:' + id)) continue; // banned
					innates.push(id);
				}
				pokemon.m.innates = innates;
			}
		},
		onBeforeSwitchIn(pokemon) {
			if (!pokemon.m.innates) return;
			for (const innate of pokemon.m.innates as ID[]) {
				if (pokemon.hasAbility(innate)) continue;
				const effect = 'ability:' + innate;
				pokemon.volatiles[effect] = this.initEffectState({ id: effect, target: pokemon });
			}
		},
		onSwitchOut(pokemon) {
			for (const innate of Object.keys(pokemon.volatiles).filter(i => i.startsWith('ability:'))) {
				pokemon.removeVolatile(innate);
			}
		},
		onFaint(pokemon) {
			for (const innate of Object.keys(pokemon.volatiles).filter(i => i.startsWith('ability:'))) {
				const innateEffect = this.dex.conditions.get(innate) as Effect;
				this.singleEvent('End', innateEffect, null, pokemon);
			}
		},
		onAfterMega(pokemon) {
			// Mega Evolution replaces all abilities with the Mega's ability
			for (const innate of Object.keys(pokemon.volatiles).filter(i => i.startsWith('ability:'))) {
				pokemon.removeVolatile(innate);
			}
			pokemon.m.innates = undefined;
		},
	},
	zeroivs: {
		effectType: 'Rule',
		name: 'Zero IVs',
		desc: "Fan game: every Pok&eacute;mon has 0 IVs in every stat instead of 31 (stats are calculated with 0).",
		onChangeSet(set) {
			set.ivs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
		},
	},
};
