/**
 * Fan Game mod (12/05/26)
 *
 * Home for the fan game's battle changes. Built on top of the Champions mod
 * (Testing Standard started as a copy of Champions National Dex).
 *
 * All Abilities Active: every Pokemon has all of its abilities at once. The
 * extra abilities ("innates") are added as `ability:<id>` volatiles by the
 * "All Abilities Active" rule (rulesets.ts). The engine pieces needed for that
 * are borrowed from Showdown's own Pokebilities mod (data/mods/pokebilities),
 * so they stay in sync with upstream fixes:
 * - singleEvent: Neutralizing Gas as an innate still suppresses other abilities
 * - field.suppressingWeather: Air Lock / Cloud Nine work as innates
 * - pokemon.ignoringAbility / hasAbility: innates count as having the ability
 * - abilities that copy/swap/remove abilities (Trace, Mummy, Wandering Spirit, Receiver,
 *   Power of Alchemy, Neutralizing Gas) and Gastro Acid, applied in init() below
 *   (data files like abilities.ts aren't allowed to import, scripts are)
 * transformInto and formeChange are wrapped here instead of copied, because
 * Champions has its own formeChange and Pokebilities' copies are older.
 */
import { Pokemon } from '../../../sim/pokemon';
import { Scripts as ChampionsScripts } from '../champions/scripts';
import { Scripts as PokebilitiesScripts } from '../pokebilities/scripts';
import { Abilities as PokebilitiesAbilities } from '../pokebilities/abilities';
import { Moves as PokebilitiesMoves } from '../pokebilities/moves';

const INNATE_FORME_SOURCES: { [id: string]: string } = {
	'ability:disguise': 'disguise',
	'ability:iceface': 'iceface',
};

/** copy an entry's fields except the loader's `inherit` marker */
function withoutInherit<T extends object>(entry: T): Partial<T> {
	const { inherit, ...rest } = entry as T & { inherit?: boolean };
	return rest as Partial<T>;
}

/**
 * Fix (12/05/26): in Pokebilities, Neutralizing Gas as an innate removed itself from its
 * own user when it switched in, so it ended immediately. Same as Pokebilities' version
 * otherwise, but the user's own innates are only handled in the first loop (which keeps
 * Neutralizing Gas).
 */
function neutralizingGasSwitchIn(this: Battle, pokemon: Pokemon) {
	this.add('-ability', pokemon, 'Neutralizing Gas');
	pokemon.abilityState.ending = false;
	const strongWeathers = ['desolateland', 'primordialsea', 'deltastream'];
	// Remove setter's innates before the ability starts
	if (pokemon.m.innates && !pokemon.hasItem('Ability Shield')) {
		for (const innate of pokemon.m.innates) {
			if (this.dex.abilities.get(innate).flags['cantsuppress'] || innate === 'neutralizinggas') continue;
			pokemon.removeVolatile('ability:' + innate);
		}
	}
	for (const target of this.getAllActive()) {
		if (target.hasItem('Ability Shield')) {
			this.add('-block', target, 'item: Ability Shield');
			continue;
		}
		// Can't suppress a Tatsugiri inside of Dondozo already
		if (target.volatiles['commanding']) {
			continue;
		}
		if (target.illusion) {
			this.singleEvent('End', this.dex.abilities.get('Illusion'), target.abilityState, target, pokemon, 'neutralizinggas');
		}
		if (target.volatiles['slowstart']) {
			delete target.volatiles['slowstart'];
			this.add('-end', target, 'Slow Start', '[silent]');
		}
		if (strongWeathers.includes(target.getAbility().id)) {
			this.singleEvent('End', this.dex.abilities.get(target.getAbility().id), target.abilityState, target, pokemon, 'neutralizinggas');
		}
		if (target.m.innates && target !== pokemon) {
			for (const innate of target.m.innates) {
				if (this.dex.abilities.get(innate).flags['cantsuppress']) continue;
				target.removeVolatile('ability:' + innate);
			}
		}
	}
}

export const Scripts: ModdedBattleScriptsData = {
	gen: 9,
	inherit: 'champions',

	init() {
		for (const id in PokebilitiesAbilities) {
			Object.assign(this.modData('Abilities', id), withoutInherit(PokebilitiesAbilities[id as IDEntry]));
		}
		this.modData('Abilities', 'neutralizinggas').onSwitchIn = neutralizingGasSwitchIn;
		for (const id in PokebilitiesMoves) {
			const { condition, ...rest } = withoutInherit(PokebilitiesMoves[id as IDEntry]);
			const move = Object.assign(this.modData('Moves', id), rest);
			if (condition) move.condition = { ...move.condition, ...withoutInherit(condition) };
		}
	},

	singleEvent: PokebilitiesScripts.singleEvent,
	field: {
		suppressingWeather: PokebilitiesScripts.field!.suppressingWeather,
	},
	pokemon: {
		// keep every Champions change (targeting, speed, forme change, volatile clearing)
		...ChampionsScripts.pokemon,
		ignoringAbility: PokebilitiesScripts.pokemon!.ignoringAbility,
		hasAbility: PokebilitiesScripts.pokemon!.hasAbility,
		transformInto(pokemon, effect) {
			const transformed = Pokemon.prototype.transformInto.call(this, pokemon, effect ?? undefined);
			if (!transformed || this.battle.gen <= 2) return transformed;
			// Transform copies the target's abilities: drop our innates, take theirs
			for (const volatile of Object.keys(this.volatiles)) {
				if (volatile.startsWith('ability:')) this.removeVolatile(volatile);
			}
			for (const innate of (pokemon.m.innates || []) as ID[]) {
				if (this.ability === innate) continue;
				this.addVolatile('ability:' + innate, this);
			}
			return transformed;
		},
		formeChange(speciesId, source, isPermanent, abilitySlot = '0', message) {
			// Disguise / Ice Face as innates change forme without replacing the ability,
			// same as when they're the main ability
			if (source && INNATE_FORME_SOURCES[source.id]) {
				source = this.battle.dex.abilities.get(INNATE_FORME_SOURCES[source.id]);
			}
			return ChampionsScripts.pokemon!.formeChange!.call(this, speciesId, source, isPermanent, abilitySlot, message);
		},
	},
};
