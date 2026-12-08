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
 * - pokemon.hasAbility: innates count as having the ability (ignoringAbility is adapted below)
 * - abilities that copy/swap/remove abilities (Trace, Mummy, Wandering Spirit, Receiver,
 *   Power of Alchemy, Neutralizing Gas) and Gastro Acid, applied in init() below
 *   (data files like abilities.ts aren't allowed to import, scripts are)
 * transformInto and formeChange are wrapped here instead of copied, because
 * Champions has its own formeChange and Pokebilities' copies are older.
 */
import { Battle } from '../../../sim/battle';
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
 * Neutralizing Gas switch-in, based on Pokebilities' version with two fan-game changes:
 * - Fix (12/05/26): as an innate it removed itself from its own user, so it ended immediately.
 * - Design (12/05/26): it never disables its user's other abilities, only other Pokemon's
 *   (Pokebilities removed the user's other innates). See also ignoringAbility below.
 */
function neutralizingGasSwitchIn(this: Battle, pokemon: Pokemon) {
	this.add('-ability', pokemon, 'Neutralizing Gas');
	pokemon.abilityState.ending = false;
	const strongWeathers = ['desolateland', 'primordialsea', 'deltastream'];
	for (const target of this.getAllActive()) {
		if (target === pokemon) continue; // the user keeps all of its own abilities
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
		if (target.m.innates) {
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
		// TESTER (12/07/26) learns every move that exists in this mod, so new custom moves are picked up automatically
		const testerLearnset: NonNullable<import('../../../sim/dex-species').LearnsetData['learnset']> = {};
		for (const id in this.data.Moves) testerLearnset[id as ID] = ['9M'];
		this.data.Learnsets.tester = { learnset: testerLearnset };
		for (const id in PokebilitiesAbilities) {
			Object.assign(this.modData('Abilities', id), withoutInherit(PokebilitiesAbilities[id as IDEntry]));
		}
		this.modData('Abilities', 'neutralizinggas').onSwitchIn = neutralizingGasSwitchIn;
		// Rock and Ground are being merged into Earth (12/05/26): neutralize every matchup they take part in.
		// Only the type keys are zeroed; weather/status immunities (sandstorm etc.) stay as they were.
		for (const id of Object.keys(this.data.TypeChart)) {
			const typeData = this.modData('TypeChart', id);
			const damageTaken = { ...typeData.damageTaken };
			for (const key in damageTaken) {
				const merged = id === 'rock' || id === 'ground';
				if (key === 'Rock' || key === 'Ground' || (merged && /^[A-Z]/.test(key))) damageTaken[key] = 0;
			}
			typeData.damageTaken = damageTaken;
		}
		// "Move Disable" tag (12/05/26): abilities that block it (Aroma Veil) block all of these
		for (const id of ['disable', 'encore', 'taunt', 'torment']) {
			const move = this.modData('Moves', id);
			move.flags = { ...move.flags, movedisable: 1 };
		}
		// "Conditional" move tag (12/06/26): Honorbound blocks these
		const suckerPunch = this.modData('Moves', 'suckerpunch');
		suckerPunch.flags = { ...suckerPunch.flags, conditional: 1 };
		for (const id in PokebilitiesMoves) {
			const { condition, ...rest } = withoutInherit(PokebilitiesMoves[id as IDEntry]);
			const move = Object.assign(this.modData('Moves', id), rest);
			if (condition) move.condition = { ...move.condition, ...withoutInherit(condition) };
		}
	},

	// Champions' stat formula with 0 IVs instead of a fixed 31 (fan game design, 12/05/26).
	// Without the Level Clause Mod there are no IVs in the formula, so that branch is Champions' as is.
	statModify(baseStats, set, statName) {
		if (!this.ruleTable.has('levelclausemod')) {
			return ChampionsScripts.statModify!.call(this, baseStats, set, statName);
		}
		const tr = this.trunc;
		const stat = baseStats[statName];
		const evs = set.evs[statName];
		const level = set.level;
		const iv = 0;
		if (statName === 'hp') {
			return tr((2 * stat + iv + Math.max(2 * evs - 1, 0)) * level / 100) + level + 10;
		}
		let value = tr((2 * stat + iv + Math.max(2 * evs - 1, 0)) * level / 100) + 5;
		const nature = this.dex.natures.get(set.nature);
		if (nature.plus === statName) {
			value = tr(tr(value * 110, 16) / 100);
		} else if (nature.minus === statName) {
			value = tr(tr(value * 90, 16) / 100);
		}
		return value;
	},

	// Pressurized Barrel (12/06/26): same-type Cannon moves are ordered as if the user had 2.5x of its
	// Speed, ignoring Speed boosts. Everything else is the normal order.
	getActionSpeed(action) {
		Battle.prototype.getActionSpeed.call(this, action);
		const pokemon: Pokemon | undefined = action.pokemon;
		if (action.choice !== 'move' || !pokemon || !pokemon.hasAbility('pressurizedbarrel')) return;
		const move = this.dex.moves.get(action.move.id);
		if (!move.flags['cannon'] || !pokemon.hasType(move.type)) return;
		const speed = pokemon.getStat('spe', true, false) * 2.5;
		action.speed = this.field.getPseudoWeather('trickroom') ? -speed : speed;
	},

	singleEvent: PokebilitiesScripts.singleEvent,
	field: {
		suppressingWeather: PokebilitiesScripts.field!.suppressingWeather,
	},
	pokemon: {
		// keep every Champions change (targeting, speed, forme change, volatile clearing)
		...ChampionsScripts.pokemon,
		// Pokebilities' version, except a Pokemon with Neutralizing Gas as an extra ability is
		// never suppressed by its own gas (same as when it's the main ability)
		ignoringAbility() {
			if (this.battle.gen >= 5 && !this.isActive) return true;

			// Certain Abilities won't activate while Transformed, even if they ordinarily couldn't be suppressed (e.g. Disguise)
			if (this.getAbility().flags['notransform'] && this.transformed) return true;
			if (this.getAbility().flags['cantsuppress']) return false;
			if (this.volatiles['gastroacid']) return true;

			// Check if any active pokemon have the ability Neutralizing Gas
			if (this.hasItem('Ability Shield') || this.ability === ('neutralizinggas' as ID) ||
				this.volatiles['ability:neutralizinggas']) return false;
			for (const pokemon of this.battle.getAllActive()) {
				// can't use hasAbility because it would lead to infinite recursion
				if ((pokemon.m.innates?.includes('neutralizinggas') || pokemon.ability === ('neutralizinggas' as ID)) &&
					!pokemon.volatiles['gastroacid'] && !pokemon.transformed &&
					!pokemon.abilityState.ending && !this.volatiles['commanding']) {
					return true;
				}
			}

			return false;
		},
		hasAbility: PokebilitiesScripts.pokemon!.hasAbility,
		// Status Escalation (12/06/26): a Poisoned Pokemon that gets poisoned again becomes Badly Poisoned (Toxic); likewise Burned -> Scorched
		trySetStatus(status, source = null, sourceEffect = null) {
			const id = typeof status === 'string' ? status : status.id;
			if (this.status === 'psn' && (id === 'psn' || id === 'tox')) {
				return this.setStatus('tox', source, sourceEffect);
			}
			if (this.status === 'brn' && (id === 'brn' || id === 'scr')) {
				return this.setStatus('scr', source, sourceEffect);
			}
			return Pokemon.prototype.trySetStatus.call(this, status, source, sourceEffect);
		},
		// Airborne / Grounded states (12/07/26). Every Pokemon is Grounded by default. Air type (Flying), Levitate,
		// the Airborne ability, Magnet Rise, Telekinesis and Air Balloon make it Airborne (Gravity, Ingrain, Smack Down
		// and Iron Ball force Grounded), all decided by getState(). The state does nothing by itself: canon's "not
		// grounded" effects (Ground immunity, hazards, terrain, Arena Trap...) are switched off, so isGrounded()
		// always says true here. The only rule so far is the "Grounded" move tag, which can't hit an Airborne target
		// (see runImmunity), and no move carries it yet.
		isGrounded() {
			return true;
		},
		getState() {
			if (Pokemon.prototype.isGrounded.call(this) !== true) return 'Airborne';
			if (!this.hasAbility('airborne') || this.battle.suppressingAbility(this)) return 'Grounded';
			// the same things that force Grounded in canon's isGrounded also override the ability
			const item = this.ignoringItem() ? '' : this.item;
			if ('gravity' in this.battle.field.pseudoWeather || 'ingrain' in this.volatiles ||
				'smackdown' in this.volatiles || item === 'ironball') return 'Grounded';
			return 'Airborne';
		},
		runImmunity(source, message) {
			if (typeof source !== 'string' && source.flags['grounded'] && this.getState() === 'Airborne') {
				if (message) this.battle.add('-immune', this);
				return false;
			}
			return Pokemon.prototype.runImmunity.call(this, source, message);
		},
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
