/**
 * Fan Game conditions (12/05/26)
 *
 * Status Escalation (12/06/26): many non-volatile statuses get a minor and a severe tier. Poison family:
 * - Poison (psn): 5% max HP per turn; the target takes x1.1 damage from Physical and Special attacks.
 * - Toxic (tox): 15% max HP per turn (flat, no longer escalating each turn); x1.25 damage taken.
 * - Getting poisoned again while Poisoned escalates to Toxic (see trySetStatus in scripts.ts).
 * Burn family (the stock "halve physical damage" burn is disabled for this mod in sim/battle-actions.ts, and
 * 12/11/26: no status touches Atk / SpA / Def / SpD any more, only Stun and Paralysis touch a stat (Speed). Burn and
 * Frostbite cut the damage the afflicted Pokemon's attacks deal instead):
 * - Burn (brn): 5% max HP per turn, its Physical attacks deal 25% less damage (ignored by Guts, like stock).
 * - Scorch (scr): 10% max HP per turn, its Physical attacks deal half damage. Burned again while Burned escalates to
 *   Scorched.
 */
/**
 * Cross-Family Thermal Counter Rule (12/08/26): Fire moves of 65+ BP demote Frozen to Frostbitten (and Frostbitten to
 * Cured) on hit (the target) or on use (self-cure); Ice moves of 65+ BP do the same for Scorched -> Burned -> Cured.
 * `from` is the status that is demoted, `to` what it becomes ('' = cured). Only the first hit of a multi-hit
 * move counts.
 */
function thermalCounter(
	battle: Battle, pokemon: Pokemon, move: ActiveMove, from: string, to: string, onHit: boolean
) {
	if (pokemon.status !== from || move.basePower < 65) return;
	if (onHit) {
		if (pokemon.m.thermalMove === move) return;
		pokemon.m.thermalMove = move;
	}
	battle.add('-activate', pokemon, ({ frz: 'Thermal Freeze', fsb: 'Thermal Frostbite', scr: 'Thermal Scorch', brn: 'Thermal Burn' } as {
		[id: string]: string,
	})[from]);
	if (to) {
		pokemon.m.thermalDemote = true; // lets the new status's onStart stay silent (the line above says it all)
		pokemon.setStatus(to, null, null, true);
		pokemon.m.thermalDemote = false;
	} else {
		pokemon.cureStatus();
	}
}

/** Burn (x0.75) / Scorch (x0.5) cut a Physical attack's damage (12/11/26); Guts ignores it and so does Facade, like stock Burn */
function burnHalves(pokemon: Pokemon, move: ActiveMove) {
	return move.category === 'Physical' && !pokemon.hasAbility('guts') && move.id !== 'facade';
}

