/**
 * Fan Game conditions (12/05/26)
 *
 * Status Escalation (12/06/26): many non-volatile statuses get a minor and a severe tier. Poison family:
 * - Poison (psn): 5% max HP per turn, Def and Sp. Def x0.9.
 * - Toxic (tox): 15% max HP per turn (flat, no longer escalating each turn), Def and Sp. Def x0.75.
 * - Getting poisoned again while Poisoned escalates to Toxic (see trySetStatus in scripts.ts).
 * Burn family (the stock "halve physical damage" burn is disabled for this mod in sim/battle-actions.ts):
 * - Burn (brn): 5% max HP per turn, Attack x0.75 (ignored by Guts, like stock).
 * - Scorch (scr): 10% max HP per turn, Attack x0.5. Burned again while Burned escalates to Scorched.
 */
export const Conditions: import('../../../sim/dex-conditions').ModdedConditionDataTable = {
	psn: {
		inherit: true,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp / 20);
		},
		onModifyDef(def) {
			return this.chainModify(0.9);
		},
		onModifySpD(spd) {
			return this.chainModify(0.9);
		},
	},
	tox: {
		inherit: true,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp * 3 / 20);
		},
		onModifyDef(def) {
			return this.chainModify(0.75);
		},
		onModifySpD(spd) {
			return this.chainModify(0.75);
		},
	},
	brn: {
		inherit: true,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp / 20);
		},
		onModifyAtk(atk, pokemon) {
			if (pokemon.hasAbility('guts')) return;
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
			} else {
				this.add('-status', target, 'scr');
			}
		},
		onResidualOrder: 10,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp / 10);
		},
		onModifyAtk(atk, pokemon) {
			if (pokemon.hasAbility('guts')) return;
			return this.chainModify(0.5);
		},
	},
	// Frostbite family (12/08/26): the Burn family's mirror image on Special Attack, and no more frozen-solid lockout.
	// - Frostbite (fsb, minor): 5% max HP per turn, Special Attack x0.75.
	// - Frozen (frz, severe): 10% max HP per turn, Special Attack x0.5. The stock "can't move, 20% thaw" is gone: it
	//   persists until cured (Fire hits, defrost moves, Magma Armor, Aspear Berry and the like still cure it).
	// Frostbitten again, or Frozen, while Frostbitten escalates to Frozen (see trySetStatus in scripts.ts).
	fsb: {
		name: 'fsb',
		effectType: 'Status',
		onStart(target, source, sourceEffect) {
			if (sourceEffect?.effectType === 'Ability') {
				this.add('-status', target, 'fsb', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else {
				this.add('-status', target, 'fsb');
			}
		},
		onResidualOrder: 10,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp / 20);
		},
		onModifySpA(spa) {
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
		onModifySpA(spa) {
			return this.chainModify(0.5);
		},
		onModifyMove(move, pokemon) {
			if (move.flags['defrost']) {
				this.add('-curestatus', pokemon, 'frz', `[from] move: ${move}`);
				pokemon.clearStatus();
			}
		},
		onAfterMoveSecondary(target, source, move) {
			if (move.thawsTarget) {
				target.cureStatus();
			}
		},
		onDamagingHit(damage, target, source, move) {
			if (move.type === 'Fire' && move.category !== 'Status' && move.id !== 'polarflare') {
				target.cureStatus();
			}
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
	// Replaces infatuation. No effect yet: it only exists so abilities (Aroma Veil) can block it.
	charm: {
		name: 'Charm',
		noCopy: true,
	},
};
