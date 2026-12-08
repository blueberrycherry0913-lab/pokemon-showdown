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
