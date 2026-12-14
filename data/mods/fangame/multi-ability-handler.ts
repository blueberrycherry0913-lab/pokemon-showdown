/**
 * All Abilities Active: the engine side (cleaned up 12/14/26).
 *
 * How it works:
 * - A Pokemon's main ability is `pokemon.ability`; every other one is an `ability:<id>` volatile while it is active
 *   (the "extra abilities"). The "All Abilities Active" rule (rulesets.ts) adds and removes them on switch in / out.
 * - `pokemon.m.innates` is the SPECIES list (Pokebilities' name for it; unrelated to Type Innates) used to rebuild
 *   those volatiles on switch in. What a Pokemon has right now is the volatiles (Mummy, Trace, Transform... change
 *   them), so read `extraAbilities`, not `m.innates`.
 * - Suppression (Neutralizing Gas, Gastro Acid, Dragon Maw) NEVER removes abilities. It is answered by
 *   `ignoringAbility`, which the engine already checks for every ability handler, extra ones included. So
 *   abilities come back by themselves, exactly as they were.
 * - An ability that is both the main one and an extra ability (Skill Swap, Role Play, a forme change...) acts once.
 *
 * The copy / swap abilities (Trace, Mummy, Wandering Spirit, Receiver, Power of Alchemy) are Showdown's Pokebilities
 * versions, so upstream fixes still arrive; they are wrapped so that `m.innates` is accurate while they run.
 */
import { Battle } from '../../../sim/battle';
import { toID } from '../../../sim/dex-data';
import type { Pokemon } from '../../../sim/pokemon';

const GAS = 'neutralizinggas' as ID;
const PRIMAL_WEATHERS = ['desolateland', 'primordialsea', 'deltastream'];

/** the extra abilities the Pokemon has right now */
export function extraAbilities(pokemon: Pokemon): ID[] {
	const extras: ID[] = [];
	for (const id in pokemon.volatiles) {
		if (id.startsWith('ability:')) extras.push(id.slice(8) as ID);
	}
	return extras;
}

function emitsGas(pokemon: Pokemon) {
	return pokemon.ability === GAS || !!pokemon.volatiles['ability:' + GAS];
}

/** runs one event on each of the Pokemon's abilities (main and extra) */
function eachAbility(battle: Battle, pokemon: Pokemon, run: (id: ID, effect: Effect, state: EffectState) => void) {
	run(pokemon.ability, pokemon.getAbility(), pokemon.abilityState);
	for (const id of extraAbilities(pokemon)) {
		const volatile = pokemon.volatiles['ability:' + id];
		if (id !== pokemon.ability && volatile) run(id, battle.dex.conditions.get('ability:' + id), volatile);
	}
}

/** field-wide effects of a Pokemon's abilities that have to be switched off the moment it loses them */
function endFieldAbilities(battle: Battle, target: Pokemon, source: Pokemon) {
	if (target.illusion) {
		battle.singleEvent('End', battle.dex.abilities.get('Illusion'), target.abilityState, target, source, 'neutralizinggas');
	}
	if (target.volatiles['slowstart']) {
		delete target.volatiles['slowstart'];
		battle.add('-end', target, 'Slow Start', '[silent]');
	}
	eachAbility(battle, target, (id, effect, state) => {
		if (PRIMAL_WEATHERS.includes(id)) battle.singleEvent('End', effect, state, target, source, 'neutralizinggas');
	});
}

/** a Pokemon just lost its abilities (Gastro Acid, Dragon Maw): call once the suppressing volatile is in place */
export function shutDownAbilities(battle: Battle, pokemon: Pokemon) {
	eachAbility(battle, pokemon, (id, effect, state) => {
		battle.singleEvent('End', effect, state, pokemon, pokemon, 'gastroacid');
	});
}

/** they are back: restart the ones that act on the field (the caller has already removed the suppression) */
export function restoreAbilities(battle: Battle, pokemon: Pokemon) {
	if (!pokemon.hp || pokemon.ignoringAbility()) return;
	eachAbility(battle, pokemon, (id, effect, state) => {
		if (id === GAS) battle.singleEvent('SwitchIn', effect, state, pokemon);
		if (PRIMAL_WEATHERS.includes(id)) battle.singleEvent('Start', effect, state, pokemon);
	});
}

