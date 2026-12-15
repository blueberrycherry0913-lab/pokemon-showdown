/**
 * Fan Game mod (12/05/26)
 *
 * Home for the fan game's battle changes. Built on top of the Champions mod
 * (Testing Standard started as a copy of Champions National Dex).
 *
 * All Abilities Active (every Pokemon has all of its abilities at once) lives in multi-ability-handler.ts. A few
 * copy / swap
 * abilities are borrowed from Showdown's own Pokebilities mod (data/mods/pokebilities), applied in init() below (data
 * files like abilities.ts aren't allowed to import, scripts are). transformInto and formeChange are wrapped here
 * instead of copied, because Champions has its own formeChange.
 */
import { Battle } from '../../../sim/battle';
import { BattleActions } from '../../../sim/battle-actions';
import { Pokemon } from '../../../sim/pokemon';
import { toID } from '../../../sim/dex-data';
import { Scripts as ChampionsScripts } from '../champions/scripts';
import { Abilities as PokebilitiesAbilities } from '../pokebilities/abilities';
import { AbilityInfo } from './ability-info';
import * as MultiAbility from './multi-ability-handler';

const EXTRA_FORME_SOURCES: { [id: string]: string } = {
	'ability:disguise': 'disguise',
	'ability:iceface': 'iceface',
};

const RENAMED_MOVES: { [id: string]: string } = {
	venomousfang: 'poisonfang', psykerfang: 'psychicfangs', alloybeam: 'steelbeam', shieldsdance: 'irondefense',
	powerdance: 'bulkup', viciousdance: 'dragondance', channelaura: 'nastyplot', reinforceaura: 'amnesia',
	balancedaura: 'calmmind',
};

/** Glancing Hits (12/08/26): did `target` Glance on this use of `move`? (move.glancingTargets is set in hitStepAccuracy) */
function isGlancing(move: ActiveMove, target: Pokemon | false | null | undefined, anyTarget = false) {
	const list = move.glancingTargets;
	if (!list?.length) return false;
	return anyTarget || (!!target && list.includes(target));
}

/**
 * One accuracy resolution (12/08/26, design sheet 5.5). Damaging, non-OHKO moves get up to two rolls at the same
 * accuracy (first success = hit, second = Glancing Hit); a Flinched user's damaging move gets one roll and a success
 * is always a Glancing Hit; Status and OHKO moves get one roll and never glance. `true` accuracy always passes.
 */
function resolveAccuracy(battle: Battle, pokemon: Pokemon, move: ActiveMove, accuracy: number | true) {
	const canGlance = move.category !== 'Status' && !move.ohko;
	const roll = () => accuracy === true || battle.randomChance(accuracy, 100);
	if (canGlance && pokemon.volatiles['flinch']) return roll() ? 'glance' : 'miss';
	if (roll()) return 'hit';
	return canGlance && roll() ? 'glance' : 'miss';
}

/** copy an entry's fields except the loader's `inherit` marker */
function withoutInherit<T extends object>(entry: T): Partial<T> {
	const { inherit, ...rest } = entry as T & { inherit?: boolean };
	return rest as Partial<T>;
}

/** Status Escalation abilities: the inflicter's minor status becomes the severe one (see Pokemon#trySetStatus) */
/** Type Innates that make a type immune to some statuses (see Pokemon#trySetStatus) */
const TYPE_STATUS_BLOCKS: { type: string, statuses: string[], foeOnly?: boolean }[] = [
	{ type: 'Fire', statuses: ['brn', 'scr'] },
	{ type: 'Ice', statuses: ['fsb', 'frz'] },
	{ type: 'Ghost', statuses: ['spt', 'cur'] },
	{ type: 'Electric', statuses: ['stun', 'par'] },
	// Cosmic: only Sleep a foe inflicts (Rest, or an ally's move, still works)
	{ type: 'Cosmic', statuses: ['slp'], foeOnly: true },
];

const STATUS_ESCALATORS = [
	{ ability: 'superheated', name: 'Superheated', from: 'brn', to: 'scr' },
	{ ability: 'extremepotency', name: 'Extreme Potency', from: 'psn', to: 'tox' },
	{ ability: 'belowzero', name: 'Below Zero', from: 'fsb', to: 'frz' },
	{ ability: 'systemshocker', name: 'System Shocker', from: 'stun', to: 'par' },
];

/*
 * Two Held Items (12/13/26; cleaned-up version of the archived two-item system).
 * A Pokemon can hold two items at once, but only ever starts with one: the second is gained in battle (Thief, Covet,
 * Pickpocket, Magician, Bestow, ...). Both work.
 * - `pokemon.item` is always the LAST-ACQUIRED item, so all stock item code (Trick, Thief, Fling...) acts on it.
 * - The other one is `pokemon.m.item2`; while active it is an `item:<id>` volatile (like the extra abilities), so
 *   the engine runs its handlers with no changes to sim/.
 * - To act on the second item, the two are swapped, the stock code runs, and they are swapped back.
 */
function secondItem(pokemon: Pokemon): ID {
	return (pokemon.m.item2 as ID) || '';
}

function setSecondItem(pokemon: Pokemon, id: ID, state?: EffectState) {
	const old = secondItem(pokemon);
	if (old) delete pokemon.volatiles['item:' + old];
	pokemon.m.item2 = id;
	if (!id || !pokemon.isActive) return;
	const volatile = state || pokemon.battle.initEffectState({ id: 'item:' + id, target: pokemon });
	volatile.id = 'item:' + id;
	pokemon.volatiles['item:' + id] = volatile;
}