export const Conditions: import('../../../sim/dex-conditions').ModdedConditionDataTable = {
	// Confusion (12/13/26): no more self-hits. While confused, every attack recoils 25% of the damage it dealt
	// (applyRecoilDamage in scripts.ts), and an attack that misses or is blocked crashes for 25% of the user's max HP
	// (confusionCrash in scripts.ts). Lasts a set 3 of the Pokemon's turns.
	confusion: {
		inherit: true,
		onStart(target, source, sourceEffect) {
			if (sourceEffect?.id === 'lockedmove') {
				this.add('-start', target, 'confusion', '[fatigue]');
			} else if (sourceEffect?.effectType === 'Ability') {
				this.add('-start', target, 'confusion', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else {
				this.add('-start', target, 'confusion');
			}
			// counted down before each move: 3 confused moves, then it snaps out as the 4th begins
			this.effectState.time = 4;
		},
		onBeforeMove(pokemon) {
			pokemon.volatiles['confusion'].time--;
			if (!pokemon.volatiles['confusion'].time) {
				pokemon.removeVolatile('confusion');
				return;
			}
			this.add('-activate', pokemon, 'confusion');
			// only a move started while confused recoils, not one that gets its user confused part-way through
			this.effectState.acting = true;
		},
	},
	// Dragon Maw (12/14/26): every ability is off for this turn and the next (Type Innates aren't abilities, so they
	// keep working). The suppression itself is in multi-ability-handler.ts.
	abilitydisable: {
		name: 'Ability Disable',
		noCopy: true,
		duration: 2,
		onStart(target) {
			if (target.hasItem('Ability Shield')) {
				this.add('-block', target, 'item: Ability Shield');
				return false;
			}
			this.add('-start', target, 'Ability Disable');
		},
		onRestart() {
			this.effectState.duration = 2;
		},
		onEnd(target) {
			this.add('-end', target, 'Ability Disable');
		},
	},
	// Sky Uppercut: Airborne for the rest of the turn (see getState in scripts.ts)
	sentairborne: {
		name: 'Sent Airborne',
		noCopy: true,
		duration: 1,
		onStart(target) {
			// Gravity, Smack Down, Ingrain and Iron Ball keep it down; say what would have happened
			if (target.getState() !== 'Airborne') {
				this.add('-activate', target, 'Held Down');
				return false;
			}
			this.add('-start', target, 'Sent Airborne');
		},
		onEnd(target) {
			this.add('-end', target, 'Sent Airborne');
		},
	},
	// only the log source of confusion's crash damage
	confusioncrash: {
		name: 'Confusion Crash',
	},
	psn: {
		inherit: true,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp / 20);
		},
		// 12/11/26: instead of lowering Def / SpD, the target takes 10% more damage from Physical and Special attacks
		onSourceModifyDamage(damage, source, target, move) {
			if (move.category === 'Status') return;
			if (move.hit <= 1) this.add('-activate', target, 'Poison Amplified');
			return this.chainModify(1.1);
		},
	},
	tox: {
		inherit: true,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp * 3 / 20);
		},
		onSourceModifyDamage(damage, source, target, move) {
			if (move.category === 'Status') return;
			if (move.hit <= 1) this.add('-activate', target, 'Toxic Amplified');
			return this.chainModify(1.25);
		},
	},
	brn: {
		inherit: true,
		onStart(target, source, sourceEffect) {
			if (target.m.thermalDemote) {
				this.add('-status', target, 'brn', '[silent]');
			} else if (sourceEffect?.id === 'flameorb') {
				this.add('-status', target, 'brn', '[from] item: Flame Orb');
			} else if (sourceEffect?.effectType === 'Ability') {
				this.add('-status', target, 'brn', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else {
				this.add('-status', target, 'brn');
			}
		},
		onModifyMove(move, pokemon) {
			if (move.type === 'Ice') thermalCounter(this, pokemon, move, 'brn', '', false);
		},
		onDamagingHit(damage, target, source, move) {
			if (move.type === 'Ice') thermalCounter(this, target, move, 'brn', '', true);
		},
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp / 20);
		},
		onModifyDamage(damage, source, target, move) {
			if (!burnHalves(source, move)) return;
			if (move.hit <= 1) this.add('-activate', source, 'Burn Reduction');
			return this.chainModify(0.75);
		},
	},
	scr: {
		name: 'scr',
		effectType: 'Status',
		onStart(target, source, sourceEffect) {
			if (sourceEffect?.id === 'flameorb') {
				this.add('-status', target, 'scr', '[from] item: Flame Orb');
			} else if (sourceEffect?.effectType === 'Ability') {
				this.add('-status', target, 'scr', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else if (target.m.thermalDemote) {
				this.add('-status', target, 'scr', '[silent]');
			} else {
				this.add('-status', target, 'scr');
			}
		},
		onModifyMove(move, pokemon) {
			if (move.type === 'Ice') thermalCounter(this, pokemon, move, 'scr', 'brn', false);
		},
		onDamagingHit(damage, target, source, move) {
			if (move.type === 'Ice') thermalCounter(this, target, move, 'scr', 'brn', true);
		},
		onResidualOrder: 10,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp / 10);
		},
		onModifyDamage(damage, source, target, move) {
			if (!burnHalves(source, move)) return;
			if (move.hit <= 1) this.add('-activate', source, 'Scorch Halving');
			return this.chainModify(0.5);
		},
	},
	// Frostbite family (12/08/26): the Burn family's mirror image on Special attacks, and no more frozen-solid lockout.
	// - Frostbite (fsb, minor): 5% max HP per turn, its Special attacks deal 25% less damage (12/11/26; was Special Attack x0.75).
	// - Frozen (frz, severe): 10% max HP per turn, its Special attacks deal half damage (was Special Attack x0.5). The stock "can't move, 20% thaw" is gone: it
	//   persists until cured (Magma Armor, Aspear Berry and the like, or the Thermal Counter Rule above).
	// Frostbitten again, or Frozen, while Frostbitten escalates to Frozen (see trySetStatus in scripts.ts).
	fsb: {
		name: 'fsb',
		effectType: 'Status',
		onStart(target, source, sourceEffect) {
			if (sourceEffect?.effectType === 'Ability') {
				this.add('-status', target, 'fsb', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else if (target.m.thermalDemote) {
				this.add('-status', target, 'fsb', '[silent]');
			} else {
				this.add('-status', target, 'fsb');
			}
		},
		onModifyMove(move, pokemon) {
			if (move.type === 'Fire') thermalCounter(this, pokemon, move, 'fsb', '', false);
		},
		onDamagingHit(damage, target, source, move) {
			if (move.type === 'Fire') thermalCounter(this, target, move, 'fsb', '', true);
		},
		onResidualOrder: 10,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp / 20);
		},
		onModifyDamage(damage, source, target, move) {
			if (move.category !== 'Special') return;
			if (move.hit <= 1) this.add('-activate', source, 'Frostbite Reduction');
			return this.chainModify(0.75);
		},
	},
	frz: {
		name: 'frz',
		effectType: 'Status',
		onStart(target, source, sourceEffect) {
			if (sourceEffect?.effectType === 'Ability') {
				this.add('-status', target, 'frz', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else {
				this.add('-status', target, 'frz');
			}
			if (target.species.name === 'Shaymin-Sky' && target.baseSpecies.baseSpecies === 'Shaymin') {
				target.formeChange('Shaymin', this.effect, true);
			}
		},
		onResidualOrder: 10,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp / 10);
		},
		onModifyDamage(damage, source, target, move) {
			if (move.category !== 'Special') return;
			if (move.hit <= 1) this.add('-activate', source, 'Freeze Halving');
			return this.chainModify(0.5);
		},
		// stock thaw rules (defrost moves, thawsTarget, any Fire hit) are replaced by the Thermal Counter Rule
		onModifyMove(move, pokemon) {
			if (move.type === 'Fire') thermalCounter(this, pokemon, move, 'frz', 'fsb', false);
		},
		onDamagingHit(damage, target, source, move) {
			if (move.type === 'Fire') thermalCounter(this, target, move, 'frz', 'fsb', true);
		},
	},
	// Spite family (12/08/26): non-volatile statuses that choke boosts and drain PP.
	// - Spited (spt, minor): 10% max HP per turn, can't gain stat boosts (existing ones stay), every move the
	//   Pokemon uses costs 1 extra PP.
	// - Cursed (cur, severe): 10% max HP on its first turn, +10% more each turn it stays active (the counter restarts
	//   when it switches in), can't gain boosts AND loses the ones it has, every move costs 1 extra PP.
	// Spited again, or Cursed, while Spited escalates to Cursed (see trySetStatus in scripts.ts).
	spt: {
		name: 'spt',
		effectType: 'Status',
		onStart(target, source, sourceEffect) {
			if (sourceEffect?.effectType === 'Ability') {
				this.add('-status', target, 'spt', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else {
				this.add('-status', target, 'spt');
			}
		},
		onResidualOrder: 10,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp / 10);
		},
		onTryBoost(boost, target) {
			let blocked = false;
			let stat: BoostID;
			for (stat in boost) {
				if (boost[stat]! > 0) {
					delete boost[stat];
					blocked = true;
				}
			}
			if (blocked) this.add('-activate', target, 'Spite Block');
		},
		onTryMove(pokemon, target, move) {
			if (move.sourceEffect) return; // a move called by another move doesn't spend the caller's PP
			if (pokemon.deductPP(move, 1)) this.add('-activate', pokemon, 'Spite PP');
		},
	},
	cur: {
		name: 'cur',
		effectType: 'Status',
		onStart(target, source, sourceEffect) {
			if (sourceEffect?.effectType === 'Ability') {
				this.add('-status', target, 'cur', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else {
				this.add('-status', target, 'cur');
			}
			this.effectState.turns = 0;
		},
		onSwitchIn() {
			this.effectState.turns = 0;
		},
		onResidualOrder: 10,
		onResidual(pokemon) {
			this.effectState.turns++;
			this.damage(pokemon.baseMaxhp * this.effectState.turns / 10);
		},
		onTryBoost(boost, target) {
			let blocked = false;
			let stat: BoostID;
			for (stat in boost) {
				if (boost[stat]! > 0) {
					delete boost[stat];
					blocked = true;
				}
			}
			if (blocked) this.add('-activate', target, 'Curse Block');
		},
		onUpdate(pokemon) {
			let purged = false;
			let stat: BoostID;
			for (stat in pokemon.boosts) {
				if (pokemon.boosts[stat] > 0) {
					pokemon.boosts[stat] = 0;
					this.add('-setboost', pokemon, stat, 0, '[silent]');
					purged = true;
				}
			}
			if (purged) this.add('-activate', pokemon, 'Curse Purge');
		},
		onTryMove(pokemon, target, move) {
			if (move.sourceEffect) return;
			if (pokemon.deductPP(move, 1)) this.add('-activate', pokemon, 'Curse PP');
		},
	},
	// Sleep (12/08/26): exactly 2 turns of immobility (no RNG), a heal tax, a damage amp and a heavy-damage wake-up.
	// - Duration: time starts at 3 and each Action Attempt ticks it, so the first 2 attempts are lost and the 3rd wakes up.
	// - Heal tax: heals 1/10 max HP at the end of each turn on which sleep cost it its action.
	// - Damage amp: takes 10% more damage from attacks while asleep.
	// - Active wake-up: damage totalling 50%+ of max HP within a single turn wakes it immediately.
	slp: {
		name: 'slp',
		effectType: 'Status',
		onStart(target, source, sourceEffect) {
			if (sourceEffect?.effectType === 'Ability') {
				this.add('-status', target, 'slp', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else if (sourceEffect?.effectType === 'Move') {
				this.add('-status', target, 'slp', `[from] move: ${sourceEffect.name}`);
			} else {
				this.add('-status', target, 'slp');
			}
			this.effectState.startTime = 3;
			this.effectState.time = 3;
			this.effectState.hurtTurn = 0;
			this.effectState.hurt = 0;
			if (target.removeVolatile('nightmare')) {
				this.add('-end', target, 'Nightmare', '[silent]');
			}
		},
		onBeforeMovePriority: 10,
		onBeforeMove(pokemon, target, move) {
			if (pokemon.hasAbility('earlybird')) {
				pokemon.statusState.time--;
			}
			pokemon.statusState.time--;
			if (pokemon.statusState.time <= 0) {
				pokemon.cureStatus();
				return;
			}
			this.add('cant', pokemon, 'slp');
			pokemon.statusState.slept = true;
			if (move.sleepUsable) {
				return;
			}
			return false;
		},
		onResidualOrder: 10,
		onResidual(pokemon) {
			if (!pokemon.statusState.slept) return;
			pokemon.statusState.slept = false;
			this.heal(pokemon.baseMaxhp / 10, pokemon, pokemon);
		},
		onSourceModifyDamage(damage, source, target, move) {
			if (move.hit <= 1) this.add('-activate', target, 'Sleep Vulnerability');
			return this.chainModify(1.1);
		},
		onDamagePriority: -10,
		onDamage(damage, target) {
			if (typeof damage !== 'number') return;
			const state = target.statusState;
			if (state.hurtTurn !== this.turn) {
				state.hurtTurn = this.turn;
				state.hurt = 0;
			}
			state.hurt += damage;
			if (state.hurt >= target.baseMaxhp / 2) state.wake = true;
		},
		onUpdate(pokemon) {
			if (!pokemon.statusState.wake) return;
			pokemon.statusState.wake = false;
			if (pokemon.hp <= 0) return;
			this.add('-activate', pokemon, 'Jolted Awake');
			pokemon.cureStatus();
		},
	},
	// Dead Man's Switch: the next Status Condition or Stat Drop is passed to a foe, then the holder Pivots.
	deadmansswitch: {
		name: "Dead Man's Switch",
		noCopy: true,
		onStart(target) {
			// only conditions inflicted from now on count
			this.effectState.status = target.status;
			this.effectState.volatiles = Object.keys(target.volatiles);
			this.effectState.drops = {};
			this.add('-message', `${target.name} armed a Dead Man's Switch!`);
		},
		onAfterEachBoost(boost) {
			for (const stat in boost) {
				const amount = boost[stat as BoostID]!;
				if (amount < 0) this.effectState.drops[stat] = (this.effectState.drops[stat] || 0) + amount;
			}
		},
		onUpdate(pokemon) {
			const state = this.effectState;
			const status = pokemon.status !== state.status ? pokemon.status : '';
			const volatiles = [
				'confusion', 'attract', 'charm', 'curse', 'nightmare', 'leechseed', 'taunt', 'torment', 'encore', 'disable',
				'healblock', 'embargo', 'yawn', 'partiallytrapped', 'saltcure', 'syrupbomb', 'octolock', 'throatchop',
				'perishsong', 'staggered', 'rooted', 'trapped', 'abilitydisable',
			].filter(id => pokemon.volatiles[id] && !state.volatiles.includes(id));
			const drops: SparseBoostsTable = state.drops;
			if (!status && !volatiles.length && !Object.keys(drops).length) return;
			pokemon.removeVolatile('deadmansswitch');
			this.add('-message', `${pokemon.name}'s Dead Man's Switch went off!`);
			const foe = this.sample(pokemon.foes());
			if (status) {
				pokemon.cureStatus();
				foe?.trySetStatus(status, pokemon);
			}
			for (const id of volatiles) {
				pokemon.removeVolatile(id);
				foe?.addVolatile(id, pokemon);
			}
			if (Object.keys(drops).length) {
				const restore: SparseBoostsTable = {};
				for (const stat in drops) restore[stat as BoostID] = -drops[stat as BoostID]!;
				this.boost(restore, pokemon, pokemon);
				if (foe) this.boost(drops, foe, pokemon);
			}
			if (pokemon.hp && this.canSwitch(pokemon.side)) pokemon.switchFlag = true;
		},
	},
	// Portal: the Pokémon that left comes back to its slot at the end of the next turn
	portal: {
		name: 'Portal',
		onStart() {
			this.effectState.turn = this.turn;
		},
		onResidualOrder: 29,
		onResidual(target) {
			const { traveller, turn } = this.effectState;
			if (this.turn <= turn) return;
			const position = target.position;
			target.side.removeSlotCondition(target, 'portal');
			if (!traveller?.hp || traveller.isActive) return;
			this.add('-message', `${traveller.name} came back through the Portal!`);
			this.actions.switchIn(traveller, position);
		},
	},
	// Last Out: takes 25% less attack damage for the rest of the turn, then Pivots
	lastout: {
		name: 'Last Out',
		duration: 1,
		noCopy: true,
		onStart(target) {
			this.add('-message', `${target.name} braced for the Last Out!`);
		},
		onSourceModifyDamage(damage, source, target) {
			this.add('-message', `Last Out blocked part of the damage to ${target.name}.`);
			return this.chainModify(0.75);
		},
		onResidualOrder: 29,
		onEnd(target) {
			if (target.hp && this.canSwitch(target.side)) target.switchFlag = true;
		},
	},
	// Rooted (Rooted Tendrils): can't switch out, like Trapped, but it lasts even after the Pokémon that rooted it leaves.
	rooted: {
		name: 'Rooted',
		// the rest of this turn, then two turns of not being able to switch
		duration: 3,
		noCopy: true,
		onStart(target) {
			this.add('-start', target, 'Rooted');
		},
		onRestart() {
			this.effectState.duration = 3;
		},
		onTrapPokemon(pokemon) {
			pokemon.tryTrap();
		},
		onEnd(target) {
			this.add('-end', target, 'Rooted');
		},
	},
	// Stun / Paralysis family (12/08/26). First use of ACTION ATTEMPT counting instead of Turn counting: the status
	// carries a pending Flinch (Stun) or Stagger (Paralysis) that fires on the afflicted Pokemon's next Action Attempt
	// (the moment it tries to use a move, the BeforeMove event) and then is spent. Turns that pass without an attempt
	// don't tick it down, and switching out keeps it (the status data survives a switch), so a Pokemon that is
	// Stunned/Paralyzed and swaps out still owes its Flinch/Stagger on its first attempt after coming back.
	// - Stun (stun): Flinch on the next Action Attempt, Speed x0.75.
	// - Paralysis (par): Stagger on the next Action Attempt, Speed x0.5, moves with priority 1+ lose one priority stage.
	// Stunned again, or Paralyzed, while Stunned escalates to Paralysis (see trySetStatus in scripts.ts), which
	// re-arms the pending Stagger. The stock "25%/12.5% fully paralyzed" roll is gone.
	stun: {
		name: 'stun',
		effectType: 'Status',
		onStart(target, source, sourceEffect) {
			if (sourceEffect?.effectType === 'Ability') {
				this.add('-status', target, 'stun', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else {
				this.add('-status', target, 'stun');
			}
			this.effectState.pending = true;
		},
		onModifySpePriority: -101,
		onModifySpe(spe, pokemon) {
			spe = this.finalModify(spe);
			if (!pokemon.hasAbility('quickfeet')) spe = Math.floor(spe * 75 / 100);
			return spe;
		},
		onBeforeMovePriority: 10,
		onBeforeMove(pokemon, target, move) {
			if (!this.effectState.pending) return;
			this.effectState.pending = false;
			if (pokemon.volatiles['flinch']) return; // already Flinched this turn: its own handler deals with the move
			// (an ability like Inner Focus can refuse the Flinch: the attempt is still spent)
			if (!pokemon.addVolatile('flinch')) return;
			this.add('-activate', pokemon, 'Stun Flinch');
			if (move.category !== 'Status') return;
			this.add('cant', pokemon, 'flinch');
			this.runEvent('Flinch', pokemon);
			return false;
		},
	},
	par: {
		inherit: true,
		onStart(target, source, sourceEffect) {
			if (sourceEffect?.effectType === 'Ability') {
				this.add('-status', target, 'par', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else {
				this.add('-status', target, 'par');
			}
			this.effectState.pending = true;
		},
		onBeforeMovePriority: 10,
		onBeforeMove(pokemon) {
			if (!this.effectState.pending) return;
			this.effectState.pending = false;
			if (pokemon.volatiles['staggered']) return; // already Staggered this turn: its own handler stops the move
			if (!pokemon.addVolatile('staggered')) return; // refused (Inner Focus): the attempt is still spent
			this.add('-activate', pokemon, 'Paralysis Stagger');
			this.add('cant', pokemon, 'staggered');
			this.runEvent('Flinch', pokemon);
			return false;
		},
		onModifyPriorityPriority: -1,
		onModifyPriority(priority) {
			if (priority >= 1) return priority - 1;
		},
	},
	// Flinch and Staggered (12/08/26, design sheet 5.5): canon flinching is split in two.
	// Flinch (the partial version): the target still acts. Its damaging moves get exactly one accuracy roll and a
	// success is a Glancing Hit (see hitStepAccuracy in scripts.ts); a Status move loses the action, like Staggered.
	flinch: {
		inherit: true,
		onBeforeMovePriority: 8,
		onBeforeMove(pokemon, target, move) {
			if (move.category !== 'Status') return;
			this.add('cant', pokemon, 'flinch');
			this.runEvent('Flinch', pokemon);
			return false;
		},
	},
	// Staggered (the severe version, canon flinch): the target loses its action. Only Fake Out inflicts it for now.
	// It runs before Flinch, so if both land before the target moves, Staggered wins.
	staggered: {
		name: 'staggered',
		duration: 1,
		onBeforeMovePriority: 9,
		onBeforeMove(pokemon) {
			this.add('cant', pokemon, 'staggered');
			this.runEvent('Flinch', pokemon);
			return false;
		},
	},
	// Replaces infatuation (12/14/26). Tied to the Pokemon that inflicted it: the Charmed Pokemon deals 75% less damage
	// to that Pokemon only. Lasts 3 of its turns (counted like confusion), and ends early if the charmer leaves.
	charm: {
		name: 'Charm',
		noCopy: true,
		onStart(target, source) {
			this.effectState.time = 4;
			this.add('-start', target, 'Charm', `[of] ${source}`);
		},
		onRestart(target) {
			// the first charmer keeps it
			this.add('-activate', target, 'Already Charmed');
			return false;
		},
		onEnd(target) {
			this.add('-end', target, 'Charm');
		},
		onUpdate(pokemon) {
			const charmer = this.effectState.source;
			if (!charmer?.isActive || charmer.fainted) pokemon.removeVolatile('charm');
		},
		onBeforeMovePriority: 2,
		onBeforeMove(pokemon) {
			this.effectState.time--;
			if (!this.effectState.time) pokemon.removeVolatile('charm');
		},
		onModifyDamage(damage, source, target, move) {
			if (target !== this.effectState.source) return;
			if (move.hit <= 1) this.add('-activate', source, 'Charm Reduction');
			return this.chainModify(0.25);
		},
	},
};