/** Neutralizing Gas: it never disables its user's other abilities, only other Pokemon's */
export function neutralizingGasSwitchIn(this: Battle, pokemon: Pokemon) {
	this.add('-ability', pokemon, 'Neutralizing Gas');
	pokemon.abilityState.ending = false;
	for (const target of this.getAllActive()) {
		if (target === pokemon) continue;
		if (target.hasItem('Ability Shield')) {
			this.add('-block', target, 'item: Ability Shield');
			continue;
		}
		// Can't suppress a Tatsugiri inside of Dondozo already
		if (target.volatiles['commanding']) continue;
		endFieldAbilities(this, target, pokemon);
	}
}

export function neutralizingGasEnd(this: Battle, source: Pokemon) {
	if (source.transformed) return;
	for (const pokemon of this.getAllActive()) {
		if (pokemon !== source && pokemon.hasAbility('Neutralizing Gas')) return;
	}
	this.add('-end', source, 'ability: Neutralizing Gas');
	// marks the gas as gone, so ignoringAbility stops counting it while the others restart
	if (source.abilityState.ending) return;
	source.abilityState.ending = true;
	const sortedActive = this.getAllActive();
	this.speedSort(sortedActive);
	for (const pokemon of sortedActive) {
		if (pokemon === source || pokemon.hasItem('abilityshield')) continue;
		eachAbility(this, pokemon, (id, effect, state) => {
			if (this.dex.abilities.get(id).flags['cantsuppress']) return;
			this.singleEvent('Start', effect, state, pokemon);
			if (id === 'gluttony') pokemon.abilityState.gluttony = false;
		});
	}
}

export function ignoringAbility(this: Pokemon) {
	if (this.battle.gen >= 5 && !this.isActive) return true;

	// Certain Abilities won't activate while Transformed, even if they ordinarily couldn't be suppressed (e.g. Disguise)
	if (this.getAbility().flags['notransform'] && this.transformed) return true;
	if (this.getAbility().flags['cantsuppress']) return false;
	if (this.volatiles['gastroacid'] || this.volatiles['abilitydisable']) return true;

	// a Neutralizing Gas user is never suppressed by gas
	if (this.hasItem('Ability Shield') || emitsGas(this) || this.volatiles['commanding']) return false;
	// can't use hasAbility here because it would lead to infinite recursion
	return this.battle.getAllActive().some(pokemon => (
		emitsGas(pokemon) && !pokemon.volatiles['gastroacid'] && !pokemon.volatiles['abilitydisable'] &&
		!pokemon.transformed && !pokemon.abilityState.ending
	));
}

export function hasAbility(this: Pokemon, ability: string | string[]): boolean {
	if (this.ignoringAbility()) return false;
	if (Array.isArray(ability)) return ability.some(id => this.hasAbility(id));
	const id = toID(ability);
	return this.ability === id || !!this.volatiles['ability:' + id];
}

/** Air Lock / Cloud Nine, main or extra */
export function suppressingWeather(this: { battle: Battle }) {
	return this.battle.getAllActive().some(pokemon => (
		!pokemon.fainted && !pokemon.ignoringAbility() &&
		[pokemon.ability, ...extraAbilities(pokemon)].some(id => this.battle.dex.abilities.get(id).suppressWeather)
	));
}

/** an extra ability that duplicates the main ability stays quiet, so it never acts twice */
export function findPokemonEventHandlers(this: Battle, pokemon: Pokemon, callbackName: string, getKey?: 'duration') {
	const handlers = Battle.prototype.findPokemonEventHandlers.call(this, pokemon, callbackName, getKey);
	const duplicate = 'ability:' + pokemon.ability;
	if (!pokemon.volatiles[duplicate]) return handlers;
	return handlers.filter(handler => handler.effect.id !== duplicate);
}

/**
 * Runs `action` (a Pokebilities copy / swap handler, which reads `m.innates`) with those lists matching what the given
 * active Pokemon really have, then puts the species lists back.
 */
export function withCurrentExtras<T>(pokemon: (Pokemon | null | undefined)[], action: () => T): T {
	const saved: [Pokemon, unknown][] = [];
	for (const target of pokemon) {
		if (!target?.isActive || target.fainted || !target.m.innates) continue;
		saved.push([target, target.m.innates]);
		target.m.innates = extraAbilities(target);
	}
	try {
		return action();
	} finally {
		for (const [target, extras] of saved) target.m.innates = extras;
	}
}