function swapHeldItems(pokemon: Pokemon) {
	const front = pokemon.item;
	const back = secondItem(pokemon);
	const backState = back ? pokemon.volatiles['item:' + back] : undefined;
	setSecondItem(pokemon, front, front ? pokemon.itemState : undefined);
	pokemon.item = back;
	pokemon.itemState = backState || pokemon.battle.initEffectState({ id: back, target: pokemon });
	pokemon.itemState.id = back;
}

/** Runs `action` with the second item in front, if the front one doesn't match and the second does */
function withItem<T>(pokemon: Pokemon, matches: (item: Item) => boolean, action: () => T): T {
	const back = secondItem(pokemon);
	const items = pokemon.battle.dex.items;
	if (!back || (pokemon.item && matches(pokemon.getItem())) || !matches(items.getByID(back))) return action();
	swapHeldItems(pokemon);
	const result = action();
	swapHeldItems(pokemon);
	return result;
}

/** A Pokemon left with only its second item holds it as its normal item */
function promoteItem(pokemon: Pokemon) {
	if (!pokemon.item && secondItem(pokemon)) swapHeldItems(pokemon);
}

/**
 * Runs `action` (a steal, gift or restore written for one item slot) so that a Pokemon holding one item counts as
 * having room. Mega Stones and Z-Crystals stay in front. `other` is who the item would come from, for the readout.
 */
function gainingItem<T>(pokemon: Pokemon, action: () => T, other?: Pokemon): T {
	promoteItem(pokemon);
	if (secondItem(pokemon) && other && other !== pokemon && other.item) {
		pokemon.battle.add('-activate', pokemon, 'Full Hands');
	}
	if (!pokemon.item || secondItem(pokemon)) return action();
	swapHeldItems(pokemon);
	const result = action();
	if (!pokemon.item) {
		swapHeldItems(pokemon);
		return result;
	}
	// tells the client that the item it held before is still held
	pokemon.battle.add('-hold2', pokemon);
	const older = pokemon.battle.dex.items.getByID(secondItem(pokemon));
	if (older.megaStone || older.zMove) swapHeldItems(pokemon);
	return result;
}

/** Whether the effect running right now belongs to this Pokemon's second item */
function isSecondItemFiring(pokemon: Pokemon) {
	const back = secondItem(pokemon);
	return !!back && pokemon.battle.effectState === pokemon.volatiles['item:' + back];
}

const isBerry = (item: Item) => item.isBerry;
const isFood = (item: Item) => item.isBerry || item.id === 'leftovers';
const isChoice = (item: Item) => !!item.isChoice;
const isKnockable = (item: Item) => item.exists && !item.megaStone && !item.zMove;

/** Wraps the data entry's handler `event` (if it has one) in `wrapper` */
function wrapHandler(entry: any, event: string, wrapper: (original: () => any, args: any[], battle: Battle) => any) {
	const original = entry?.[event];
	if (!original) return;
	entry[event] = function (this: Battle, ...args: any[]) {
		return wrapper(() => original.apply(this, args), args, this);
	};
}

/**
 * Confusion (12/13/26): a confused Pokemon's attack that misses or is blocked (protection, immunity, a move-blocking
 * ability or weather) costs it 25% of its max HP. A plain failure doesn't, and status moves are untouched.
 */
function confusionCrash(battle: Battle, pokemon: Pokemon, move: ActiveMove) {
	if (move.category === 'Status') return;
	if (!pokemon.hp || !pokemon.volatiles['confusion']?.acting || move.hasBounced) return;
	if (pokemon.hasAbility('magicguard')) {
		battle.add('-activate', pokemon, 'ability: Magic Guard');
		return;
	}
	const hpBefore = pokemon.hp;
	const amount = battle.clampIntRange(Math.round(pokemon.baseMaxhp / 4), 1);
	battle.damage(amount, pokemon, pokemon, battle.dex.conditions.get('confusioncrash'));
	battle.runEvent('EmergencyExit', pokemon, pokemon, undefined, hpBefore);
}

export const Scripts: ModdedBattleScriptsData = {
	// Stat Stages (12/11/26): every stage is worth +0.25x (a drop is the reciprocal) and the cap is 8 stages, so +8 is
	// 3x and -8 is 1/3x. Applies to Atk/Def/SpA/SpD/Spe only.
	// TODO (user, 12/11/26): Accuracy and Evasion are temporarily back on the stock rules (6 stages max, +1/3 per
	// stage). They still need to be reworked to the new system; when they are, return them here and in hitStepAccuracy.
	// A Pokemon whose front item was used up or removed holds the second one normally from the next update on
	eachEvent(eventid, effect, relayVar) {
		if (eventid === 'Update') {
			for (const pokemon of this.getAllActive()) promoteItem(pokemon);
		}
		return Battle.prototype.eachEvent.call(this, eventid, effect, relayVar);
	},
	// move-blocking abilities and weathers (Queenly Majesty, Damp...) stop a move here, before it can hit anything
	runEvent(eventid, target, source, sourceEffect, relayVar, onEffect, fastExit) {
		const result = Battle.prototype.runEvent.call(
			this, eventid, target, source, sourceEffect, relayVar, onEffect, fastExit
		);
		if (eventid === 'TryMove' && !result) confusionCrash(this, target as Pokemon, sourceEffect as ActiveMove);
		return result;
	},
	getStageLimit(stat) {
		return stat === 'accuracy' || stat === 'evasion' ? 6 : 8;
	},
	getStageFactor(steps) {
		return 1 + steps / 4;
	},
	// Critical Hits and Piercing (12/14/26). A crit gets through only HALF of the target's positive Def / SpD stages
	// (+4 acts as +2; an odd boost keeps the exact half, +3 acts as +1.5). Piercing moves (flags.piercing) get through
	// all of them. Drops still apply to both.
	getDefenseBoostAgainst(stages, move, crit, target, suppressMessages) {
		const piercing = !!move.flags['piercing'] || !!move.ignorePositiveDefensive;
		if (!piercing && !crit) return stages;
		if (!suppressMessages && (move.hit || 1) <= 1) {
			this.add('-activate', target, piercing ? 'Defense Pierced' : 'Defense Half Pierced');
		}
		return piercing ? 0 : stages / 2;
	},
	// a crit doubles the chance of the move's Secondary effects (and of effects the attacker's ability adds on hit)
	getCritEffectFactor(move, target) {
		return target.getMoveHitData(move).crit ? 2 : 1;
	},
	// Multi-hit and Combo moves (12/14/26): each hit's effect chance is divided by (possible hits - 1), so a 50% effect
	// on a 5-hit move is 12.5% per hit.
	getEffectChanceSplit(move) {
		// the dex entry: the active move's count may have been changed (Multi-Hit rolls, Skill Link)
		const base = this.dex.moves.get(move.id);
		const hits = Array.isArray(base.multihit) ? base.multihit[1] : base.multihit || 1;
		return Math.max(1, hits - 1);
	},
	// Speed Ties (12/08/26): opposing moves tied on priority AND Speed no longer get a coin flip. They are tagged as one
	// group and resolved simultaneously by the engine (sim/battle.ts: speedTieEnter / speedTieFinish): faints, pivots
	// and phazing wait until every tied move has been used, the logs are interleaved so the client plays them together,
	// and if that empties both teams the battle is a Draw. Ordering inside a group is by side then slot, no PRNG.
	resolveSpeedTie(list, start, end) {
		const tied = list.slice(start, end);
		const allMoves = tied.every(a => a.choice === 'move' && a.pokemon);
		if (allMoves && new Set(tied.map(a => a.pokemon.side)).size >= 2) {
			tied.sort((a, b) => a.pokemon.side.n - b.pokemon.side.n || a.pokemon.position - b.pokemon.position);
			const group = ++this.speedTieCounter;
			for (const action of tied) action.speedTie = { group };
			list.splice(start, tied.length, ...tied);
			return;
		}
		this.prng.shuffle(list, start, end);
	},

	gen: 9,
	inherit: 'champions',

	init() {
		// Two Held Items: the steals, gifts and restores treat one held item as "room for another", and the effects that
		// look for a particular item also look at the second one. The handlers themselves are stock.
		const moveData = (id: string) => this.modData('Moves', id);
		const abilityData = (id: string) => this.modData('Abilities', id);
		for (const id of ['thief', 'covet']) {
			wrapHandler(moveData(id), 'onAfterHit', (run, [target, source]) => gainingItem(source, run, target));
		}
		wrapHandler(moveData('bestow'), 'onHit', (run, [target, source]) => gainingItem(target, run, source));
		wrapHandler(moveData('recycle'), 'onHit', (run, [pokemon]) => gainingItem(pokemon, run));
		wrapHandler(abilityData('pickpocket'), 'onAfterMoveSecondary',
			(run, [target, source]) => gainingItem(target, run, source));
		wrapHandler(abilityData('magician'), 'onAfterMoveSecondarySelf',
			(run, [source, target]) => gainingItem(source, run, target));
		wrapHandler(abilityData('harvest'), 'onResidual', (run, [pokemon]) => gainingItem(pokemon, run));
		wrapHandler(abilityData('pickup'), 'onResidual', (run, [pokemon]) => gainingItem(pokemon, run));
		wrapHandler(abilityData('symbiosis'), 'onAllyAfterUseItem', (run, [item, pokemon]) => gainingItem(pokemon, run));
		// Knock Off removes both items
		wrapHandler(moveData('knockoff'), 'onBasePower',
			(run, [basePower, source, target]) => withItem(target, isKnockable, run));
		wrapHandler(moveData('knockoff'), 'onAfterHit', (run, [target]) => {
			run();
			promoteItem(target);
			if (target.item) run();
		});
		for (const id of ['bugbite', 'fullgraze']) {
			wrapHandler(moveData(id), 'onHit', (run, [target]) => withItem(target, isFood, run));
		}
		for (const event of ['onTry', 'onHit']) {
			wrapHandler(moveData('stuffcheeks'), event, (run, args, battle) =>
				withItem(event === 'onTry' ? args[0] : args[0] || battle.effectState.target, isBerry, run));
		}
		for (const event of ['onBeforeMove', 'onDisableMove']) {
			wrapHandler(this.modData('Conditions', 'choicelock'), event,
				(run, [pokemon]) => withItem(pokemon, isChoice, run));
		}

		// TESTER (12/07/26) learns every move that exists in this mod, so new custom moves are picked up automatically
		const testerLearnset: NonNullable<import('../../../sim/dex-species').LearnsetData['learnset']> = {};
		for (const id in this.data.Moves) testerLearnset[id as ID] = ['9M'];
		this.data.Learnsets.tester = { learnset: testerLearnset };

		// Hitmonchan (12/14/26) learns every Punching move in the game
		const punchLearnset = this.modData('Learnsets', 'hitmonchan').learnset;
		const punches = new Set<string>();
		for (const id in this.data.Moves) {
			const move = this.data.Moves[id as ID];
			if (move.flags?.punch && !move.isNonstandard && !move.isZ && !move.isMax) {
				punchLearnset[id] ||= ['9M'];
				punches.add(id);
			}
		}
		// renamed moves (12/14/26): the new name is learned by whoever learned the old one. Checked at validation time, so
		// the historical National Dex learnsets count too. (The old names are banned in the format.)
		wrapHandler(this.modData('Rulesets', 'natdexmod'), 'checkCanLearn', (run, args, validator: any) => {
			const move = args[0] as Move;
			// moves the fan game teaches: the National Dex fallback doesn't read this mod's learnsets
			if ((args[1] as Species).id === 'hitmonchan' && punches.has(move.id)) return null;
			const old = RENAMED_MOVES[move.id];
			if (!old) return run();
			args[0] = validator.dex.moves.get(old);
			const problem = run() as string | null;
			return problem?.replace(args[0].name, move.name);
		});
		for (const id in PokebilitiesAbilities) {
			Object.assign(this.modData('Abilities', id), withoutInherit(PokebilitiesAbilities[id as IDEntry]));
		}
		this.modData('Abilities', 'neutralizinggas').onSwitchIn = MultiAbility.neutralizingGasSwitchIn;
		this.modData('Abilities', 'neutralizinggas').onEnd = MultiAbility.neutralizingGasEnd;
		// the copy / swap abilities see the extra abilities each Pokemon really has at that moment
		const copiers: [string, string, (args: any[], battle: Battle) => Pokemon[]][] = [
			['mummy', 'onDamagingHit', ([, target, source]) => [target, source]],
			['wanderingspirit', 'onDamagingHit', ([, target, source]) => [target, source]],
			['trace', 'onUpdate', ([pokemon]) => [pokemon, ...pokemon.side.foe.active]],
			['receiver', 'onAllyFaint', (args, battle) => [battle.effectState.target]],
			['powerofalchemy', 'onAllyFaint', (args, battle) => [battle.effectState.target]],
		];
		for (const [id, event, involved] of copiers) {
			wrapHandler(this.modData('Abilities', id), event,
				(run, args, battle) => MultiAbility.withCurrentExtras(involved(args, battle), run));
		}
		// Gastro Acid and Dragon Maw switch every ability off (without removing any; see multi-ability-handler.ts)
		this.modData('Moves', 'gastroacid').condition.onStart = function (this: Battle, pokemon: Pokemon) {
			if (pokemon.hasItem('Ability Shield')) return false;
			this.add('-endability', pokemon);
			MultiAbility.shutDownAbilities(this, pokemon);
		};
		const disable = this.modData('Conditions', 'abilitydisable');
		wrapHandler(disable, 'onStart', (run, [pokemon], battle) => {
			const result = run();
			if (result !== false) MultiAbility.shutDownAbilities(battle, pokemon);
			return result;
		});
		wrapHandler(disable, 'onEnd', (run, [pokemon], battle) => {
			run();
			delete pokemon.volatiles['abilitydisable'];
			MultiAbility.restoreAbilities(battle, pokemon);
		});
		// No short descriptions (user, 12/10/26): the full description is used everywhere (teambuilder lists, /dt, ...)
		for (const table of ['Abilities', 'Moves', 'Items'] as const) {
			for (const id in this.data[table]) {
				const entry = this.data[table][id] as { desc?: string, shortDesc?: string };
				if (entry.desc && entry.shortDesc !== entry.desc) this.modData(table, id).shortDesc = entry.desc;
			}
		}
		// Pokedex ability pages (12/09/26): Origin / Hard Data / Changes from the design sheet (ability-info.ts, generated)
		for (const id in AbilityInfo) {
			if (this.data.Abilities[id]) Object.assign(this.modData('Abilities', id), AbilityInfo[id]);
		}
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
		// Bug Type Innate (12/09/26): immune to Entry Hazards other than Sticky Web. A Bug/Poison still absorbs Toxic Spikes
		// (that is the Poison type's own rule, not a hazard hit).
		for (const id of ['spikes', 'stealthrock', 'toxicspikes', 'gmaxsteelsurge']) {
			const move = this.modData('Moves', id);
			const condition = { ...move.condition };
			const original = condition.onSwitchIn!;
			condition.onSwitchIn = function (this: Battle, pokemon: Pokemon) {
				if (pokemon.hasType('Bug') && !(id === 'toxicspikes' && pokemon.hasType('Poison'))) {
					// one readout per switch-in, however many hazards are up
					const last = this.log[this.log.length - 1] || '';
					if (!(last.startsWith('|-activate|') && last.endsWith('|ability: Bug Type'))) {
						this.add('-activate', pokemon, 'ability: Bug Type');
					}
					return;
				}
				return original.call(this, pokemon);
			} as typeof original;
			move.condition = condition;
		}
		// Ghost Type Innate: a Ghost can still be bound (and take the damage) but never held in place; say so
		const binding = this.modData('Conditions', 'partiallytrapped');
		const bindStart = binding.onStart!;
		binding.onStart = function (this: Battle, pokemon: Pokemon, source: Pokemon) {
			if (pokemon.hasType('Ghost')) this.add('-activate', pokemon, 'ability: Ghost Type');
			return bindStart.call(this, pokemon, source);
		} as typeof bindStart;
		// "Move Disable" tag (12/05/26): abilities that block it (Aroma Veil) block all of these
		for (const id of ['disable', 'encore', 'taunt', 'torment']) {
			const move = this.modData('Moves', id);
			move.flags = { ...move.flags, movedisable: 1 };
		}
		// "Conditional" move tag (12/06/26): Honorbound blocks these
		const suckerPunch = this.modData('Moves', 'suckerpunch');
		suckerPunch.flags = { ...suckerPunch.flags, conditional: 1 };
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

	findPokemonEventHandlers: MultiAbility.findPokemonEventHandlers,
	actions: {
		// keep every Champions change
		...ChampionsScripts.actions,
		/** Confusion (12/13/26): 25% of the damage dealt comes back as recoil, on top of any recoil the move has */
		applyRecoilDamage(damageDealt, move, pokemon) {
			const own = Object.getPrototypeOf(this).applyRecoilDamage.call(this, damageDealt, move, pokemon) as number | null;
			if (!damageDealt || !pokemon.hp || !pokemon.volatiles['confusion']?.acting) return own;
			const blocker = ['rockhead', 'magicguard'].find(id => pokemon.hasAbility(id));
			if (blocker) {
				this.battle.add('-activate', pokemon, `ability: ${this.dex.abilities.get(blocker).name}`);
				return own;
			}
			const amount = this.battle.clampIntRange(Math.round(damageDealt / 4), 1);
			const hpBefore = pokemon.hp;
			this.battle.damage(amount, pokemon, pokemon, 'recoil');
			this.battle.runEvent('EmergencyExit', pokemon, pokemon, undefined, hpBefore);
			return (own || 0) + amount;
		},
		/**
		 * Accuracy with Glancing Hits (12/08/26, design sheet 5.5). Damaging moves get up to two rolls at the same final
		 * accuracy: the first is a normal hit, the second is a Glancing Hit, both failing is a miss. Status moves and OHKO
		 * moves get one roll and never glance. A Flinched user's damaging move gets exactly one roll and a success is
		 * always a Glancing Hit (moves that can't miss still land, as glances). The rest of a glance (half damage, half
		 * effect chance, no crit) is in getDamage and secondaries below; no crash happens because the move didn't fail.
		 */
		hitStepAccuracy(targets, pokemon, move) {
			move.glancingTargets = [];
			const hitResults = [];
			for (const [i, target] of targets.entries()) {
				this.battle.activeTarget = target;
				let accuracy = move.accuracy;
				if (move.ohko) { // bypasses accuracy modifiers
					if (!target.isSemiInvulnerable()) {
						accuracy = 30;
						if (move.ohko === 'Ice' && !pokemon.hasType('Ice')) accuracy = 20;
						if (!target.volatiles['dynamax'] && pokemon.level >= target.level &&
							(move.ohko === true || !target.hasType(move.ohko))) {
							accuracy += (pokemon.level - target.level);
						} else {
							this.battle.add('-immune', target, '[ohko]');
							hitResults[i] = false;
							continue;
						}
					}
				} else {
					accuracy = this.battle.runEvent('ModifyAccuracy', target, pokemon, move, accuracy);
					if (accuracy !== true) {
						let boost = 0;
						if (!move.ignoreAccuracy) {
							const boosts = this.battle.runEvent('ModifyBoost', pokemon, null, null, { ...pokemon.boosts });
							boost = this.battle.clampIntRange(boosts['accuracy'], -6, 6);
						}
						if (!move.ignoreEvasion) {
							const boosts = this.battle.runEvent('ModifyBoost', target, null, null, { ...target.boosts });
							boost = this.battle.clampIntRange(boost - boosts['evasion'], -6, 6);
						}
						// TODO (12/11/26): stock accuracy table; to be reworked to the +0.25x / 8-stage system
						if (boost > 0) {
							accuracy = this.battle.trunc(accuracy * (3 + boost) / 3);
						} else if (boost < 0) {
							accuracy = this.battle.trunc(accuracy * 3 / (3 - boost));
						}
					}
				}
				if (
					move.alwaysHit || (move.id === 'toxic' && pokemon.hasType('Poison')) ||
					(move.target === 'self' && move.category === 'Status' && !target.isSemiInvulnerable())
				) {
					accuracy = true; // bypasses ohko accuracy modifiers
				} else {
					accuracy = this.battle.runEvent('Accuracy', target, pokemon, move, accuracy);
				}
				// Multi-Hit style (Comet Flurry): roll every hit now; the move fails only if all of them miss. The hit loop
				// then runs once per success and reads its results back (multiAccuracyRoll). Skill Link and Loaded Dice
				// remove multiaccuracy, which gives one check and every hit.
				let result: 'hit' | 'glance' | 'miss';
				if (move.multiaccuracy && move.independentHits && typeof move.multihit === 'number') {
					const total = move.multihit;
					const rolls = Array.from({ length: total }, () => resolveAccuracy(this.battle, pokemon, move, accuracy));
					move.hitRolls = rolls.filter(roll => roll !== 'miss');
					if (move.hitRolls.length) {
						move.multihit = move.hitRolls.length;
						if (move.hitRolls.length < total) {
							this.battle.add('-activate', pokemon, 'Hits Missed', `[number] ${total - move.hitRolls.length}`);
						}
					}
					result = move.hitRolls[0] || 'miss';
				} else {
					result = resolveAccuracy(this.battle, pokemon, move, accuracy);
				}
				const flinched = move.category !== 'Status' && !move.ohko && !!pokemon.volatiles['flinch'];
				if (result !== 'miss') {
					if (result === 'glance') {
						move.glancingTargets!.push(target);
						this.battle.add('-activate', pokemon, flinched ? 'Flinch Glance' : 'Glancing Hit');
					}
					hitResults[i] = true;
					continue;
				}
				// full miss
				if (move.smartTarget) {
					move.smartTarget = false;
				} else {
					if (!move.spreadHit) this.battle.attrLastMove('[miss]');
					// a Flinched user missing has its own readout instead of the usual miss line
					if (flinched) {
						this.battle.add('-activate', target, 'Flinch Evade');
					} else {
						this.battle.add('-miss', pokemon, target);
					}
				}
				// Stone Axe sets its rocks even on a miss (design sheet)
				if (move.id === 'stoneaxe') target.side.addSideCondition('stealthrock', pokemon);
				if (!move.ohko && pokemon.hasItem('blunderpolicy') && pokemon.useItem()) {
					this.battle.boost({ spe: 2 }, pokemon);
				}
				hitResults[i] = false;
			}
			return hitResults;
		},
		// Moves that roll accuracy on every hit (Triple Axel, Triple Kick, Population Bomb): hit 2+ each resolve hit /
		// Glancing Hit / miss again, and a glance only lasts for the hit that rolled it.
		// STAB rework (12/08/26): a Pure-type (one type) gets 1.6x on its type, otherwise the Primary type gets 1.5x
		// and the Secondary (or an added) type 1.4x. Adaptability etc. still override this through ModifySTAB.
		stabMultiplier(pokemon, move) {
			const types = pokemon.getTypes(false, true);
			const index = types.indexOf(move.type);
			if (index < 0) return 1.5; // forced STAB (or Terastal) without a matching type
			if (types.length === 1) return 1.6;
			return index === 0 ? 1.5 : 1.4;
		},
		multiAccuracyRoll(pokemon, target, move, accuracy) {
			move.glancingTargets = (move.glancingTargets || []).filter(t => t !== target);
			// Multi-Hit style already rolled every hit
			const result = move.hitRolls ? move.hitRolls[move.hit - 1] : resolveAccuracy(this.battle, pokemon, move, accuracy);
			if (result === 'glance') {
				move.glancingTargets.push(target);
				const flinched = move.category !== 'Status' && !move.ohko && !!pokemon.volatiles['flinch'];
				this.battle.add('-activate', pokemon, flinched ? 'Flinch Glance' : 'Glancing Hit');
			}
			return result !== 'miss';
		},
		// A Glancing Hit is never a critical hit and deals half of the final damage (fixed damage included)
		getDamage(source, target, move, suppressMessages = false) {
			if (typeof move === 'string' || typeof move === 'number' || !isGlancing(move, target)) {
				return BattleActions.prototype.getDamage.call(this, source, target, move, suppressMessages);
			}
			const willCrit = move.willCrit;
			move.willCrit = false;
			const damage = BattleActions.prototype.getDamage.call(this, source, target, move, suppressMessages);
			move.willCrit = willCrit;
			if (typeof damage !== 'number' || damage <= 0) return damage;
			return Math.max(1, this.battle.modify(damage, 0.5));
		},
		// Secondary effect chances: base -> all modifiers -> doubled on a critical hit / halved on a Glancing Hit (the two
		// never happen together), capped at 100%
		// -> divided on multi-hit moves (getEffectChanceSplit)
		secondaries(targets, source, move, moveData, isSelf) {
			if (!moveData.secondaries) return;
			for (const target of targets) {
				if (target === false) continue;
				const secondaries: NonNullable<ActiveMove['secondaries']> =
					this.battle.runEvent('ModifySecondaries', target, source, moveData, moveData.secondaries.slice());
				const glance = isGlancing(move, target, !!isSelf);
				// (a self-targeted secondary counts a crit on anything the move hit)
				const hit = isSelf ? move.hitTargets || [] : [target];
				const split = this.battle.getEffectChanceSplit(move);
				const critFactor = Math.max(1, ...hit.map(t => t ? this.battle.getCritEffectFactor(move, t) : 1));
				for (const secondary of secondaries) {
					// a bigger die instead of a fractional chance, so 12.5% is exactly 12.5%
					const secondaryRoll = this.battle.random(100 * split);
					let chance = secondary.chance;
					if (chance !== undefined) {
						chance = Math.min(chance * critFactor, 100);
						if (glance) chance /= 2;
					}
					if (chance === undefined || secondaryRoll < chance) {
						this.moveHit(target, source, move, secondary, true, isSelf);
					}
				}
			}
		},
	},
	field: {
		suppressingWeather: MultiAbility.suppressingWeather,
	},
	pokemon: {
		// keep every Champions change (targeting, speed, forme change, volatile clearing)
		...ChampionsScripts.pokemon,
		// Two Held Items: eating/using/taking acts on the item whose effect is running
		eatItem(force, source, sourceEffect) {
			const back = secondItem(this);
			const fromSecond = isSecondItemFiring(this);
			// moves that eat (Teatime, Stuff Cheeks) take the Berry even when it is the second item
			const forBerry = !!back && !this.getItem().isBerry && this.battle.dex.items.getByID(back).isBerry &&
				(sourceEffect || this.battle.effect)?.effectType !== 'Item';
			if (!fromSecond && !forBerry) return Pokemon.prototype.eatItem.call(this, force, source, sourceEffect);
			if (fromSecond) sourceEffect = this.battle.dex.items.getByID(back);
			swapHeldItems(this);
			const result = Pokemon.prototype.eatItem.call(this, force, source, sourceEffect);
			swapHeldItems(this);
			return result;
		},
		useItem(source, sourceEffect) {
			if (!isSecondItemFiring(this)) return Pokemon.prototype.useItem.call(this, source, sourceEffect);
			const item = this.battle.dex.items.getByID(secondItem(this));
			swapHeldItems(this);
			const result = Pokemon.prototype.useItem.call(this, source, item);
			swapHeldItems(this);
			return result;
		},
		takeItem(source) {
			const fromSecond = isSecondItemFiring(this);
			if (fromSecond) swapHeldItems(this);
			else promoteItem(this);
			const result = Pokemon.prototype.takeItem.call(this, source);
			if (fromSecond) swapHeldItems(this);
			// stock returns undefined when there is nothing to take
			return result!;
		},
		hasItem(item) {
			const ids = Array.isArray(item) ? item.map(toID) : [toID(item)];
			const back = secondItem(this);
			if (!ids.includes(this.item) && !(back && ids.includes(back))) return false;
			return !this.ignoringItem();
		},
		getSwitchRequestData(forAlly) {
			const entry = Pokemon.prototype.getSwitchRequestData.call(this, forAlly);
			if (secondItem(this)) entry.item2 = secondItem(this);
			return entry;
		},
		ignoringAbility: MultiAbility.ignoringAbility,
		hasAbility: MultiAbility.hasAbility,
		// Status Escalation (12/06/26): a Poisoned Pokemon that gets poisoned again becomes Badly Poisoned (Toxic); likewise Burned -> Scorched
		trySetStatus(status, source = null, sourceEffect = null) {
			const id = typeof status === 'string' ? status : status.id;
			// Status Escalation abilities (design sheet, 12/08/26): a Pokemon whose Ability or Move inflicts the minor status
			// inflicts the severe one instead. The ability's readout goes right before the status line (and only if it landed).
			const escalation = source && STATUS_ESCALATORS.find(e => e.from === id && source.hasAbility(e.ability));
			if (escalation) {
				const at = this.battle.log.length;
				const landed = this.trySetStatus(escalation.to, source, sourceEffect);
				if (landed) {
					this.battle.add('-activate', source, 'ability: ' + escalation.name);
					this.battle.log.splice(at, 0, this.battle.log.pop()!);
				}
				return landed;
			}
			if (this.status === 'psn' && (id === 'psn' || id === 'tox')) {
				return this.setStatus('tox', source, sourceEffect);
			}
			if (this.status === 'brn' && (id === 'brn' || id === 'scr')) {
				return this.setStatus('scr', source, sourceEffect);
			}
			if (this.status === 'spt' && (id === 'spt' || id === 'cur')) {
				return this.setStatus('cur', source, sourceEffect);
			}
			if (this.status === 'fsb' && (id === 'fsb' || id === 'frz')) {
				return this.setStatus('frz', source, sourceEffect);
			}
			if (this.status === 'stun' && (id === 'stun' || id === 'par')) {
				// Stun escalates to Paralysis (Electric types, Limber etc. still get their say via setStatus's checks)
				return this.setStatus('par', source, sourceEffect);
			}
			// Type Innates that block a status (12/09/26): Fire (Burn, Scorch), Ice (Frostbite, Freeze), Ghost (Spite, Curse),
			// Electric (Stun, Paralyze), Cosmic (Sleep from a foe) (12/10/26).
			// They read out as the ability (also for status moves, and only when the status would have landed). Flame Orb
			// is skipped because it retries every turn.
			const typeBlock = TYPE_STATUS_BLOCKS.find(b => b.statuses.includes(id) && this.hasType(b.type) &&
				(!b.foeOnly || (!!source && !source.isAlly(this))));
			if (typeBlock && !this.status && !this.fainted && sourceEffect?.effectType !== 'Item') {
				this.battle.add('-activate', this, 'ability: ' + typeBlock.type + ' Type');
				return false;
			}
			// Backend made visible (12/08/26): say so when typing is what stopped a status that would have landed
			// (Poison/Steel vs Poison/Toxic; Electric's Stun/Paralysis immunity is its Type Innate now, above).
			// Skipped for status moves (canon already prints "It doesn't affect..."), items (Flame Orb retries every turn),
			// and Pokemon that already have a status (the status would have been refused anyway).
			const typingEffect = ({
				psn: 'Poison Typing', tox: 'Toxic Typing',
			} as { [id: string]: string })[id];
			const typingStatus = ({ stun: 'par', fsb: 'frz', tox: 'psn' } as { [id: string]: string })[id] || id;
			if (
				typingEffect && !this.status && !this.fainted &&
				sourceEffect?.effectType !== 'Item' && !(sourceEffect as Move | null)?.status &&
				!this.battle.dex.getImmunity(typingStatus, this)
			) {
				this.battle.add('-activate', this, typingEffect);
				return false;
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
			const sentUp = !!this.volatiles['sentairborne'];
			if (!sentUp && (!this.hasAbility('airborne') || this.battle.suppressingAbility(this))) return 'Grounded';
			// the same things that force Grounded in canon's isGrounded also override the ability
			const item = this.ignoringItem() ? '' : this.item;
			if ('gravity' in this.battle.field.pseudoWeather || 'ingrain' in this.volatiles ||
				'smackdown' in this.volatiles || item === 'ironball') return 'Grounded';
			return 'Airborne';
		},
		// Grass Type Innate (12/09/26): immune to Powder moves/abilities (the immunity itself is the Grass type chart's
		// `powder` entry). Effect Spore is the one powder Ability, so its check is the one that reads out.
		runStatusImmunity(type, message) {
			const immune = Pokemon.prototype.runStatusImmunity.call(this, type, message);
			if (!immune && type === 'powder' && this.hasType('Grass') && this.battle.effect?.id === 'effectspore') {
				this.battle.add('-activate', this, 'ability: Grass Type');
			}
			return immune;
		},
		// Ghost Type Innate (12/09/26): immune to being Trapped. Canon's check is kept; this adds the readout when a
		// Move tries to trap (the per-turn trap checks of Arena Trap, binding moves etc. stay silent).
		runTrappingImmunity(message) {
			if (this.battle.gen >= 6 && this.hasType('Ghost')) {
				if (message || this.battle.effect?.effectType === 'Move') {
					this.battle.add('-activate', this, 'ability: Ghost Type');
				}
				return false;
			}
			// Run Away (design sheet, 12/10/26): immune to Trapping
			if (this.hasAbility('runaway')) {
				if (message || this.battle.effect?.effectType === 'Move') {
					this.battle.add('-activate', this, 'ability: Run Away');
				}
				return false;
			}
			return true;
		},
		// Corrosion (design sheet, 12/10/26) no longer lets the holder Poison Poison / Steel types: canon's bypass in
		// Pokemon.setStatus is undone here (trySetStatus's typing readout explains it for non-move sources)
		setStatus(status, source = null, sourceEffect = null, ignoreImmunities = false) {
			const id = this.battle.dex.conditions.get(status as string).id;
			if (
				!ignoreImmunities && (id === 'psn' || id === 'tox') && source?.hasAbility('corrosion') &&
				!this.battle.dex.getImmunity(id, this)
			) {
				if ((sourceEffect as Move | null)?.status) this.battle.add('-immune', this);
				return false;
			}
			return Pokemon.prototype.setStatus.call(this, status, source, sourceEffect, ignoreImmunities);
		},
		runImmunity(source, message) {
			if (typeof source !== 'string' && source.flags['grounded'] && this.getState() === 'Airborne' &&
				// these two are Grounded moves that reach Airborne targets anyway
				!['icespire', 'mountainformation'].includes(source.id)) {
				if (message) this.battle.add('-immune', this);
				return false;
			}
			return Pokemon.prototype.runImmunity.call(this, source, message);
		},
		transformInto(pokemon, effect) {
			const transformed = Pokemon.prototype.transformInto.call(this, pokemon, effect ?? undefined);
			if (!transformed || this.battle.gen <= 2) return transformed;
			// Transform copies the target's abilities as they are right now: drop our extra abilities, take theirs
			for (const volatile of Object.keys(this.volatiles)) {
				if (volatile.startsWith('ability:')) this.removeVolatile(volatile);
			}
			for (const extra of MultiAbility.extraAbilities(pokemon)) {
				if (this.ability === extra) continue;
				this.addVolatile('ability:' + extra, this);
			}
			return transformed;
		},
		formeChange(speciesId, source, isPermanent, abilitySlot = '0', message) {
			// Disguise / Ice Face as extra abilities change forme without replacing the ability,
			// same as when they're the main ability
			if (source && EXTRA_FORME_SOURCES[source.id]) {
				source = this.battle.dex.abilities.get(EXTRA_FORME_SOURCES[source.id]);
			}
			return ChampionsScripts.pokemon!.formeChange!.call(this, speciesId, source, isPermanent, abilitySlot, message);
		},
	},
};

// Speed Ties: a tied move works out its accuracy and damage from the state before the clash (the matching
// "can it move?" check is in sim/battle-actions.ts runMove). See Battle#speedTieFrozen.
{
	const actions = Scripts.actions!;
	const accuracy = actions.hitStepAccuracy!;
	actions.hitStepAccuracy = function (this: BattleActions, ...args) {
		return this.battle.speedTieFrozen(() => accuracy.apply(this, args));
	};
	const damage = actions.getDamage!;
	actions.getDamage = function (this: BattleActions, ...args) {
		return this.battle.speedTieFrozen(() => damage.apply(this, args));
	};
}

// Grass Type Innate (12/09/26): Powder moves and Leech Seed can't affect a Grass-type, and it says so. Canon only
// prints "It doesn't affect..." (the Leech Seed check is in the move itself).
{
	const actions = Scripts.actions!;
	const tryImmunity = BattleActions.prototype.hitStepTryImmunity;
	actions.hitStepTryImmunity = function (this: BattleActions, targets, pokemon, move) {
		const hitResults = [];
		for (const target of targets) {
			const seeds = move.volatileStatus === 'leechseed' || move.id === 'leechseed';
			if (target.hasType('Grass') && (seeds || (move.flags['powder'] && target !== pokemon))) {
				this.battle.add('-activate', target, 'ability: Grass Type');
				hitResults.push(false);
			} else {
				hitResults.push(...tryImmunity.call(this, [target], pokemon, move));
			}
		}
		return hitResults;
	};
}

// Confusion's crash damage (12/13/26): note when a hit step (semi-invulnerability, protection, immunities, accuracy)
// knocks out every remaining target, then charge the crash once the move is over.
{
	const actions = Scripts.actions! as any;
	const steps = [
		'hitStepInvulnerabilityEvent', 'hitStepTryHitEvent', 'hitStepTypeImmunity', 'hitStepTryImmunity',
		'hitStepAccuracy',
	];
	for (const name of steps) {
		const step = actions[name] || (BattleActions.prototype as any)[name];
		actions[name] = function (this: BattleActions, targets: Pokemon[], pokemon: Pokemon, move: ActiveMove) {
			const results = step.call(this, targets, pokemon, move);
			if (results && targets.every((target, i) => !results[i] && results[i] !== 0)) move.blockedOrMissed = true;
			return results;
		};
	}
	const trySpreadMoveHit = actions.trySpreadMoveHit || BattleActions.prototype.trySpreadMoveHit;
	actions.trySpreadMoveHit = function (
		this: BattleActions, targets: Pokemon[], pokemon: Pokemon, move: ActiveMove, notActive?: boolean
	) {
		move.blockedOrMissed = false;
		const result = trySpreadMoveHit.call(this, targets, pokemon, move, notActive);
		if (!result && move.blockedOrMissed) confusionCrash(this.battle, pokemon, move);
		return result;
	};
}
